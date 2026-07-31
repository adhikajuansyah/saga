"""Builds a Pydantic model dynamically from a business case's field definitions,
so each BU can enforce its own per-field validation rules (required, regex,
max_length, uppercase, dropdown options, etc.) on record `data`.
"""

import re
from datetime import date
from typing import Any

from pydantic import create_model, field_validator

from app.models.field_definition import FieldDefinition, FieldType

_PYTHON_TYPE_BY_FIELD_TYPE = {
    FieldType.text: str,
    FieldType.number: float,
    FieldType.date: date,
    FieldType.dropdown: str,
    FieldType.checkbox: bool,
}


def _make_validator(field: FieldDefinition):
    rule = field.validation_rule or {}

    def validate(cls, value, field_name=field.field_name, rule=rule, field_type=field.field_type):
        if value is None:
            return value

        if field_type in (FieldType.text, FieldType.dropdown) and isinstance(value, str):
            if rule.get("uppercase"):
                value = value.upper()

            max_length = rule.get("max_length")
            if max_length is not None and len(value) > max_length:
                raise ValueError(f"teks terlalu panjang (maksimal {max_length} karakter).")

            pattern = rule.get("regex")
            if pattern and not re.fullmatch(pattern, value):
                raise ValueError(f"format isian tidak sesuai aturan. Silakan perbaiki atau hubungi Admin.")

        return value

    return field_validator(field.field_name, mode="after")(classmethod(validate))


def build_record_model(field_definitions: list[FieldDefinition], partial: bool = False):
    """Build a Pydantic model representing the `data` payload for a business case.

    If `partial` is True, all fields become optional (used for PATCH-style updates).
    """
    fields: dict[str, Any] = {}
    validators: dict[str, Any] = {}

    for f in field_definitions:
        py_type = _PYTHON_TYPE_BY_FIELD_TYPE[f.field_type]

        if f.is_required and not partial:
            default = ...
        else:
            py_type = py_type | None
            default = None

        fields[f.field_name] = (py_type, default)
        validators[f"_validate_{f.field_name}"] = _make_validator(f)

        if f.field_type == FieldType.dropdown and f.options:
            options = list(f.options)

            def dropdown_validate(cls, value, field_name=f.field_name, options=options):
                if value is not None and value not in options:
                    raise ValueError(f"isian '{value}' tidak valid. Pilihan yang ada hanya: {', '.join(options)}. Silakan perbaiki file Excel Anda atau hubungi Admin jika ada pertanyaan.")
                return value

            validators[f"_validate_dropdown_{f.field_name}"] = field_validator(
                f.field_name, mode="after"
            )(classmethod(dropdown_validate))

    model = create_model(
        "DynamicRecordModel",
        __validators__=validators,
        **fields,
    )
    return model


def validate_record_data(
    field_definitions: list[FieldDefinition], data: dict, partial: bool = False
) -> dict:
    """Validate (and normalize, e.g. uppercase) a record's `data` dict against
    the business case's field definitions. Raises pydantic.ValidationError on failure.
    Unknown keys in `data` are dropped.
    """
    model = build_record_model(field_definitions, partial=partial)
    known_fields = {f.field_name for f in field_definitions}
    filtered = {k: v for k, v in data.items() if k in known_fields}
    instance = model(**filtered)
    return instance.model_dump(mode="json", exclude_none=partial)
