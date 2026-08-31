from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.config import settings
from app.database import db
from app.schemas.invoice import InvoiceCreate

from app.services.billing import (
    get_invoices,
    create_invoice,
    update_invoice,
    delete_invoice,
    update_invoice_status,
    _refresh_customer_status,
)

from app.services.payment import (
    create_order as create_razorpay_order,
    verify_signature,
    fetch_payment,
    capture_payment,
)

from app.utils.dependencies import get_current_user


router = APIRouter(
    prefix="/api/billing",
    tags=["Billing"],
)


# ============================================================
# INVOICES
# ============================================================

@router.get("/")
async def all_invoices(
    current_user: str = Depends(
        get_current_user
    ),
):
    return await get_invoices(
        current_user
    )


@router.post("/")
async def add_invoice(
    invoice: InvoiceCreate,
    current_user: str = Depends(
        get_current_user
    ),
):
    return await create_invoice(
        invoice.model_dump(),
        current_user,
    )


@router.put("/{invoice_id}")
async def edit_invoice(
    invoice_id: str,
    invoice: InvoiceCreate,
    current_user: str = Depends(
        get_current_user
    ),
):
    return await update_invoice(
        invoice_id,
        invoice.model_dump(),
        current_user,
    )


@router.patch("/{invoice_id}/status")
async def change_invoice_status(
    invoice_id: str,
    status: str,
    current_user: str = Depends(
        get_current_user
    ),
):
    return await update_invoice_status(
        invoice_id,
        status,
        current_user,
    )


@router.delete("/{invoice_id}")
async def remove_invoice(
    invoice_id: str,
    current_user: str = Depends(
        get_current_user
    ),
):
    return await delete_invoice(
        invoice_id,
        current_user,
    )


# ============================================================
# PAYMENT VERIFICATION
# ============================================================

class PaymentVerification(BaseModel):
    razorpay_order_id: str = Field(
        min_length=1
    )

    razorpay_payment_id: str = Field(
        min_length=1
    )

    razorpay_signature: str = Field(
        min_length=1
    )


# ============================================================
# CREATE RAZORPAY ORDER
# ============================================================

