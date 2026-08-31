from datetime import date, datetime, time, timezone

from bson import ObjectId
from fastapi import HTTPException

from app.database import db


ACTIVE_STATUSES = {
    "Pending",
    "Paid",
}


# ============================================================
# SERIALIZATION
# ============================================================

def serialize_invoice(invoice):
    if not invoice:
        return invoice

    result = dict(invoice)

    if "_id" in result:
        result["id"] = str(
            result.pop("_id")
        )

    for field in (
        "created_at",
        "updated_at",
        "initial_payment_paid_at",
        "payment_due_date",
    ):
        value = result.get(field)

        if isinstance(
            value,
            datetime,
        ):
            result[field] = value.isoformat()

        elif isinstance(
            value,
            date,
        ):
            result[field] = value.isoformat()

    return result


# ============================================================
# OBJECT ID
# ============================================================

def _object_id(
    value: str,
    label: str,
):
    value = str(
        value or ""
    ).strip()

    if not ObjectId.is_valid(
        value
    ):
        raise HTTPException(
            status_code=400,
            detail=f"Invalid {label} ID",
        )

    return ObjectId(value)


# ============================================================
# NUMBER HELPERS
# ============================================================

def _to_float(
    value,
    default=0.0,
):
    try:
        return float(
            value or default
        )
    except (
        TypeError,
        ValueError,
    ):
        return default


def _money(
    value,
):
    return round(
        max(
            0.0,
            _to_float(value),
        ),
        2,
    )


# ============================================================
# DUE DATE
# ============================================================

def _normalize_due_date(
    value,
):
    """
    MongoDB cannot store datetime.date directly.

    Convert:
        date(2026, 9, 2)

    into:
        datetime(2026, 9, 2, 0, 0, tzinfo=UTC)
    """

    if value in (
        None,
        "",
    ):
        return None

    if isinstance(
        value,
        datetime,
    ):
        if value.tzinfo is None:
            return value.replace(
                tzinfo=timezone.utc
            )

        return value.astimezone(
            timezone.utc
        )

    if isinstance(
        value,
        date,
    ):
        return datetime.combine(
            value,
            time.min,
        ).replace(
            tzinfo=timezone.utc
        )

    if isinstance(
        value,
        str,
    ):
        value = value.strip()

        if not value:
            return None

        try:
            parsed = date.fromisoformat(
                value
            )
        except ValueError as exc:
            raise HTTPException(
                status_code=422,
                detail=(
                    "Invalid payment due date. "
                    "Use YYYY-MM-DD."
                ),
            ) from exc

        return datetime.combine(
            parsed,
            time.min,
        ).replace(
            tzinfo=timezone.utc
        )

    raise HTTPException(
        status_code=422,
        detail="Invalid payment due date.",
    )


# ============================================================
# CUSTOMER
# ============================================================

async def _get_customer(
    customer_id: str,
    user_email: str,
):
    return await db.customers.find_one(
        {
            "_id": _object_id(
                customer_id,
                "customer",
            ),
            "owner_email": user_email,
        }
    )


# ============================================================
# PRODUCT
# ============================================================

async def _get_product(
    product_id: str,
    user_email: str,
):
    return await db.products.find_one(
        {
            "_id": _object_id(
                product_id,
                "product",
            ),
            "owner_email": user_email,
        }
    )


# ============================================================
# STOCK
# ============================================================

def _safe_stock(
    product,
) -> int:
    values = []

    for field in (
        "stock",
        "quantity",
    ):
        try:
            value = int(
                float(
                    product.get(
                        field,
                        0,
                    )
                    or 0
                )
            )

            if value >= 0:
                values.append(value)

        except (
            TypeError,
            ValueError,
        ):
            continue

    if not values:
        return 0

    return max(values)


# ============================================================
# VALIDATE ITEMS
# ============================================================

