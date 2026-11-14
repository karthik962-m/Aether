from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.config import settings

engine = create_engine(
    settings.DATABASE_URL,
    connect_args={"check_same_thread": False} if "sqlite" in settings.DATABASE_URL else {},
    echo=False
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db():
    from app import models
    Base.metadata.create_all(bind=engine)

    # SQLite schema sync: add missing columns if tables already existed
    if "sqlite" in settings.DATABASE_URL:
        import sqlite3
        db_path = settings.DATABASE_URL.replace("sqlite:///", "")
        conn = sqlite3.connect(db_path)
        cur = conn.cursor()

        # Check generated_hypotheses columns
        cur.execute("PRAGMA table_info(generated_hypotheses)")
        existing_cols = {row[1] for row in cur.fetchall()}
        if "reasoning" not in existing_cols:
            cur.execute("ALTER TABLE generated_hypotheses ADD COLUMN reasoning TEXT")
        if "limitations_and_uncertainties" not in existing_cols:
            cur.execute("ALTER TABLE generated_hypotheses ADD COLUMN limitations_and_uncertainties TEXT")

        # Check validation_reviews columns
        cur.execute("PRAGMA table_info(validation_reviews)")
        val_info = cur.fetchall()
        val_cols = {row[1]: row for row in val_info}

        # If gap_id has notnull == 1, migrate table to allow nullable gap_id
        if "gap_id" in val_cols and val_cols["gap_id"][3] == 1:
            cur.execute("""
                CREATE TABLE validation_reviews_new (
                    id VARCHAR(36) PRIMARY KEY,
                    session_id VARCHAR(36),
                    gap_id VARCHAR(36),
                    hypothesis_id VARCHAR(36),
                    novelty_score INTEGER DEFAULT 3,
                    significance_score INTEGER DEFAULT 3,
                    feasibility_score INTEGER DEFAULT 3,
                    evidence_quality_score INTEGER DEFAULT 3,
                    status VARCHAR(50) DEFAULT 'requires_investigation',
                    researcher_notes TEXT,
                    reviewer_name VARCHAR(100) DEFAULT 'Lead Researcher',
                    updated_at DATETIME
                )
            """)
            has_sess = "session_id" in val_cols
            has_hyp = "hypothesis_id" in val_cols
            sess_expr = "session_id" if has_sess else "NULL"
            hyp_expr = "hypothesis_id" if has_hyp else "NULL"
            cur.execute(f"""
                INSERT INTO validation_reviews_new (
                    id, session_id, gap_id, hypothesis_id,
                    novelty_score, significance_score, feasibility_score,
                    evidence_quality_score, status, researcher_notes,
                    reviewer_name, updated_at
                )
                SELECT 
                    id, 
                    {sess_expr},
                    gap_id, 
                    {hyp_expr},
                    novelty_score, significance_score, feasibility_score,
                    evidence_quality_score, status, researcher_notes,
                    reviewer_name, updated_at 
                FROM validation_reviews
            """)
            cur.execute("DROP TABLE validation_reviews")
            cur.execute("ALTER TABLE validation_reviews_new RENAME TO validation_reviews")
        else:
            if "session_id" not in val_cols:
                cur.execute("ALTER TABLE validation_reviews ADD COLUMN session_id VARCHAR(36)")
            if "hypothesis_id" not in val_cols:
                cur.execute("ALTER TABLE validation_reviews ADD COLUMN hypothesis_id VARCHAR(36)")

        conn.commit()
        conn.close()
