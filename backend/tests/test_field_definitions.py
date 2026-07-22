def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


def test_list_fields(client, viewer_token, referral_staff_bc):
    response = client.get(
        "/business-cases/referral-staff/fields", headers=auth_header(viewer_token)
    )
    assert response.status_code == 200
    assert len(response.json()) == 8


def test_create_field_requires_admin(client, editor_token, referral_staff_bc):
    response = client.post(
        "/business-cases/referral-staff/fields",
        json={
            "field_name": "new_field",
            "field_label": "New Field",
            "field_type": "text",
            "is_required": False,
        },
        headers=auth_header(editor_token),
    )
    assert response.status_code == 403


def test_create_and_update_and_delete_field(client, admin_token, referral_staff_bc):
    response = client.post(
        "/business-cases/referral-staff/fields",
        json={
            "field_name": "new_field",
            "field_label": "New Field",
            "field_type": "text",
            "is_required": False,
            "display_order": 9,
        },
        headers=auth_header(admin_token),
    )
    assert response.status_code == 201
    field_id = response.json()["id"]

    response = client.put(
        f"/business-cases/referral-staff/fields/{field_id}",
        json={"field_label": "Updated Label"},
        headers=auth_header(admin_token),
    )
    assert response.status_code == 200
    assert response.json()["field_label"] == "Updated Label"

    response = client.delete(
        f"/business-cases/referral-staff/fields/{field_id}", headers=auth_header(admin_token)
    )
    assert response.status_code == 204