async def _validate_items(
    items,
    user_email: str,
):
    if not items:
        raise HTTPException(
            status_code=422,
            detail=(
                "Invoice must contain at least one item."
            ),
        )

    validated = []

    for index, item in enumerate(
        items
    ):
        product_id = str(
            item.get(
                "product_id",
                "",
            )
        ).strip()

        if not product_id:
            raise HTTPException(
                status_code=422,
                detail=(
                    f"Invoice item {index + 1}: "
                    "product_id is required."
                ),
            )

        product = await _get_product(
            product_id,
            user_email,
        )

        if not product:
            raise HTTPException(
                status_code=404,
                detail=(
                    f"Product not found: "
                    f"{item.get('product', product_id)}"
                ),
            )

        try:
            quantity = int(
                item.get(
                    "quantity",
                    0,
                )
            )
        except (
            TypeError,
            ValueError,
        ):
            raise HTTPException(
                status_code=422,
                detail=(
                    f"Invalid quantity for "
                    f"{product.get('name', 'product')}"
                ),
            )

        if quantity <= 0:
            raise HTTPException(
                status_code=422,
                detail=(
                    f"Quantity must be greater than "
                    f"zero for "
                    f"{product.get('name', 'product')}"
                ),
            )

        stock = _safe_stock(
            product
        )

        if stock < quantity:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Insufficient stock for "
                    f"{product.get('name', 'product')}. "
                    f"Available: {stock}, "
                    f"Requested: {quantity}"
                ),
            )

        try:
            price = float(
                product.get(
                    "price",
                    item.get(
                        "price",
                        0,
                    ),
                )
                or 0
            )
        except (
            TypeError,
            ValueError,
        ):
            raise HTTPException(
                status_code=422,
                detail=(
                    f"Invalid price for "
                    f"{product.get('name', 'product')}"
                ),
            )

        if price < 0:
            raise HTTPException(
                status_code=422,
                detail=(
                    f"Price cannot be negative for "
                    f"{product.get('name', 'product')}"
                ),
            )

        validated.append(
            {
                "product_id":
                    product_id,

                "product":
                    product.get(
                        "name",
                        item.get(
                            "product",
                            "",
                        ),
                    ),

                "quantity":
                    quantity,

                "price":
                    round(
                        price,
                        2,
                    ),
            }
        )

    return validated


# ============================================================
# CUSTOMER STATUS
# ============================================================

async def _refresh_customer_status(
    customer_id: str,
    user_email: str,
):
    customer = await db.customers.find_one(
        {
            "_id": _object_id(
                customer_id,
                "customer",
            ),
            "owner_email": user_email,
        }
    )

    if not customer:
        return

    outstanding = _money(
        customer.get(
            "outstanding",
            0,
        )
    )

    payment_status = (
        "pending"
        if outstanding > 0.01
        else "paid"
    )

    await db.customers.update_one(
        {
            "_id": customer["_id"],
            "owner_email": user_email,
        },
        {
            "$set": {
                "outstanding":
                    outstanding,

                "paymentStatus":
                    payment_status,
            }
        },
    )


# ============================================================
# CHANGE PRODUCT STOCK
# ============================================================

async def _change_product_stock(
    product_id: str,
    quantity: int,
    user_email: str,
    direction: int,
):
    product = await _get_product(
        product_id,
        user_email,
    )

    if not product:
        raise HTTPException(
            status_code=404,
            detail=(
                f"Product not found: "
                f"{product_id}"
            ),
        )

    quantity = int(
        quantity
    )

    if quantity <= 0:
        raise HTTPException(
            status_code=422,
            detail=(
                "Stock quantity must be greater than zero."
            ),
        )

    current_stock = _safe_stock(
        product
    )

    if direction < 0:

        if current_stock < quantity:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Insufficient stock for "
                    f"{product.get('name', 'product')}. "
                    f"Available: {current_stock}, "
                    f"Requested: {quantity}"
                ),
            )

        new_stock = (
            current_stock -
            quantity
        )

    else:

        new_stock = (
            current_stock +
            quantity
        )

    new_stock = max(
        0,
        new_stock,
    )

    result = await db.products.update_one(
        {
            "_id": product["_id"],
            "owner_email": user_email,
        },
        {
            "$set": {
                "stock":
                    new_stock,

                "quantity":
                    new_stock,
            }
        },
    )

    if result.matched_count != 1:
        raise HTTPException(
            status_code=500,
            detail=(
                f"Could not update stock for "
                f"{product.get('name', 'product')}"
            ),
        )


# ============================================================
# APPLY SALE
# ============================================================

