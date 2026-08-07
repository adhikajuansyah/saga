"""Seeds the database with an initial admin user and the "Referral Staff"
business case with its field definitions. Safe to run multiple times.
"""

from app.config import settings
from app.crud.user import create_user, get_user_by_username
from app.database import SessionLocal
from app.models.business_case import BusinessCase
from app.models.field_definition import FieldDefinition, FieldType
from app.models.user import UserRole
from app.models.company import Company
from app.models.division import Division

REFERRAL_STAFF_FIELDS = [
    dict(
        field_name="phone_number",
        field_label="Phone Number",
        field_type=FieldType.text,
        is_required=False,
        validation_rule=None,
        options=None,
        display_order=1,
    ),
    dict(
        field_name="store_code",
        field_label="Store Code",
        field_type=FieldType.text,
        is_required=True,
        validation_rule=None,
        options=None,
        display_order=2,
    ),
    dict(
        field_name="concept_code",
        field_label="Concept Code",
        field_type=FieldType.text,
        is_required=True,
        validation_rule=None,
        options=None,
        display_order=3,
    ),
    dict(
        field_name="mapping_group",
        field_label="Mapping Group",
        field_type=FieldType.dropdown,
        is_required=True,
        validation_rule=None,
        options=["FASHION", "TRAVEL SAMSONITE", "MAA"],
        display_order=4,
    ),
    dict(
        field_name="staff_name",
        field_label="Staff Name",
        field_type=FieldType.text,
        is_required=True,
        validation_rule=None,
        options=None,
        display_order=5,
    ),
    dict(
        field_name="referral_code",
        field_label="Referral Code",
        field_type=FieldType.text,
        is_required=True,
        validation_rule={
            "unique": True,
            "max_length": 7,
            "uppercase": True,
            "regex": "^[A-Z0-9]{1,7}$",
        },
        options=None,
        display_order=6,
    ),
    dict(
        field_name="start_date",
        field_label="Start Date",
        field_type=FieldType.date,
        is_required=False,
        validation_rule=None,
        options=None,
        display_order=7,
    ),
    dict(
        field_name="end_date",
        field_label="End Date",
        field_type=FieldType.date,
        is_required=False,
        validation_rule=None,
        options=None,
        display_order=8,
    ),
]


def seed():
    db = SessionLocal()
    try:
        company = db.query(Company).filter(Company.name == "Hela HQ").first()
        if not company:
            company = Company(name="Hela HQ")
            db.add(company)
            db.commit()
            db.refresh(company)
            
        division = db.query(Division).filter(Division.name == "Data & Analytics").first()
        if not division:
            division = Division(name="Data & Analytics", company_id=company.id)
            db.add(division)
            db.commit()
            db.refresh(division)

        if not get_user_by_username(db, settings.seed_admin_username):
            create_user(
                db,
                username=settings.seed_admin_username,
                password=settings.seed_admin_password,
                role=UserRole.superuser,
                company_id=company.id,
                division_id=division.id,
            )
            print(f"Created admin user '{settings.seed_admin_username}'")

        # Create test accounts for RBAC testing if they don't exist
        test_company = db.query(Company).filter(Company.name == "PT Alpha").first()
        if not test_company:
            test_company = Company(name="PT Alpha")
            db.add(test_company)
            db.commit()
            db.refresh(test_company)
            
        test_division = db.query(Division).filter(Division.name == "Divisi IT Alpha").first()
        if not test_division:
            test_division = Division(name="Divisi IT Alpha", company_id=test_company.id)
            db.add(test_division)
            db.commit()
            db.refresh(test_division)
            
        if not get_user_by_username(db, "admin_alpha"):
            create_user(
                db,
                username="admin_alpha",
                password=settings.seed_admin_password,
                role=UserRole.company_admin,
                company_id=test_company.id,
                division_id=test_division.id,
            )
            
        if not get_user_by_username(db, "divisi_a1"):
            create_user(
                db,
                username="divisi_a1",
                password=settings.seed_admin_password,
                role=UserRole.division_admin,
                company_id=test_company.id,
                division_id=test_division.id,
            )
            
        if not get_user_by_username(db, "member_a1"):
            create_user(
                db,
                username="member_a1",
                password=settings.seed_admin_password,
                role=UserRole.member,
                company_id=test_company.id,
                division_id=test_division.id,
            )

        business_case = db.query(BusinessCase).filter(BusinessCase.slug == "referral-staff").first()
        if not business_case:
            business_case = BusinessCase(
                name="Referral Staff",
                slug="referral-staff",
                description="Staff referral rewards program",
                division_id=division.id,
            )
            db.add(business_case)
            db.commit()
            db.refresh(business_case)
            print("Created 'Referral Staff' business case")

        existing_fields = {
            f.field_name
            for f in db.query(FieldDefinition)
            .filter(FieldDefinition.business_case_id == business_case.id)
            .all()
        }
        for field in REFERRAL_STAFF_FIELDS:
            if field["field_name"] not in existing_fields:
                db.add(FieldDefinition(business_case_id=business_case.id, **field))
        db.commit()
        print("Seed complete")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
