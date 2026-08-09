def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


def test_create_business_case_as_superuser(client, superuser_token, organization):
    _company, division = organization
    response = client.post(
        "/mapping-workspaces",
        json={"name": "Referral Staff", "slug": "referral-staff", "description": "test", "division_id": division.id},
        headers=auth_header(superuser_token),
    )
    assert response.status_code == 201
    assert response.json()["slug"] == "referral-staff"


def test_create_business_case_requires_admin(client, member_token, organization):
    _company, division = organization
    response = client.post(
        "/mapping-workspaces",
        json={"name": "Referral Staff", "slug": "referral-staff", "description": "test", "division_id": division.id},
        headers=auth_header(member_token),
    )
    assert response.status_code == 403


def test_duplicate_slug_rejected(client, superuser_token, organization):
    _company, division = organization
    payload = {"name": "Referral Staff", "slug": "referral-staff", "description": "test", "division_id": division.id}
    response = client.post("/mapping-workspaces", json=payload, headers=auth_header(superuser_token))
    assert response.status_code == 201

    response = client.post("/mapping-workspaces", json=payload, headers=auth_header(superuser_token))
    assert response.status_code == 400


def test_get_business_case_by_slug(client, superuser_token, referral_staff_bc):
    response = client.get("/mapping-workspaces/referral-staff", headers=auth_header(superuser_token))
    assert response.status_code == 200
    body = response.json()
    assert body["slug"] == "referral-staff"
    assert len(body["field_definitions"]) == 8


def test_list_business_cases(client, member_token, referral_staff_bc):
    response = client.get("/mapping-workspaces", headers=auth_header(member_token))
    assert response.status_code == 200
    assert len(response.json()) == 1
