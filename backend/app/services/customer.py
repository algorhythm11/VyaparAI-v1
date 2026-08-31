from datetime import datetime, timezone

from bson import ObjectId
from fastapi import HTTPException

from app.database import db


def serialize_customer(customer):
    if not customer:
        return customer

    customer["id"] = str(customer.pop("_id"))

    return customer


def _object_id(customer_id: str):
    if not customer_id or not ObjectId.is_valid(customer_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid customer ID",
        )

    return ObjectId(customer_id)


async def create_customer(
    data: dict,
    user_email: str,
):
    name = str(data.get("name", "")).strip()
    phone = str(data.get("phone", "")).strip()

    if not name:
        raise HTTPException(
            status_code=422,
            detail="Customer name is required.",
        )

    if not phone:
        raise HTTPException(
            status_code=422,
            detail="Customer phone is required.",
        )

    customer = {
        "name": name,
        "phone": phone,

        "email": (
            str(data.get("email", "")).strip()
            if data.get("email")
            else None
        ),

        "address": (
            str(data.get("address", "")).strip()
            if data.get("address")
            else None
        ),

        "totalPurchase": float(
            data.get("totalPurchase", 0) or 0
        ),

        "outstanding": float(
            data.get("outstanding", 0) or 0
        ),

        "paymentStatus": data.get(
            "paymentStatus",
            "paid",
        ),

        "owner_email": user_email,

        "created_at": datetime.now(
            timezone.utc
        ),

        "updated_at": datetime.now(
            timezone.utc
        ),
    }

    result = await db.customers.insert_one(
        customer
    )

    customer["_id"] = result.inserted_id

    return serialize_customer(customer)


async def get_customers(
    user_email: str,
):
    customers = []

    cursor = (
        db.customers
        .find(
            {
                "owner_email": user_email
            }
        )
        .sort(
            "created_at",
            -1,
        )
    )

    async for customer in cursor:
        customers.append(
            serialize_customer(customer)
        )

    return customers


async def get_customer(
    customer_id: str,
    user_email: str,
):
    customer = await db.customers.find_one(
        {
            "_id": _object_id(customer_id),
            "owner_email": user_email,
        }
    )

    return serialize_customer(customer)


async def update_customer(
    customer_id: str,
    data: dict,
    user_email: str,
):
    object_id = _object_id(customer_id)

    customer = await db.customers.find_one(
        {
            "_id": object_id,
            "owner_email": user_email,
        }
    )

    if not customer:
        return None

    update_data = {}

    allowed_fields = {
        "name",
        "phone",
        "email",
        "address",
        "totalPurchase",
        "outstanding",
        "paymentStatus",
    }

    for key, value in data.items():
        if key in allowed_fields and value is not None:
            update_data[key] = value

    if "name" in update_data:
        update_data["name"] = str(
            update_data["name"]
        ).strip()

    if "phone" in update_data:
        update_data["phone"] = str(
            update_data["phone"]
        ).strip()

    update_data["updated_at"] = datetime.now(
        timezone.utc
    )

    if update_data:
        await db.customers.update_one(
            {
                "_id": object_id,
                "owner_email": user_email,
            },
            {
                "$set": update_data
            },
        )

    updated = await db.customers.find_one(
        {
            "_id": object_id,
            "owner_email": user_email,
        }
    )

    return serialize_customer(updated)


async def delete_customer(
    customer_id: str,
    user_email: str,
):
    object_id = _object_id(customer_id)

    result = await db.customers.delete_one(
        {
            "_id": object_id,
            "owner_email": user_email,
        }
    )

    return result.deleted_count