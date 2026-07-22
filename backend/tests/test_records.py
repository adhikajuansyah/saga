def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


VALID_PAYLOAD = {
    "store_code": "ST01",
    "concept_code": "CC01",
    "mapping_group": "FASHION",
    "staff_name": "Jane Doe",
    "referral_code": "ABC123",
}


def test_create_record_success(client, editor_token, referral_staff_bc):
    response = client.post(
        "/business-cases/referral-staff/records",
        json={"data": VALID_PAYLOAD},
        headers=auth_header(editor_token),
    )
    assert response.status_code == 201
    body = response.json()
    assert body["data"]["referral_code"] == "ABC123"


def test_create_record_with_dates(client, editor_token, referral_staff_bc):
    payload = dict(VALID_PAYLOAD, start_date="2026-01-01", end_date="2026-12-31")
    response = client.post(
        "/business-cases/referral-staff/records",
        json={"data": payload},
        headers=auth_header(editor_token),
    )
    assert response.status_code == 201
    body = response.json()
    assert body["data"]["start_date"] == "2026-01-01"
    assert body["data"]["end_date"] == "2026-12-31"
    assert body["is_active"] is True
    assert body["created_by"] == "editor"


def test_create_record_requires_editor(client, viewer_token, referral_staff_bc):
    response = client.post(
        "/business-cases/referral-staff/records",
        json={"data": VALID_PAYLOAD},
        headers=auth_header(viewer_token),
    )
    assert response.status_code == 403


def test_create_record_missing_required_field(client, editor_token, referral_staff_bc):
    payload = dict(VALID_PAYLOAD)
    del payload["staff_name"]
    response = client.post(
        "/business-cases/referral-staff/records",
        json={"data": payload},
        headers=auth_header(editor_token),
    )
    assert response.status_code == 422


def test_list_and_soft_delete_record(client, editor_token, referral_staff_bc):
    create_resp = client.post(
        "/business-cases/referral-staff/records",
        json={"data": VALID_PAYLOAD},
        headers=auth_header(editor_token),
    )
    record_id = create_resp.json()["id"]

    list_resp = client.get(
        "/business-cases/referral-staff/records", headers=auth_header(editor_token)
    )
    assert list_resp.json()["total"] == 1

    del_resp = client.delete(
        f"/business-cases/referral-staff/records/{record_id}", headers=auth_header(editor_token)
    )
    assert del_resp.status_code == 200
    assert del_resp.json()["is_active"] is False

    list_resp = client.get(
        "/business-cases/referral-staff/records", headers=auth_header(editor_token)
    )
    assert list_resp.json()["total"] == 0


def test_update_record(client, editor_token, referral_staff_bc):
    create_resp = client.post(
        "/business-cases/referral-staff/records",
        json={"data": VALID_PAYLOAD},
        headers=auth_header(editor_token),
    )
    record_id = create_resp.json()["id"]

    update_resp = client.put(
        f"/business-cases/referral-staff/records/{record_id}",
        json={"data": {"staff_name": "John Smith"}},
        headers=auth_header(editor_token),
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["data"]["staff_name"] == "John Smith"
    assert update_resp.json()["data"]["referral_code"] == "ABC123"