@router.post(
    "/{invoice_id}/payment/order"
)
async def create_payment_order(
    invoice_id: str,
    current_user: str = Depends(
        get_current_user
    ),
):
    # --------------------------------------------------------
    # VALIDATE INVOICE ID
    # --------------------------------------------------------

    if not ObjectId.is_valid(
        invoice_id
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid invoice ID.",
        )

    object_id = ObjectId(
        invoice_id
    )

    # --------------------------------------------------------
    # FIND INVOICE
    # --------------------------------------------------------

    invoice = await db.invoices.find_one(
        {
            "_id":
                object_id,

            "owner_email":
                current_user,
        }
    )

    if not invoice:
        raise HTTPException(
            status_code=404,
            detail="Invoice not found.",
        )

    if invoice.get(
        "status"
    ) == "Cancelled":
        raise HTTPException(
            status_code=400,
            detail=(
                "Cancelled invoices cannot be paid."
            ),
        )

    # --------------------------------------------------------
    # TOTAL
    # --------------------------------------------------------

    try:
        total = round(
            float(
                invoice.get(
                    "total",
                    0,
                )
                or 0
            ),
            2,
        )
    except (
        TypeError,
        ValueError,
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid invoice total.",
        )

    # --------------------------------------------------------
    # PAID
    # --------------------------------------------------------

    try:
        paid_amount = round(
            float(
                invoice.get(
                    "paid_amount",
                    0,
                )
                or 0
            ),
            2,
        )
    except (
        TypeError,
        ValueError,
    ):
        paid_amount = 0.0

    paid_amount = max(
        0.0,
        min(
            paid_amount,
            total,
        ),
    )

    # --------------------------------------------------------
    # FIRST PAYMENT
    # --------------------------------------------------------

    initial_pending = bool(
        invoice.get(
            "initial_payment_pending",
            False,
        )
    )

    try:
        initial_amount = round(
            float(
                invoice.get(
                    "initial_payment_amount",
                    0,
                )
                or 0
            ),
            2,
        )
    except (
        TypeError,
        ValueError,
    ):
        initial_amount = 0.0

    # --------------------------------------------------------
    # PAYMENT TO COLLECT
    # --------------------------------------------------------

    if initial_pending:

        amount_to_collect = (
            initial_amount
        )

        if amount_to_collect <= 0:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Initial payment amount is missing."
                ),
            )

    else:

        amount_to_collect = round(
            max(
                0.0,
                total -
                paid_amount,
            ),
            2,
        )

    if amount_to_collect <= 0:
        raise HTTPException(
            status_code=400,
            detail=(
                "This invoice is already fully paid."
            ),
        )

    # --------------------------------------------------------
    # CHECK RAZORPAY CONFIG
    # --------------------------------------------------------

    key_id = str(
        getattr(
            settings,
            "RAZORPAY_KEY_ID",
            "",
        )
        or ""
    ).strip()

    key_secret = str(
        getattr(
            settings,
            "RAZORPAY_KEY_SECRET",
            "",
        )
        or ""
    ).strip()

    if not key_id:
        raise HTTPException(
            status_code=503,
            detail=(
                "RAZORPAY_KEY_ID is missing "
                "from backend/.env."
            ),
        )

    if not key_secret:
        raise HTTPException(
            status_code=503,
            detail=(
                "RAZORPAY_KEY_SECRET is missing "
                "from backend/.env."
            ),
        )

    # --------------------------------------------------------
    # CREATE RAZORPAY ORDER
    # --------------------------------------------------------

    try:
        order = create_razorpay_order(
            invoice_id,
            amount_to_collect,
            invoice.get(
                "customer",
                "Customer",
            ),
        )

    except HTTPException:
        raise

    except Exception as exc:
        print(
            "RAZORPAY ORDER ERROR:",
            repr(exc),
        )

        raise HTTPException(
            status_code=502,
            detail=(
                "Unable to create Razorpay order."
            ),
        ) from exc

    if not isinstance(
        order,
        dict,
    ):
        raise HTTPException(
            status_code=502,
            detail=(
                "Invalid Razorpay response."
            ),
        )

    order_id = order.get(
        "id"
    )

    if not order_id:
        raise HTTPException(
            status_code=502,
            detail=(
                "Razorpay did not return an order ID."
            ),
        )

    try:
        amount_paise = int(
            order.get(
                "amount",
                0,
            )
        )
    except (
        TypeError,
        ValueError,
    ):
        amount_paise = 0

    expected_paise = int(
        round(
            amount_to_collect * 100
        )
    )

    if amount_paise != expected_paise:
        raise HTTPException(
            status_code=502,
            detail=(
                "Razorpay order amount does not "
                "match the requested payment amount."
            ),
        )

    # --------------------------------------------------------
    # SAVE ORDER ID
    # --------------------------------------------------------

    await db.invoices.update_one(
        {
            "_id":
                object_id,

            "owner_email":
                current_user,
        },
        {
            "$set": {
                "razorpay_order_id":
                    order_id,

                "updated_at":
                    datetime.now(
                        timezone.utc
                    ),
            }
        },
    )

    return {
        "key_id":
            key_id,

        "order_id":
            order_id,

        # Razorpay = paise
        "amount":
            amount_paise,

        "currency":
            order.get(
                "currency",
                "INR",
            ),

        "invoice_id":
            invoice_id,

        "customer":
            invoice.get(
                "customer",
                "Customer",
            ),

        # Rupees
        "remaining_amount":
            amount_to_collect,

        "payment_amount":
            amount_to_collect,
    }


# ============================================================
# VERIFY PAYMENT
# ============================================================

