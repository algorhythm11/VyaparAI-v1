from typing import Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


class CustomerCreate(BaseModel):
    name: str = Field(
        min_length=1,
        max_length=150,
    )

    phone: str = Field(
        min_length=1,
        max_length=20,
    )

    email: Optional[EmailStr] = None

    address: Optional[str] = None

    outstanding: float = Field(
        default=0,
        ge=0,
    )

    totalPurchase: float = Field(
        default=0,
        ge=0,
    )

    paymentStatus: str = "paid"

    @field_validator("name", "phone")
    @classmethod
    def clean_required_fields(cls, value: str):
        value = value.strip()

        if not value:
            raise ValueError("This field is required.")

        return value


class CustomerUpdate(BaseModel):
    name: Optional[str] = Field(
        default=None,
        min_length=1,
        max_length=150,
    )

    phone: Optional[str] = Field(
        default=None,
        max_length=20,
    )

    email: Optional[EmailStr] = None

    address: Optional[str] = None

    outstanding: Optional[float] = Field(
        default=None,
        ge=0,
    )

    totalPurchase: Optional[float] = Field(
        default=None,
        ge=0,
    )

    paymentStatus: Optional[str] = None

    @field_validator("name", "phone")
    @classmethod
    def clean_optional_fields(cls, value):
        if value is None:
            return value

        value = value.strip()

        if not value:
            raise ValueError("Field cannot be empty.")

        return value