async def _apply_sale(
    invoice,
    user_email: str,
):
    if invoice.get(
        "status"
    ) not in ACTIVE_STATUSES:
        return

    changed = []

    try:

        for item in invoice.get(
            "items",
            [],
        ):
            product_id = str(
                item.get(
                    "product_id",
                    "",
                )
            )

            quantity = int(
                item.get(
                    "quantity",
                    0,
                )
            )

            await _change_product_stock(
                product_id,
                quantity,
                user_email,
                -1,
            )

            changed.append(
                {
                    "product_id":
                        product_id,

                    "quantity":
                        quantity,
                }
            )

        customer_id = invoice.get(
            "customer_id"
        )

        if customer_id:

            total = _money(
                invoice.get(
                    "total",
                    0,
                )
            )

            paid_amount = _money(
                invoice.get(
                    "paid_amount",
                    0,
                )
            )

            outstanding = _money(
                max(
                    0,
                    total -
                    paid_amount,
                )
            )

            await db.customers.update_one(
                {
                    "_id":
                        _object_id(
                            customer_id,
                            "customer",
                        ),

                    "owner_email":
                        user_email,
                },
                {
                    "$inc": {
                        "totalPurchase":
                            total,

                        "outstanding":
                            outstanding,
                    }
                },
            )

            await _refresh_customer_status(
                customer_id,
                user_email,
            )

    except Exception:

        for item in changed:
            try:
                await _change_product_stock(
                    item[
                        "product_id"
                    ],
                    item[
                        "quantity"
                    ],
                    user_email,
                    +1,
                )
            except Exception:
                pass

        raise


# ============================================================
# REVERSE SALE
# ============================================================

async def _reverse_sale(
    invoice,
    user_email: str,
):
    if invoice.get(
        "status"
    ) not in ACTIVE_STATUSES:
        return

    for item in invoice.get(
        "items",
        [],
    ):
        await _change_product_stock(
            str(
                item.get(
                    "product_id",
                    "",
                )
            ),
            int(
                item.get(
                    "quantity",
                    0,
                )
            ),
            user_email,
            +1,
        )

    customer_id = invoice.get(
        "customer_id"
    )

    if customer_id:

        total = _money(
            invoice.get(
                "total",
                0,
            )
        )

        paid_amount = _money(
            invoice.get(
                "paid_amount",
                0,
            )
        )

        outstanding = _money(
            max(
                0,
                total -
                paid_amount,
            )
        )

        await db.customers.update_one(
            {
                "_id":
                    _object_id(
                        customer_id,
                        "customer",
                    ),

                "owner_email":
                    user_email,
            },
            {
                "$inc": {
                    "totalPurchase":
                        -total,

                    "outstanding":
                        -outstanding,
                }
            },
        )

        await _refresh_customer_status(
            customer_id,
            user_email,
        )


# ============================================================
# GET INVOICES
# ============================================================

async def get_invoices(
    user_email: str,
):
    invoices = []

    cursor = (
        db.invoices
        .find(
            {
                "owner_email":
                    user_email
            }
        )
        .sort(
            "created_at",
            -1,
        )
    )

    async for invoice in cursor:
        invoices.append(
            serialize_invoice(
                invoice
            )
        )

    return invoices


# ============================================================
# CREATE INVOICE
# ============================================================

