def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


def test_create_business_case_as_admin(client, admin_token):
    response = client.post(
        "/business-cases",
        json={"name": "Referral Staff", "slug": "referral-staff", "description": "test"},
        headers=auth_header(admin_token),
    )
    assert response.status_code == 201
    assert response.json()["slug"] == "referral-staff"


def test_create_business_case_requires_admin(client, viewer_token):
    response = client.post(
        "/business-cases",
        json={"name": "Referral Staff", "slug": "referral-staff", "description": "test"},
        headers=auth_header(viewer_token),
    )
    assert response.status_code == 403


def test_duplicate_slug_rejected(client, admin_token):
    payload = {"name": "Referral Staff", "slug": "referral-staff", "description": "test"}
    response = client.post("/business-cases", json=payload, headers=auth_header(admin_token))
    assert response.status_code == 201

    response = client.post("/business-cases", json=payload, headers=auth_header(admin_token))
    assert response.status_code == 400


def test_get_business_case_by_slug(client, admin_token, referral_staff_bc):
    response = client.get("/business-cases/referral-staff", headers=auth_header(admin_token))
    assert response.status_code == 200
    body = response.json()
    assert body["slug"] == "referral-staff"
    assert len(body["field_definitions"]) == 8


def test_list_business_cases(client, viewer_token, referral_staff_bc):
    response = client.get("/business-cases", headers=auth_header(viewer_token))
    assert response.status_code == 200
    assert len(response.json()) == 1
