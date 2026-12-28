import re
from datetime import date
from typing import Annotated, Literal
from pydantic import AfterValidator, BaseModel, Field, field_validator

def clean_phone(v: str) -> str:
    v = v.replace("-", "").replace(" ", "")
    if not re.fullmatch(r"01[016789][0-9]{7,8}", v):
        raise ValueError("invalid phone")
    return v

Phone = Annotated[str, AfterValidator(clean_phone)]

class SignupIn(BaseModel):
    user_type: Literal["patient", "caregiver"]
    name: str = Field(min_length=1, max_length=50)
    phone: Phone
    password: str = Field(min_length=8, max_length=128)
    birth_date: date | None = Field(default=None, validate_default=True)

    @field_validator("birth_date")
    @classmethod
    def patient_needs_birth_date(cls, v, info):
        if info.data.get("user_type") == "patient" and v is None:
            raise ValueError("birth_date required")
        if v is not None and v > date.today():
            raise ValueError("birth_date in future")
        return v

class LoginIn(BaseModel):
    phone: Phone
    password: str = Field(max_length=128)

class RefreshIn(BaseModel):
    refresh_token: str

class PasswordIn(BaseModel):
    password: str = Field(max_length=128)