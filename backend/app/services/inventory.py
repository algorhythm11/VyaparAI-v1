from bson.objectid import ObjectId

from app.database import db
from app.models.product import product_document


collection = db.products


# ============================================================
# SERIALIZATION
# ============================================================

def serialize_product(product):
    if not product:
        return None

    product = dict(product)

    if "_id" in product:
        product["id"] = str(product.pop("_id"))

    # --------------------------------------------------------
    # KEEP STOCK AND QUANTITY SYNCHRONIZED
    # --------------------------------------------------------

    try:
        quantity = int(float(product.get("quantity", 0) or 0))
    except (TypeError, ValueError):
        quantity = 0

    try:
        stock = int(float(product.get("stock", quantity) or quantity))
    except (TypeError, ValueError):
        stock = quantity

    # quantity is the source of truth
    product["quantity"] = max(0, quantity)

    # Always expose the same value as stock
    product["stock"] = product["quantity"]

    return product


# ============================================================
# CREATE PRODUCT
# ============================================================

async def create_product(
    data: dict,
    owner_email: str,
):
    data = dict(data)

    # --------------------------------------------------------
    # NORMALIZE QUANTITY / STOCK
    # --------------------------------------------------------

    raw_quantity = data.get(
        "quantity",
        data.get("stock", 0),
    )

    try:
        quantity = int(float(raw_quantity or 0))
    except (TypeError, ValueError):
        quantity = 0

    if quantity < 0:
        quantity = 0

    # Store BOTH fields with the same value
    data["quantity"] = quantity
    data["stock"] = quantity

    product = product_document(
        data,
        owner_email,
    )

    # Make sure product_document did not overwrite them
    product["quantity"] = quantity
    product["stock"] = quantity
    product["owner_email"] = owner_email

    result = await collection.insert_one(product)

    product["_id"] = result.inserted_id

    return serialize_product(product)


# ============================================================
# GET ALL PRODUCTS
# ============================================================

async def get_products(
    owner_email: str,
):
    products = []

    cursor = collection.find(
        {
            "owner_email": owner_email,
        }
    )

    async for product in cursor:
        products.append(
            serialize_product(product)
        )

    return products


# ============================================================
# GET SINGLE PRODUCT
# ============================================================

async def get_product(
    product_id: str,
    owner_email: str,
):
    if not ObjectId.is_valid(product_id):
        return None

    product = await collection.find_one(
        {
            "_id": ObjectId(product_id),
            "owner_email": owner_email,
        }
    )

    if not product:
        return None

    return serialize_product(product)


# ============================================================
# UPDATE PRODUCT
# ============================================================

async def update_product(
    product_id: str,
    data: dict,
    owner_email: str,
):
    if not ObjectId.is_valid(product_id):
        return None

    # --------------------------------------------------------
    # CHECK PRODUCT EXISTS
    # --------------------------------------------------------

    existing = await collection.find_one(
        {
            "_id": ObjectId(product_id),
            "owner_email": owner_email,
        }
    )

    if not existing:
        return None

    update_data = dict(data)

    # --------------------------------------------------------
    # STOCK / QUANTITY
    # --------------------------------------------------------

    # If frontend sends quantity, use it.
    # If frontend sends stock, use stock.
    if (
        "quantity" in update_data
        or "stock" in update_data
    ):

        raw_quantity = update_data.get(
            "quantity",
            update_data.get(
                "stock",
                existing.get(
                    "quantity",
                    existing.get("stock", 0),
                ),
            ),
        )

        try:
            quantity = int(
                float(raw_quantity or 0)
            )
        except (
            TypeError,
            ValueError,
        ):
            quantity = 0

        if quantity < 0:
            quantity = 0

        # IMPORTANT:
        # Both fields are always updated together.
        update_data["quantity"] = quantity
        update_data["stock"] = quantity

    # --------------------------------------------------------
    # PRICE
    # --------------------------------------------------------

    if "price" in update_data:

        try:
            price = float(
                update_data["price"] or 0
            )
        except (
            TypeError,
            ValueError,
        ):
            price = 0

        if price < 0:
            price = 0

        update_data["price"] = price

    # --------------------------------------------------------
    # REMOVE FIELDS THAT SHOULD NOT BE CHANGED
    # --------------------------------------------------------

    update_data.pop(
        "_id",
        None,
    )

    update_data.pop(
        "owner_email",
        None,
    )

    # --------------------------------------------------------
    # UPDATE
    # --------------------------------------------------------

    if update_data:

        result = await collection.update_one(
            {
                "_id": ObjectId(product_id),
                "owner_email": owner_email,
            },
            {
                "$set": update_data,
            },
        )

        if result.matched_count == 0:
            return None

    # --------------------------------------------------------
    # RETURN UPDATED PRODUCT
    # --------------------------------------------------------

    return await get_product(
        product_id,
        owner_email,
    )


# ============================================================
# DELETE PRODUCT
# ============================================================

async def delete_product(
    product_id: str,
    owner_email: str,
):
    if not ObjectId.is_valid(product_id):
        return 0

    result = await collection.delete_one(
        {
            "_id": ObjectId(product_id),
            "owner_email": owner_email,
        }
    )

    return result.deleted_count


# ============================================================
# SEARCH PRODUCTS
# ============================================================

async def search_products(
    query: str,
    owner_email: str,
):
    products = []

    cursor = collection.find(
        {
            "owner_email": owner_email,
            "name": {
                "$regex": query,
                "$options": "i",
            },
        }
    )

    async for product in cursor:
        products.append(
            serialize_product(product)
        )

    return products


# ============================================================
# LOW STOCK PRODUCTS
# ============================================================

async def low_stock_products(
    owner_email: str,
):
    products = []

    cursor = collection.find(
        {
            "owner_email": owner_email,
        }
    )

    async for product in cursor:

        product = serialize_product(product)

        if product["quantity"] < 10:
            products.append(product)

    return products