from datetime import date
from typing import List, Literal, Optional

from pydantic import BaseModel, Field, field_validator


InvoiceStatus = Literal[
    "Pending",
    "Paid",
    "Cancelled",
]

PaymentMethod = Literal[
    "Cash",
    "UPI",
    "Card",
    "Bank Transfer",
    "Razorpay",
]


class InvoiceItem(BaseModel):
    product: str = Field(
        min_length=1
    )

    product_id: str = Field(
        min_length=1
    )

    quantity: int = Field(
        gt=0
    )

    price: float = Field(
        ge=0
    )

    @field_validator("product_id")
    @classmethod
    def validate_product_id(
        cls,
        value: str,
    ) -> str:
        value = value.strip()

        if not value:
            raise ValueError(
                "product_id is required"
            )

        return value


class InvoiceCreate(BaseModel):
    customer: str = Field(
        min_length=1
    )

    customer_id: str = Field(
        min_length=1
    )

    customer_phone: Optional[str] = None
    customer_email: Optional[str] = None
    customer_address: Optional[str] = None

    items: List[InvoiceItem] = Field(
        min_length=1
    )

    # Complete invoice amount.
    total: float = Field(
        ge=0
    )

    # Amount customer wants to pay NOW.
    initial_payment_amount: float = Field(
        default=0,
        ge=0
    )

    # Amount actually received.
    #
    # Cash:
    #     equals initial_payment_amount
    #
    # Online:
    #     remains 0 until Razorpay succeeds.
    paid_amount: float = Field(
        default=0,
        ge=0
    )

    # Calculated by backend.
    outstanding: Optional[float] = Field(
        default=None,
        ge=0
    )

    # Frontend compatibility.
    remaining_amount: Optional[float] = Field(
        default=None,
        ge=0
    )

    # Customer's promised payment date.
    payment_due_date: Optional[date] = None

    status: InvoiceStatus = "Pending"

    payment_method: PaymentMethod = "Cash"

    @field_validator("customer_id")
    @classmethod
    def validate_customer_id(
        cls,
        value: str,
    ) -> str:
        value = value.strip()

        if not value:
            raise ValueError(
                "customer_id is required"
            )

        return value
