from datetime import datetime, timezone


def customer_document(
    data: dict,
    user_email: str,
):
    now = datetime.now(timezone.utc)

    return {
        "name": str(
            data.get("name", "")
        ).strip(),

        "phone": str(
            data.get("phone", "")
        ).strip(),

        "email": str(
            data.get("email") or ""
        ).strip(),

        "address": str(
            data.get("address") or ""
        ).strip(),

        "totalPurchase": 0.0,

        "outstanding": 0.0,

        "paymentStatus": "Paid",

        "owner_email": user_email,

        "created_at": now,

        "updated_at": now,
    }