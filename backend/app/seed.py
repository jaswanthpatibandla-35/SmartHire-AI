from sqlalchemy.orm import Session
from app.database import SessionLocal, Base, engine
from app import models, utils
from datetime import datetime, timedelta

def seed_db():
    print("[SEED] Resetting and seeding database...")
    Base.metadata.create_all(bind=engine)
    db: Session = SessionLocal()
    
    # Check if user already exists
    if db.query(models.User).filter(models.User.email == "admin@smarthire.ai").first():
        print("[SEED] DB already seeded.")
        db.close()
        return

    hashed_pw = utils.get_password_hash("password123")
    
    # 1. Seed Company
    print("[SEED] Seeding Company...")
    company = models.Company(
        public_id="SH-COM-2026-000001",
        name="TechCorp Solutions",
        code="TECHCORP",
        portal_subdomain="techcorp"
    )
    db.add(company)
    db.commit()
    db.refresh(company)
    
    # 2. Seed Users
    print("[SEED] Seeding Users...")
    admin = models.User(
        public_id="SH-ADM-2026-000001",
        email="admin@smarthire.ai",
        hashed_password=hashed_pw,
        full_name="System Admin",
        role="admin",
        username="admin",
        display_name="System Admin",
        invitation_code="INV-ADM001",
        referral_code="REF-ADM001"
    )
    
    recruiter = models.User(
        public_id="SH-REC-2026-000001",
        email="recruiter@smarthire.ai",
        hashed_password=hashed_pw,
        full_name="Alice Recruiter",
        role="recruiter",
        username="alice",
        display_name="Alice Recruiter",
        invitation_code="INV-REC001",
        referral_code="REF-REC001"
    )
    
    candidate = models.User(
        public_id="SH-CAN-2026-000001",
        email="candidate@smarthire.ai",
        hashed_password=hashed_pw,
        full_name="John Candidate",
        role="candidate",
        username="john_doe",
        display_name="John Candidate",
        invitation_code="INV-CAN001",
        referral_code="REF-CAN001"
    )
    
    db.add(admin)
    db.add(recruiter)
    db.add(candidate)
    db.commit()
    
    # 3. Seed Interview Template (Job campaign)
    print("[SEED] Seeding Interview Template...")
    interview = models.Interview(
        public_id="INT-2026-000145",
        company_id=company.id,
        title="Senior Full Stack Developer Assessment",
        job_description="React.js, FastAPI, PostgreSQL, WebAuthn, Security practices",
        difficulty="Hard",
        passkey_protected=False,
        max_participants=50,
        expiry_date=datetime.utcnow() + timedelta(days=30),
        invite_code="TECH-Q8L6M2"
    )
    db.add(interview)
    db.commit()
    db.refresh(interview)
    
    # 4. Seed Audit Logs
    print("[SEED] Seeding Audit Logs...")
    audit = models.AuditLog(
        action="database_init",
        details="Initial system seeds completed successfully."
    )
    db.add(audit)
    db.commit()
    
    db.close()
    print("[SEED] Database seeding complete!")

if __name__ == "__main__":
    seed_db()