async def create_invoice(
    data: dict,
    user_email: str,
):
    # --------------------------------------------------------
    # CUSTOMER
    # --------------------------------------------------------

    customer_id = str(
        data.get(
            "customer_id",
            "",
        )
    ).strip()

    if not customer_id:
        raise HTTPException(
            status_code=422,
            detail="customer_id is required.",
        )

    customer = await _get_customer(
        customer_id,
        user_email,
    )

    if not customer:
        raise HTTPException(
            status_code=404,
            detail="Customer not found.",
        )

    # --------------------------------------------------------
    # ITEMS
    # --------------------------------------------------------

    items = await _validate_items(
        data.get(
            "items",
            [],
        ),
        user_email,
    )

    # --------------------------------------------------------
    # TOTAL
    # --------------------------------------------------------

    total = _money(
        sum(
            item["quantity"]
            *
            item["price"]
            for item in items
        )
    )

    if total <= 0:
        raise HTTPException(
            status_code=422,
            detail=(
                "Invoice total must be greater than zero."
            ),
        )

    # --------------------------------------------------------
    # PAYMENT METHOD
    # --------------------------------------------------------

    payment_method = str(
        data.get(
            "payment_method",
            "Cash",
        )
        or "Cash"
    ).strip()

    if payment_method not in {
        "Cash",
        "UPI",
        "Card",
        "Bank Transfer",
        "Razorpay",
    }:
        raise HTTPException(
            status_code=422,
            detail="Invalid payment method.",
        )

    # --------------------------------------------------------
    # PAY NOW
    # --------------------------------------------------------

    raw_initial = data.get(
        "initial_payment_amount"
    )

    if raw_initial is None:
        raw_initial = data.get(
            "paid_amount",
            0,
        )

    initial_payment_amount = _money(
        raw_initial
    )

    if (
        initial_payment_amount >
        total
    ):
        raise HTTPException(
            status_code=422,
            detail=(
                "Amount to pay now cannot be "
                "greater than invoice total."
            ),
        )

    # --------------------------------------------------------
    # DUE DATE
    # --------------------------------------------------------

    payment_due_date = (
        _normalize_due_date(
            data.get(
                "payment_due_date"
            )
        )
    )

    # --------------------------------------------------------
    # CASH
    # --------------------------------------------------------

    if payment_method == "Cash":

        paid_amount = (
            initial_payment_amount
        )

        outstanding = _money(
            total -
            paid_amount
        )

        initial_payment_pending = (
            False
        )

    # --------------------------------------------------------
    # ONLINE
    #
    # Payment has NOT happened yet.
    # Razorpay will collect initial_payment_amount.
    # --------------------------------------------------------

    else:

        if initial_payment_amount <= 0:
            raise HTTPException(
                status_code=422,
                detail=(
                    "Enter the amount to pay now "
                    "for online payment."
                ),
            )

        paid_amount = 0.0

        outstanding = total

        initial_payment_pending = (
            True
        )

    # --------------------------------------------------------
    # FULLY PAID CASH
    # --------------------------------------------------------

    status = (
        "Paid"
        if (
            payment_method == "Cash"
            and outstanding <= 0.01
        )
        else "Pending"
    )

    # No due date needed if fully paid.
    if outstanding <= 0.01:
        payment_due_date = None

    # --------------------------------------------------------
    # DOCUMENT
    # --------------------------------------------------------

    now = datetime.now(
        timezone.utc
    )

    invoice = {
        "customer_id":
            customer_id,

        "customer":
            customer.get(
                "name",
                data.get(
                    "customer",
                    "",
                ),
            ),

        "customer_phone":
            data.get(
                "customer_phone"
            ),

        "customer_email":
            data.get(
                "customer_email"
            ),

        "customer_address":
            data.get(
                "customer_address"
            ),

        "items":
            items,

        # Full original bill
        "total":
            total,

        # Amount intended to be paid now
        "initial_payment_amount":
            initial_payment_amount,

        # Amount actually received
        "paid_amount":
            paid_amount,

        # Current due amount
        "outstanding":
            outstanding,

        "outstanding_amount":
            outstanding,

        # First online payment state
        "initial_payment_pending":
            initial_payment_pending,

        "initial_payment_paid_at":
            None,

        # IMPORTANT:
        # This is datetime, NOT date.
        "payment_due_date":
            payment_due_date,

        "status":
            status,

        "payment_method":
            payment_method,

        "payment_status":
            (
                "paid"
                if status == "Paid"
                else "pending"
            ),

        "owner_email":
            user_email,

        "created_at":
            now,

        "updated_at":
            now,
    }

    # --------------------------------------------------------
    # INSERT
    # --------------------------------------------------------

    try:
        result = await db.invoices.insert_one(
            invoice
        )
    except Exception as exc:
        print(
            "INVOICE INSERT ERROR:",
            repr(exc),
        )

        raise HTTPException(
            status_code=500,
            detail=(
                f"Unable to save invoice: {exc}"
            ),
        ) from exc

    invoice["_id"] = (
        result.inserted_id
    )

    # --------------------------------------------------------
    # STOCK + CUSTOMER
    # --------------------------------------------------------

    try:
        await _apply_sale(
            invoice,
            user_email,
        )

    except Exception:

        try:
            await db.invoices.delete_one(
                {
                    "_id":
                        result.inserted_id,

                    "owner_email":
                        user_email,
                }
            )
        except Exception:
            pass

        raise

    return serialize_invoice(
        invoice
    )


# ============================================================
# UPDATE
# ============================================================

async def update_invoice(
    invoice_id: str,
    data: dict,
    user_email: str,
):
    return await update_invoice_status(
        invoice_id,
        data.get(
            "status",
            "Pending",
        ),
        user_email,
    )


# ============================================================
# DELETE
# ============================================================

async def delete_invoice(
    invoice_id: str,
    user_email: str,
):
    object_id = _object_id(
        invoice_id,
        "invoice",
    )

    invoice = await db.invoices.find_one(
        {
            "_id":
                object_id,

            "owner_email":
                user_email,
        }
    )

    if not invoice:
        raise HTTPException(
            status_code=404,
            detail="Invoice not found.",
        )

    await _reverse_sale(
        invoice,
        user_email,
    )

    result = await db.invoices.delete_one(
        {
            "_id":
                object_id,

            "owner_email":
                user_email,
        }
    )

    if (
        result.deleted_count != 1
    ):
        raise HTTPException(
            status_code=404,
            detail="Invoice not found.",
        )

    return {
        "message":
            "Invoice deleted successfully"
    }


