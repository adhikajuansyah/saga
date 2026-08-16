import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.limiter import limiter
from app.main import app
from app.crud.user import create_user
from app.models.company import Company
from app.models.division import Division
from app.models.user import UserRole
from app.models.business_case import BusinessCase
from app.models.field_definition import FieldDefinition, FieldType

TEST_DATABASE_URL = "sqlite://"


@pytest.fixture()
def db_session():
    engine = create_engine(
        TEST_DATABASE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db_session):
    limiter.reset()

    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    limiter.reset()


@pytest.fixture()
def organization(db_session):
    company = Company(name="Saga HQ")
    db_session.add(company)
    db_session.flush()

    division = Division(name="Data & Analytics", company_id=company.id)
    db_session.add(division)
    db_session.commit()
    db_session.refresh(company)
    db_session.refresh(division)
    return company, division


@pytest.fixture()
def superuser_token(client, db_session):
    create_user(db_session, "admin@saga.com", "admin123", role=UserRole.superuser)
    response = client.post(
        "/auth/login",
        data={"username": "admin@saga.com", "password": "admin123"},
    )
    return response.json()["access_token"]


@pytest.fixture()
def member_token(client, db_session, organization):
    company, division = organization
    create_user(
        db_session,
        "member",
        "member123",
        role=UserRole.member,
        company_id=company.id,
        division_id=division.id,
    )
    response = client.post(
        "/auth/login",
        data={"username": "member", "password": "member123"},
    )
    return response.json()["access_token"]


@pytest.fixture()
def referral_staff_bc(db_session, organization):
    _company, division = organization
    business_case = BusinessCase(
        name="Referral Staff",
        slug="referral-staff",
        description="Staff referral rewards program",
        division_id=division.id,
    )
    db_session.add(business_case)
    db_session.commit()
    db_session.refresh(business_case)

    fields = [
        FieldDefinition(
            business_case_id=business_case.id,
            field_name="phone_number",
            field_label="Phone Number",
            field_type=FieldType.text,
            is_required=False,
            display_order=1,
        ),
        FieldDefinition(
            business_case_id=business_case.id,
            field_name="store_code",
            field_label="Store Code",
            field_type=FieldType.text,
            is_required=True,
            display_order=2,
        ),
        FieldDefinition(
            business_case_id=business_case.id,
            field_name="concept_code",
            field_label="Concept Code",
            field_type=FieldType.text,
            is_required=True,
            display_order=3,
        ),
        FieldDefinition(
            business_case_id=business_case.id,
            field_name="mapping_group",
            field_label="Mapping Group",
            field_type=FieldType.dropdown,
            is_required=True,
            options=["FASHION", "TRAVEL SAMSONITE", "MAA"],
            display_order=4,
        ),
        FieldDefinition(
            business_case_id=business_case.id,
            field_name="staff_name",
            field_label="Staff Name",
            field_type=FieldType.text,
            is_required=True,
            display_order=5,
        ),
        FieldDefinition(
            business_case_id=business_case.id,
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
            display_order=6,
        ),
        FieldDefinition(
            business_case_id=business_case.id,
            field_name="start_date",
            field_label="Start Date",
            field_type=FieldType.date,
            is_required=False,
            display_order=7,
        ),
        FieldDefinition(
            business_case_id=business_case.id,
            field_name="end_date",
            field_label="End Date",
            field_type=FieldType.date,
            is_required=False,
            display_order=8,
        ),
    ]
    db_session.add_all(fields)
    db_session.commit()
    return business_case
