from app.core.security import create_access_token
from app.crud.user import create_user
from app.models.business_case import BusinessCase
from app.models.company import Company
from app.models.division import Division
from app.models.user import UserRole


def auth_header(username: str) -> dict[str, str]:
    token = create_access_token(username)
    return {"Authorization": f"Bearer {token}"}


def create_other_tenant(db_session):
    company = Company(name="Other Company")
    db_session.add(company)
    db_session.flush()

    division = Division(name="Other Division", company_id=company.id)
    db_session.add(division)
    db_session.commit()
    db_session.refresh(company)
    db_session.refresh(division)
    return company, division


def test_member_cannot_export_mapping_workspace_from_another_tenant(
    client, db_session, member_token, organization
):
    _other_company, other_division = create_other_tenant(db_session)
    workspace = BusinessCase(
        name="Other Workspace",
        slug="other-workspace",
        division_id=other_division.id,
    )
    db_session.add(workspace)
    db_session.commit()

    response = client.get(
        "/mapping-workspaces/other-workspace/export",
        headers={"Authorization": f"Bearer {member_token}"},
    )

    assert response.status_code == 403


def test_member_can_export_mapping_workspace_from_own_division(
    client, member_token, referral_staff_bc
):
    response = client.get(
        "/mapping-workspaces/referral-staff/export",
        headers={"Authorization": f"Bearer {member_token}"},
    )

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")


def test_company_admin_cannot_create_user_in_another_company_division(
    client, db_session, organization
):
    company, _division = organization
    _other_company, other_division = create_other_tenant(db_session)
    create_user(
        db_session,
        "company-admin",
        "admin123",
        role=UserRole.company_admin,
        company_id=company.id,
    )

    response = client.post(
        "/users",
        json={
            "username": "foreign-division-admin",
            "password": "temporary-password",
            "role": "division_admin",
            "company_id": company.id,
            "division_id": other_division.id,
        },
        headers=auth_header("company-admin"),
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "Cannot create a user in a division from another company"


def test_company_admin_can_create_user_in_own_company_division(
    client, db_session, organization
):
    company, division = organization
    create_user(
        db_session,
        "company-admin",
        "admin123",
        role=UserRole.company_admin,
        company_id=company.id,
    )

    response = client.post(
        "/users",
        json={
            "username": "own-division-admin",
            "password": "temporary-password",
            "role": "division_admin",
            "company_id": company.id,
            "division_id": division.id,
        },
        headers=auth_header("company-admin"),
    )

    assert response.status_code == 201
    assert response.json()["company_id"] == company.id
    assert response.json()["division_id"] == division.id