# ============================================================
# UPDATE STATUS
# ============================================================

async def update_invoice_status(
    invoice_id: str,
    status: str,
    user_email: str,
):
    if status not in {
        "Pending",
        "Paid",
        "Cancelled",
    }:
        raise HTTPException(
            status_code=422,
            detail=(
                "Invalid status. Use "
                "Pending, Paid or Cancelled."
            ),
        )

    object_id = _object_id(
        invoice_id,
        "invoice",
    )

    invoice = await db.invoices.find_one(
        {
            "_id":
                object_id,

            "owner_email":
                user_email,
        }
    )

    if not invoice:
        raise HTTPException(
            status_code=404,
            detail="Invoice not found.",
        )

    old_status = invoice.get(
        "status",
        "Pending",
    )

    if old_status == status:
        return serialize_invoice(
            invoice
        )

    # --------------------------------------------------------
    # ACTIVE -> CANCELLED
    # --------------------------------------------------------

    if (
        old_status in ACTIVE_STATUSES
        and status == "Cancelled"
    ):
        await _reverse_sale(
            invoice,
            user_email,
        )

    # --------------------------------------------------------
    # CANCELLED -> ACTIVE
    # --------------------------------------------------------

    elif (
        old_status == "Cancelled"
        and status in ACTIVE_STATUSES
    ):
        restored_invoice = {
            **invoice,
            "status":
                status,
        }

        await _apply_sale(
            restored_invoice,
            user_email,
        )

    # --------------------------------------------------------
    # PENDING -> PAID
    # --------------------------------------------------------

    elif (
        old_status == "Pending"
        and status == "Paid"
    ):
        total = _money(
            invoice.get(
                "total",
                0,
            )
        )

        old_outstanding = _money(
            invoice.get(
                "outstanding",
                0,
            )
        )

        customer_id = invoice.get(
            "customer_id"
        )

        if customer_id:

            await db.customers.update_one(
                {
                    "_id":
                        _object_id(
                            customer_id,
                            "customer",
                        ),

                    "owner_email":
                        user_email,
                },
                {
                    "$inc": {
                        "outstanding":
                            -old_outstanding
                    }
                },
            )

            await _refresh_customer_status(
                customer_id,
                user_email,
            )

        invoice[
            "paid_amount"
        ] = total

        invoice[
            "outstanding"
        ] = 0.0

    # --------------------------------------------------------
    # PAID -> PENDING
    # --------------------------------------------------------

    elif (
        old_status == "Paid"
        and status == "Pending"
    ):
        total = _money(
            invoice.get(
                "total",
                0,
            )
        )

        customer_id = invoice.get(
            "customer_id"
        )

        if customer_id:

            await db.customers.update_one(
                {
                    "_id":
                        _object_id(
                            customer_id,
                            "customer",
                        ),

                    "owner_email":
                        user_email,
                },
                {
                    "$inc": {
                        "outstanding":
                            total
                    }
                },
            )

            await _refresh_customer_status(
                customer_id,
                user_email,
            )

        invoice[
            "paid_amount"
        ] = 0.0

        invoice[
            "outstanding"
        ] = total

    # --------------------------------------------------------
    # SAVE
    # --------------------------------------------------------

    await db.invoices.update_one(
        {
            "_id":
                object_id,

            "owner_email":
                user_email,
        },
        {
            "$set": {
                "status":
                    status,

                "paid_amount":
                    _money(
                        invoice.get(
                            "paid_amount",
                            0,
                        )
                    ),

                "outstanding":
                    _money(
                        invoice.get(
                            "outstanding",
                            0,
                        )
                    ),

                "outstanding_amount":
                    _money(
                        invoice.get(
                            "outstanding",
                            0,
                        )
                    ),

                "payment_status":
                    (
                        "paid"
                        if status == "Paid"
                        else "pending"
                    ),

                "updated_at":
                    datetime.now(
                        timezone.utc
                    ),
            }
        },
    )

    updated = await db.invoices.find_one(
        {
            "_id":
                object_id,

            "owner_email":
                user_email,
        }
    )

    return serialize_invoice(
        updated
    )
