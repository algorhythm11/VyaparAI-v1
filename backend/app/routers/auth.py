from fastapi import APIRouter, HTTPException

from app.schemas.user import (
    RegisterSchema,
    LoginSchema,
    GoogleLoginSchema,
    PhoneOTPSendSchema,
    PhoneOTPVerifySchema,
    TokenSchema,
    ForgotPasswordSchema,
    ResetPasswordSchema,
)

from app.services.auth import (
    register_user,
    login_user,
    login_with_google,
    send_phone_otp,
    verify_phone_otp,
    create_reset_token,
    reset_user_password,
)

from app.utils.security import (
    verify_password_reset_token,
)


# ============================================================
# AUTH ROUTER
# ============================================================
#
# Frontend calls:
#
#   /auth/register
#   /auth/login
#   /auth/google
#   /auth/phone/send-otp
#   /auth/phone/verify-otp
#   /auth/forgot-password
#   /auth/reset-password
#
# Therefore the prefix MUST be /auth.
#
router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


# ============================================================
# REGISTER
# ============================================================

@router.post(
    "/register",
    response_model=TokenSchema,
)
async def register(
    data: RegisterSchema,
):
    try:
        user = await register_user(
            data.name,
            data.email,
            data.password,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    if not user:
        raise HTTPException(
            status_code=400,
            detail="User already exists",
        )

    # --------------------------------------------------------
    # Automatically log in after successful registration.
    # This allows Create Account to go directly to dashboard.
    # --------------------------------------------------------

    result = await login_user(
        data.email,
        data.password,
    )

    if not result:
        raise HTTPException(
            status_code=500,
            detail=(
                "Account created successfully, "
                "but automatic login failed."
            ),
        )

    return {
        "access_token": result["token"],
        "token_type": "bearer",
        "user": result["user"],
    }


# ============================================================
# LOGIN
# ============================================================

@router.post(
    "/login",
    response_model=TokenSchema,
)
async def login(
    data: LoginSchema,
):
    try:
        result = await login_user(
            data.email,
            data.password,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    if not result:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password",
        )

    return {
        "access_token": result["token"],
        "token_type": "bearer",
        "user": result["user"],
    }


# ============================================================
# GOOGLE LOGIN / CREATE ACCOUNT
# ============================================================

@router.post(
    "/google",
    response_model=TokenSchema,
)
async def google_login(
    data: GoogleLoginSchema,
):
    try:
        result = await login_with_google(
            data.credential
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=401,
            detail=str(exc),
        ) from exc

    except RuntimeError as exc:
        raise HTTPException(
            status_code=503,
            detail=str(exc),
        ) from exc

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=(
                "Google authentication failed."
            ),
        ) from exc

    if not result:
        raise HTTPException(
            status_code=401,
            detail="Unable to verify Google account",
        )

    return {
        "access_token": result["token"],
        "token_type": "bearer",
        "user": result["user"],
    }


# ============================================================
# SEND PHONE OTP
# ============================================================

@router.post(
    "/phone/send-otp"
)
async def phone_send_otp(
    data: PhoneOTPSendSchema,
):
    try:
        phone = await send_phone_otp(
            data.phone
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    except RuntimeError as exc:
        raise HTTPException(
            status_code=503,
            detail=str(exc),
        ) from exc

    return {
        "message": "OTP sent successfully",
        "phone": phone,
    }


# ============================================================
# VERIFY PHONE OTP
# ============================================================

@router.post(
    "/phone/verify-otp",
    response_model=TokenSchema,
)
async def phone_verify_otp(
    data: PhoneOTPVerifySchema,
):
    try:
        result = await verify_phone_otp(
            data.phone,
            data.otp,
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    except RuntimeError as exc:
        raise HTTPException(
            status_code=503,
            detail=str(exc),
        ) from exc

    if not result:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired OTP",
        )

    return {
        "access_token": result["token"],
        "token_type": "bearer",
        "user": result["user"],
    }


# ============================================================
# FORGOT PASSWORD
# ============================================================

@router.post(
    "/forgot-password"
)
async def forgot_password(
    data: ForgotPasswordSchema,
):
    try:
        token = await create_reset_token(
            data.email
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Unable to process password reset request.",
        ) from exc

    return {
        "message": (
            "If an account exists with this email, "
            "a password reset link has been generated."
        ),
        "token": token,
    }


# ============================================================
# RESET PASSWORD
# ============================================================

@router.post(
    "/reset-password"
)
async def reset_password(
    data: ResetPasswordSchema,
):
    email = verify_password_reset_token(
        data.token
    )

    if not email:
        raise HTTPException(
            status_code=400,
            detail="Invalid or expired reset link",
        )

    if len(data.password) < 6:
        raise HTTPException(
            status_code=400,
            detail=(
                "Password must be at least "
                "6 characters"
            ),
        )

    success = await reset_user_password(
        email,
        data.password,
    )

    if not success:
        raise HTTPException(
            status_code=400,
            detail="Unable to reset password",
        )

    return {
        "message": "Password reset successfully"
    }
