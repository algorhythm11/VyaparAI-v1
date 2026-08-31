from os import getenv
from typing import Any

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt

from app.config import settings


# ============================================================
# OAUTH2
# ============================================================

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/api/auth/login"
)


# ============================================================
# SETTINGS HELPERS
# ============================================================

def _get_setting(
    name: str,
    default: Any = None,
) -> Any:
    """
    Read a setting safely.

    Supports both:
        settings.SECRET_KEY
        settings.JWT_SECRET
        settings.JWT_SECRET_KEY

    and their environment variables.

    This prevents authentication from crashing because
    different parts of the project use different names.
    """

    value = getattr(
        settings,
        name,
        None,
    )

    if value:
        return value

    env_value = getenv(name)

    if env_value:
        return env_value

    return default


def _get_secret_key() -> str:
    secret = (
        _get_setting("SECRET_KEY")
        or _get_setting("JWT_SECRET")
        or _get_setting("JWT_SECRET_KEY")
    )

    if not secret:
        raise RuntimeError(
            "JWT secret is not configured. "
            "Set JWT_SECRET or SECRET_KEY in the environment."
        )

    return str(secret)


def _get_algorithm() -> str:
    algorithm = (
        _get_setting("JWT_ALGORITHM")
        or _get_setting("ALGORITHM")
        or getenv("JWT_ALGORITHM")
        or "HS256"
    )

    return str(algorithm)


# ============================================================
# CURRENT USER
# ============================================================

async def get_current_user(
    token: str = Depends(
        oauth2_scheme
    ),
):
    """
    Validate the JWT access token and return
    the authenticated user payload.
    """

    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={
            "WWW-Authenticate": "Bearer"
        },
    )

    try:

        secret_key = _get_secret_key()
        algorithm = _get_algorithm()

        payload = jwt.decode(
            token,
            secret_key,
            algorithms=[algorithm],
        )

        # ----------------------------------------------------
        # JWT subject
        # ----------------------------------------------------

        user_id = payload.get(
            "sub"
        )

        if not user_id:
            raise credentials_exception

        return payload

    except JWTError:
        raise credentials_exception

    except RuntimeError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=(
                "Authentication is not configured correctly "
                "on the server."
            ),
        )


# ============================================================
# OPTIONAL USER DEPENDENCY
# ============================================================

async def get_optional_current_user(
    token: str | None = Depends(
        OAuth2PasswordBearer(
            tokenUrl="/api/auth/login",
            auto_error=False,
        )
    ),
):
    """
    Optional authentication.

    Returns None when the user is not logged in.
    """

    if not token:
        return None

    try:

        secret_key = _get_secret_key()
        algorithm = _get_algorithm()

        payload = jwt.decode(
            token,
            secret_key,
            algorithms=[algorithm],
        )

        if not payload.get("sub"):
            return None

        return payload

    except (
        JWTError,
        RuntimeError,
    ):
        return None
