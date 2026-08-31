import hashlib
import hmac
from typing import Any

import requests
from fastapi import HTTPException

from app.config import settings


RAZORPAY_BASE_URL = "https://api.razorpay.com/v1"


# ============================================================
# CREDENTIALS
# ============================================================

def _credentials() -> tuple[str, str]:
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
                "Razorpay is not configured: "
                "RAZORPAY_KEY_ID is missing "
                "from backend/.env."
            ),
        )

    if not key_secret:
        raise HTTPException(
            status_code=503,
            detail=(
                "Razorpay is not configured: "
                "RAZORPAY_KEY_SECRET is missing "
                "from backend/.env."
            ),
        )

    return key_id, key_secret


# ============================================================
# RAZORPAY REQUEST
# ============================================================

def _request(
    method: str,
    path: str,
    **kwargs: Any,
) -> dict:
    key_id, key_secret = _credentials()

    url = (
        f"{RAZORPAY_BASE_URL}"
        f"{path}"
    )

    try:
        response = requests.request(
            method=method,
            url=url,
            auth=(
                key_id,
                key_secret,
            ),
            timeout=20,
            **kwargs,
        )

    except requests.Timeout as exc:
        print(
            "RAZORPAY TIMEOUT:",
            repr(exc),
        )

        raise HTTPException(
            status_code=502,
            detail=(
                "Razorpay request timed out. "
                "Please check your internet connection "
                "and try again."
            ),
        ) from exc

    except requests.ConnectionError as exc:
        print(
            "RAZORPAY CONNECTION ERROR:",
            repr(exc),
        )

        raise HTTPException(
            status_code=502,
            detail=(
                "Unable to connect to Razorpay. "
                "Please check your internet connection."
            ),
        ) from exc

    except requests.RequestException as exc:
        print(
            "RAZORPAY REQUEST ERROR:",
            repr(exc),
        )

        raise HTTPException(
            status_code=502,
            detail=(
                f"Unable to reach Razorpay: {exc}"
            ),
        ) from exc

    # --------------------------------------------------------
    # PARSE RESPONSE
    # --------------------------------------------------------

    try:
        payload = response.json()
    except ValueError:
        payload = {}

    print(
        "RAZORPAY RESPONSE:",
        response.status_code,
        payload,
    )

    # --------------------------------------------------------
    # ERROR RESPONSE
    # --------------------------------------------------------

    if not response.ok:

        error_data = (
            payload.get(
                "error",
                {}
            )
            if isinstance(
                payload,
                dict
            )
            else {}
        )

        description = str(
            error_data.get(
                "description",
                ""
            )
            or ""
        ).strip()

        reason = str(
            error_data.get(
                "reason",
                ""
            )
            or ""
        ).strip()

        detail = (
            description
            or reason
            or (
                response.text[:500]
                if response.text
                else ""
            )
            or "Razorpay request failed."
        )

        # Authentication errors
        if response.status_code in (
            401,
            403,
        ):
            detail = (
                "Razorpay authentication failed. "
                "Check RAZORPAY_KEY_ID and "
                "RAZORPAY_KEY_SECRET in backend/.env."
            )

        raise HTTPException(
            status_code=502,
            detail=detail,
        )

    if not isinstance(
        payload,
        dict,
    ):
        raise HTTPException(
            status_code=502,
            detail=(
                "Invalid response received from Razorpay."
            ),
        )

    return payload


# ============================================================
# CREATE ORDER
# ============================================================

def create_order(
    invoice_id: str,
    amount_rupees: float,
    customer_name: str,
) -> dict:
    try:
        amount = float(
            amount_rupees
        )
    except (
        TypeError,
        ValueError,
    ) as exc:
        raise HTTPException(
            status_code=422,
            detail=(
                "Invalid payment amount."
            ),
        ) from exc

    amount = round(
        amount,
        2,
    )

    amount_paise = int(
        round(
            amount * 100
        )
    )

    if amount_paise <= 0:
        raise HTTPException(
            status_code=400,
            detail=(
                "Payment amount must be greater than zero."
            ),
        )

    if not invoice_id:
        raise HTTPException(
            status_code=400,
            detail=(
                "Invoice ID is required."
            ),
        )

    customer_name = str(
        customer_name
        or "Customer"
    ).strip()

    if not customer_name:
        customer_name = "Customer"

    payload = {
        "amount": amount_paise,
        "currency": "INR",
        "receipt": (
            f"vyapar_{invoice_id}"
        )[:40],
        "notes": {
            "invoice_id": str(
                invoice_id
            ),
            "customer": customer_name[:200],
        },
    }

    print(
        "CREATING RAZORPAY ORDER:",
        payload,
    )

    order = _request(
        "POST",
        "/orders",
        json=payload,
    )

    # --------------------------------------------------------
    # VALIDATE ORDER
    # --------------------------------------------------------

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
        returned_amount = int(
            order.get(
                "amount",
                0,
            )
        )
    except (
        TypeError,
        ValueError,
    ):
        returned_amount = 0

    if returned_amount != amount_paise:
        raise HTTPException(
            status_code=502,
            detail=(
                "Razorpay returned an incorrect "
                "payment amount."
            ),
        )

    currency = str(
        order.get(
            "currency",
            "INR",
        )
    ).upper()

    if currency != "INR":
        raise HTTPException(
            status_code=502,
            detail=(
                "Razorpay returned a non-INR order."
            ),
        )

    return {
        **order,
        "id": order_id,
        "amount": returned_amount,
        "currency": currency,
    }


# ============================================================
# VERIFY SIGNATURE
# ============================================================

def verify_signature(
    order_id: str,
    payment_id: str,
    signature: str,
) -> bool:
    _, key_secret = _credentials()

    if not order_id:
        return False

    if not payment_id:
        return False

    if not signature:
        return False

    message = (
        f"{order_id}|{payment_id}"
    )

    expected = hmac.new(
        key_secret.encode(
            "utf-8"
        ),
        message.encode(
            "utf-8"
        ),
        hashlib.sha256,
    ).hexdigest()

    return hmac.compare_digest(
        expected,
        signature,
    )


# ============================================================
# FETCH PAYMENT
# ============================================================

def fetch_payment(
    payment_id: str,
) -> dict:
    if not payment_id:
        raise HTTPException(
            status_code=400,
            detail=(
                "Razorpay payment ID is required."
            ),
        )

    return _request(
        "GET",
        f"/payments/{payment_id}",
    )


# ============================================================
# CAPTURE PAYMENT
# ============================================================

def capture_payment(
    payment_id: str,
    amount_paise: int,
) -> dict:
    if not payment_id:
        raise HTTPException(
            status_code=400,
            detail=(
                "Razorpay payment ID is required."
            ),
        )

    try:
        amount_paise = int(
            amount_paise
        )
    except (
        TypeError,
        ValueError,
    ) as exc:
        raise HTTPException(
            status_code=422,
            detail=(
                "Invalid capture amount."
            ),
        ) from exc

    if amount_paise <= 0:
        raise HTTPException(
            status_code=400,
            detail=(
                "Capture amount must be greater than zero."
            ),
        )

    return _request(
        "POST",
        f"/payments/{payment_id}/capture",
        json={
            "amount": amount_paise,
            "currency": "INR",
        },
    )
