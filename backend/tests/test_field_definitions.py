def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


def test_list_fields(client, member_token, referral_staff_bc):
    response = client.get(
        "/mapping-workspaces/referral-staff/fields", headers=auth_header(member_token)
    )
    assert response.status_code == 200
    assert len(response.json()) == 8


def test_create_field_requires_admin(client, member_token, referral_staff_bc):
    response = client.post(
        "/mapping-workspaces/referral-staff/fields",
        json={
            "field_name": "new_field",
            "field_label": "New Field",
            "field_type": "text",
            "is_required": False,
        },
        headers=auth_header(member_token),
    )
    assert response.status_code == 403


def test_create_and_update_and_delete_field(client, superuser_token, referral_staff_bc):
    response = client.post(
        "/mapping-workspaces/referral-staff/fields",
        json={
            "field_name": "new_field",
            "field_label": "New Field",
            "field_type": "text",
            "is_required": False,
            "display_order": 9,
        },
        headers=auth_header(superuser_token),
    )
    assert response.status_code == 201
    field_id = response.json()["id"]

    response = client.put(
        f"/mapping-workspaces/referral-staff/fields/{field_id}",
        json={"field_label": "Updated Label"},
        headers=auth_header(superuser_token),
    )
    assert response.status_code == 200
    assert response.json()["field_label"] == "Updated Label"

    response = client.delete(
        f"/mapping-workspaces/referral-staff/fields/{field_id}", headers=auth_header(superuser_token)
    )
    assert response.status_code == 204