@router.post(
    "/{invoice_id}/payment/verify"
)
async def verify_payment(
    invoice_id: str,
    payment: PaymentVerification,
    current_user: str = Depends(
        get_current_user
    ),
):
    # --------------------------------------------------------
    # VALIDATE ID
    # --------------------------------------------------------

    if not ObjectId.is_valid(
        invoice_id
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid invoice ID.",
        )

    object_id = ObjectId(
        invoice_id
    )

    # --------------------------------------------------------
    # FIND
    # --------------------------------------------------------

    invoice = await db.invoices.find_one(
        {
            "_id":
                object_id,

            "owner_email":
                current_user,
        }
    )

    if not invoice:
        raise HTTPException(
            status_code=404,
            detail="Invoice not found.",
        )

    # --------------------------------------------------------
    # IDEMPOTENCY
    # --------------------------------------------------------

    if (
        invoice.get(
            "razorpay_payment_id"
        )
        == payment.razorpay_payment_id
        and invoice.get(
            "payment_status"
        )
        == "captured"
    ):
        updated = dict(
            invoice
        )

        updated["id"] = str(
            updated.pop("_id")
        )

        return {
            "success":
                True,

            "message":
                "Payment already verified.",

            "amount_paid":
                0,

            "invoice":
                updated,
        }

    # --------------------------------------------------------
    # CANCELLED
    # --------------------------------------------------------

    if invoice.get(
        "status"
    ) == "Cancelled":
        raise HTTPException(
            status_code=400,
            detail=(
                "Cancelled invoices cannot be paid."
            ),
        )

    # --------------------------------------------------------
    # STORED ORDER
    # --------------------------------------------------------

    stored_order_id = invoice.get(
        "razorpay_order_id"
    )

    if not stored_order_id:
        raise HTTPException(
            status_code=400,
            detail=(
                "No Razorpay order is "
                "associated with this invoice."
            ),
        )

    if (
        stored_order_id
        != payment.razorpay_order_id
    ):
        raise HTTPException(
            status_code=400,
            detail=(
                "Razorpay order does not match "
                "this invoice."
            ),
        )

    # --------------------------------------------------------
    # SIGNATURE
    # --------------------------------------------------------

    if not verify_signature(
        payment.razorpay_order_id,
        payment.razorpay_payment_id,
        payment.razorpay_signature,
    ):
        raise HTTPException(
            status_code=400,
            detail=(
                "Invalid Razorpay payment signature."
            ),
        )

    # --------------------------------------------------------
    # TOTAL / OLD PAID
    # --------------------------------------------------------

    total = round(
        float(
            invoice.get(
                "total",
                0,
            )
            or 0
        ),
        2,
    )

    old_paid = round(
        float(
            invoice.get(
                "paid_amount",
                0,
            )
            or 0
        ),
        2,
    )

    initial_pending = bool(
        invoice.get(
            "initial_payment_pending",
            False,
        )
    )

    # --------------------------------------------------------
    # EXPECTED PAYMENT
    # --------------------------------------------------------

    if initial_pending:

        expected_amount = round(
            float(
                invoice.get(
                    "initial_payment_amount",
                    0,
                )
                or 0
            ),
            2,
        )

    else:

        expected_amount = round(
            max(
                0,
                total -
                old_paid,
            ),
            2,
        )

    if expected_amount <= 0:
        raise HTTPException(
            status_code=400,
            detail=(
                "No payment is currently due."
            ),
        )

    expected_paise = int(
        round(
            expected_amount * 100
        )
    )

    # --------------------------------------------------------
    # FETCH
    # --------------------------------------------------------

    razor_payment = fetch_payment(
        payment.razorpay_payment_id
    )

    # --------------------------------------------------------
    # ORDER
    # --------------------------------------------------------

    if (
        razor_payment.get(
            "order_id"
        )
        != stored_order_id
    ):
        raise HTTPException(
            status_code=400,
            detail=(
                "Payment is not linked "
                "to this invoice."
            ),
        )

    # --------------------------------------------------------
    # CURRENCY
    # --------------------------------------------------------

    if (
        str(
            razor_payment.get(
                "currency",
                "",
            )
        ).upper()
        != "INR"
    ):
        raise HTTPException(
            status_code=400,
            detail=(
                "Payment currency must be INR."
            ),
        )

    # --------------------------------------------------------
    # AMOUNT
    # --------------------------------------------------------

    try:
        received_paise = int(
            razor_payment.get(
                "amount",
                -1,
            )
        )
    except (
        TypeError,
        ValueError,
    ):
        received_paise = -1

    if received_paise != expected_paise:
        raise HTTPException(
            status_code=400,
            detail=(
                "Payment amount does not match "
                f"the expected amount of "
                f"₹{expected_amount:.2f}."
            ),
        )

    # --------------------------------------------------------
    # CAPTURE
    # --------------------------------------------------------

    payment_status = razor_payment.get(
        "status"
    )

    captured = bool(
        razor_payment.get(
            "captured",
            False,
        )
    )

    if (
        payment_status == "authorized"
        and not captured
    ):
        razor_payment = capture_payment(
            payment.razorpay_payment_id,
            expected_paise,
        )

        payment_status = razor_payment.get(
            "status"
        )

        captured = bool(
            razor_payment.get(
                "captured",
                False,
            )
        )

    if (
        payment_status != "captured"
        and not captured
    ):
        raise HTTPException(
            status_code=400,
            detail=(
                "Payment has not been captured yet."
            ),
        )

    # --------------------------------------------------------
    # NEW BALANCE
    # --------------------------------------------------------

    new_paid = round(
        old_paid +
        expected_amount,
        2,
    )

    new_outstanding = round(
        max(
            0,
            total -
            new_paid,
        ),
        2,
    )

    new_status = (
        "Paid"
        if new_outstanding <= 0.01
        else "Pending"
    )

    now = datetime.now(
        timezone.utc
    )

    update_data = {
        "razorpay_order_id":
            stored_order_id,

        "razorpay_payment_id":
            payment.razorpay_payment_id,

        "razorpay_signature":
            payment.razorpay_signature,

        "payment_method":
            "Razorpay",

        "payment_gateway":
            "Razorpay",

        "payment_status":
            "captured",

        "paid_amount":
            new_paid,

        "outstanding":
            new_outstanding,

        "outstanding_amount":
            new_outstanding,

        "status":
            new_status,

        "updated_at":
            now,
    }

    if initial_pending:
        update_data[
            "initial_payment_pending"
        ] = False

        update_data[
            "initial_payment_paid_at"
        ] = now

    await db.invoices.update_one(
        {
            "_id":
                object_id,

            "owner_email":
                current_user,
        },
        {
            "$set":
                update_data
        },
    )

    # --------------------------------------------------------
    # CUSTOMER BALANCE
    # --------------------------------------------------------

    customer_id = invoice.get(
        "customer_id"
    )

    if (
        customer_id
        and ObjectId.is_valid(
            str(customer_id)
        )
    ):
        await db.customers.update_one(
            {
                "_id":
                    ObjectId(
                        str(
                            customer_id
                        )
                    ),

                "owner_email":
                    current_user,
            },
            {
                "$inc": {
                    "outstanding":
                        -expected_amount
                }
            },
        )

        await _refresh_customer_status(
            str(customer_id),
            current_user,
        )

    # --------------------------------------------------------
    # RETURN UPDATED
    # --------------------------------------------------------

    updated = await db.invoices.find_one(
        {
            "_id":
                object_id,

            "owner_email":
                current_user,
        }
    )

    if not updated:
        raise HTTPException(
            status_code=404,
            detail=(
                "Updated invoice could not be found."
            ),
        )

    updated["id"] = str(
        updated.pop("_id")
    )

    return {
        "success":
            True,

        "message":
            "Payment verified successfully.",

        "amount_paid":
            expected_amount,

        "invoice":
            updated,
    }