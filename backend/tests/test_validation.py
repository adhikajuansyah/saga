import pytest
from pydantic import ValidationError

from app.schemas.validators import validate_record_data


def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


VALID_PAYLOAD = {
    "store_code": "ST01",
    "concept_code": "CC01",
    "mapping_group": "FASHION",
    "staff_name": "Jane Doe",
    "referral_code": "ABC123",
}


def test_referral_code_uppercased(db_session, referral_staff_bc):
    fields = referral_staff_bc.field_definitions
    payload = dict(VALID_PAYLOAD, referral_code="abc123")
    result = validate_record_data(fields, payload)
    assert result["referral_code"] == "ABC123"


def test_referral_code_too_long_rejected(db_session, referral_staff_bc):
    fields = referral_staff_bc.field_definitions
    payload = dict(VALID_PAYLOAD, referral_code="ABCDEFGH")
    with pytest.raises(ValidationError):
        validate_record_data(fields, payload)


def test_referral_code_regex_rejects_non_alphanumeric(db_session, referral_staff_bc):
    fields = referral_staff_bc.field_definitions
    payload = dict(VALID_PAYLOAD, referral_code="AB-123")
    with pytest.raises(ValidationError):
        validate_record_data(fields, payload)


def test_mapping_group_must_be_valid_option(db_session, referral_staff_bc):
    fields = referral_staff_bc.field_definitions
    payload = dict(VALID_PAYLOAD, mapping_group="NOT_A_GROUP")
    with pytest.raises(ValidationError):
        validate_record_data(fields, payload)


def test_required_field_missing(db_session, referral_staff_bc):
    fields = referral_staff_bc.field_definitions
    payload = dict(VALID_PAYLOAD)
    del payload["store_code"]
    with pytest.raises(ValidationError):
        validate_record_data(fields, payload)


def test_referral_code_unique_via_api(client, member_token, referral_staff_bc):
    response = client.post(
        "/mapping-workspaces/referral-staff/records",
        json={"data": VALID_PAYLOAD},
        headers=auth_header(member_token),
    )
    assert response.status_code == 201

    response = client.post(
        "/mapping-workspaces/referral-staff/records",
        json={"data": dict(VALID_PAYLOAD, staff_name="Other Person")},
        headers=auth_header(member_token),
    )
    assert response.status_code == 400
