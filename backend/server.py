from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import io
import re
import uuid
import base64
import secrets
import asyncio
import ipaddress
import logging
from html import escape
from html.parser import HTMLParser
from urllib.parse import urlparse
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Dict, Any, Literal

import bcrypt
import httpx
import jwt as pyjwt
import stripe
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response, UploadFile, File
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ReturnDocument
from pydantic import BaseModel, Field, EmailStr

# --- Setup ---
UPLOAD_DIR = Path(
    os.environ.get("UPLOAD_DIR", "/tmp/uploads" if os.environ.get("VERCEL") else str(ROOT_DIR / "uploads"))
)
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

def _mongo_int_env(name: str, default: int, minimum: int, maximum: int) -> int:
    raw = os.environ.get(name, str(default))
    try:
        value = int(raw)
    except ValueError as exc:
        raise RuntimeError(f"{name} must be an integer") from exc
    if not minimum <= value <= maximum:
        raise RuntimeError(f"{name} must be between {minimum} and {maximum}")
    return value


def _validate_mongo_url(value: str) -> str:
    value = value.strip()
    parsed = urlparse(value)
    if parsed.scheme not in ("mongodb", "mongodb+srv") or not parsed.hostname:
        raise RuntimeError("MONGO_URL must be a mongodb:// or mongodb+srv:// URI")

    allow_local = os.environ.get("MONGO_ALLOW_LOCAL", "").lower() in ("1", "true", "yes")
    host = parsed.hostname.lower()
    if allow_local:
        return value
    if host == "localhost" or host.endswith(".localhost") or host.endswith(".local"):
        raise RuntimeError("MONGO_URL must point to a hosted MongoDB service")
    try:
        address = ipaddress.ip_address(host)
        if address.is_private or address.is_loopback or address.is_link_local:
            raise RuntimeError("MONGO_URL must point to a hosted MongoDB service")
    except ValueError:
        pass
    return value


mongo_url = _validate_mongo_url(os.environ["MONGO_URL"])
mongo_db_name = os.environ["DB_NAME"].strip()
if not mongo_db_name:
    raise RuntimeError("DB_NAME must not be empty")

mongo_max_pool_size = _mongo_int_env("MONGO_MAX_POOL_SIZE", 10, 1, 100)
mongo_server_selection_timeout_ms = _mongo_int_env(
    "MONGO_SERVER_SELECTION_TIMEOUT_MS", 10000, 1000, 60000
)
client = AsyncIOMotorClient(
    mongo_url,
    appname="whiteowlz-api",
    maxPoolSize=mongo_max_pool_size,
    minPoolSize=0,
    serverSelectionTimeoutMS=mongo_server_selection_timeout_ms,
    connectTimeoutMS=10000,
    socketTimeoutMS=20000,
    retryWrites=True,
    retryReads=True,
)
db = client[mongo_db_name]

app = FastAPI(title="White Owlz API")
api = APIRouter(prefix="/api")

JWT_ALGORITHM = "HS256"
JWT_SECRET = os.environ["JWT_SECRET"]
if len(JWT_SECRET) < 32:
    raise RuntimeError("JWT_SECRET must be at least 32 characters")

logger = logging.getLogger("whiteowlz")
logging.basicConfig(level=logging.INFO)

# --- Email (Emergent managed proxy) ---
EMAIL_BASE_URL = "https://integrations.emergentagent.com"
EMAIL_KEY = os.environ["EMERGENT_EMAIL_KEY"]
EMAIL_FROM_NAME = os.environ["EMAIL_FROM_NAME"]
EMAIL_REPLY_TO = os.environ.get("EMAIL_REPLY_TO")

_SHORTENERS = ("bit.ly", "tinyurl.com", "t.co", "is.gd", "cutt.ly", "goo.gl", "rebrand.ly")
_CRED_ASK = ("reply with your password", "reply with the code", "send your password", "cvv",
             "send us your password", "enter your password below", "confirm your card number",
             "your full card number", "seed phrase", "recovery phrase", "verify your card",
             "social security number", "confirm your bank details")
_HOSTISH = re.compile(r"\b(?:https?://)?((?:[a-z0-9-]+\.)+[a-z]{2,})", re.I)


def _host_ok(host: str) -> bool:
    if not host or "xn--" in host:
        return False
    try:
        ipaddress.ip_address(host)
        return False
    except ValueError:
        pass
    return not any(host == s or host.endswith("." + s) for s in _SHORTENERS)


def _same_site(shown: str, real: str) -> bool:
    return shown == real or real.endswith("." + shown) or shown.endswith("." + real)


class _EmailScan(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags, self.urls, self.anchors = set(), [], []
        self._href, self._text = None, []

    def handle_starttag(self, tag, attrs):
        self.tags.add(tag.lower())
        self.urls += [v for k, v in attrs if k.lower() in ("href", "src") and v]
        if tag.lower() == "a":
            self._href = dict((k.lower(), v) for k, v in attrs).get("href")
            self._text = []

    def handle_data(self, data):
        if self._href is not None:
            self._text.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "a" and self._href is not None:
            self.anchors.append((self._href, "".join(self._text)))
            self._href, self._text = None, []


def _assert_safe_email(subject: str, html: str) -> None:
    scan = _EmailScan(); scan.feed(html)
    if scan.tags & {"form", "input", "textarea", "select"}:
        raise ValueError("No forms or input fields in email (G2)")
    body = f"{subject}\n{html}".lower()
    for p in _CRED_ASK:
        if p in body:
            raise ValueError(f"Email asks the recipient for credentials: {p!r} (G2)")
    for url in scan.urls:
        low = url.strip().lower()
        if low.startswith(("mailto:", "tel:", "cid:", "#")):
            continue
        if not low.startswith("https://"):
            raise ValueError(f"Email links/assets must be absolute https: {url!r} (G3)")
        host = urlparse(low).hostname or ""
        if not _host_ok(host) or urlparse(low).username is not None:
            raise ValueError(f"Shortened, numeric-host or credential-bearing URL: {url!r} (G3)")
    for href, text in scan.anchors:
        real = urlparse(href.strip().lower()).hostname or ""
        if not real:
            continue
        for m in _HOSTISH.finditer(text):
            if not _same_site(m.group(1).lower(), real):
                raise ValueError(f"Anchor text {m.group(1)!r} != real link host {real!r} (G3)")


async def send_email(*, to: str, subject: str, html: str, reply_to: Optional[str] = None) -> Optional[str]:
    _assert_safe_email(subject, html)
    payload = {"to": [to], "subject": subject, "html": html, "from_name": EMAIL_FROM_NAME}
    if reply_to or EMAIL_REPLY_TO:
        payload["contact_email"] = reply_to or EMAIL_REPLY_TO
    async with httpx.AsyncClient(timeout=30) as client_http:
        resp = await client_http.post(
            f"{EMAIL_BASE_URL}/api/v1/email/send",
            headers={"X-Email-Key": EMAIL_KEY},
            json=payload,
        )
    resp.raise_for_status()
    return resp.json().get("id")


def _order_email_html(order: Dict[str, Any]) -> str:
    info = order.get("shipping_info", {})
    rows = ""
    for it in order["items"]:
        variant = " / ".join([str(v) for v in [it.get("size"), it.get("color")] if v])
        variant_txt = f" &middot; {escape(variant)}" if variant else ""
        line_total = it["price"] * it["quantity"]
        rows += (
            '<tr><td style="padding:10px 0;border-bottom:1px solid #e2d8c3;font-family:Georgia,serif;font-size:14px;color:#1a1918">'
            f'{escape(it["name"])}{variant_txt} &times; {it["quantity"]}</td>'
            '<td style="padding:10px 0;border-bottom:1px solid #e2d8c3;text-align:right;font-family:Georgia,serif;font-size:14px;color:#1a1918">'
            f'&#8377;{line_total:.0f}</td></tr>'
        )

    def money_row(label: str, amount: str, bold: bool = False, red: bool = False) -> str:
        size = 16 if bold else 13
        weight = "bold" if bold else "normal"
        color = "#c63a2e" if red else "#1a1918"
        return (
            f'<tr><td style="padding:5px 0;font-family:Georgia,serif;font-size:{size}px;color:{color};font-weight:{weight}">{label}</td>'
            f'<td style="padding:5px 0;text-align:right;font-family:Georgia,serif;font-size:{size}px;color:{color};font-weight:{weight}">{amount}</td></tr>'
        )

    totals_rows = money_row("Subtotal", f'&#8377;{order["subtotal"]:.0f}')
    if order.get("discount"):
        totals_rows += money_row(f'Discount ({escape(order.get("coupon_code") or "")})', f'&minus;&#8377;{order["discount"]:.0f}', red=True)
    totals_rows += money_row("Shipping", "Free" if order["shipping"] == 0 else f'&#8377;{order["shipping"]:.0f}')
    totals_rows += money_row("Tax", f'&#8377;{order["tax"]:.0f}')
    totals_rows += money_row("Total", f'&#8377;{order["total"]:.0f}', bold=True)
    pay_label = "Cash on Delivery" if order["payment_method"] == "cod" else "Paid online (card)"
    ship_line = ", ".join([s for s in [info.get("address"), info.get("city"), info.get("zip")] if s])
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#efe5d0;padding:32px 0"><tr><td align="center">'
        '<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#fbf7ee;border:1px solid #e2d8c3;padding:36px">'
        f'<tr><td style="font-family:Georgia,serif;font-size:26px;color:#1a1918;padding-bottom:4px">{escape(EMAIL_FROM_NAME)}</td></tr>'
        '<tr><td style="font-family:Courier,monospace;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#5c564d;padding-bottom:24px">Order confirmed</td></tr>'
        f'<tr><td style="font-family:Georgia,serif;font-size:15px;color:#1a1918;padding-bottom:8px">Hi {escape(info.get("name", "there"))},</td></tr>'
        '<tr><td style="font-family:Georgia,serif;font-size:14px;color:#5c564d;line-height:1.6;padding-bottom:24px">'
        f'Thank you for your order. The owls are packing it now. Order <strong style="color:#c63a2e">#{escape(order["id"][:8].upper())}</strong> &middot; {escape(pay_label)}.</td></tr>'
        f'<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">{rows}</table></td></tr>'
        f'<tr><td style="padding-top:16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">{totals_rows}</table></td></tr>'
        '<tr><td style="font-family:Georgia,serif;font-size:13px;color:#5c564d;line-height:1.6;padding-top:24px">'
        f'Shipping to: {escape(ship_line)}. Sign in to your account on the {escape(EMAIL_FROM_NAME)} store to track this order.</td></tr>'
        '<tr><td style="font-family:Courier,monospace;font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#5c564d;padding-top:28px">'
        f'Sent by {escape(EMAIL_FROM_NAME)}. We never ask for your password or payment details by email.</td></tr>'
        '</table></td></tr></table>'
    )


async def _send_order_confirmation(order_id: str):
    try:
        res = await db.orders.update_one(
            {"id": order_id, "email_sent": {"$ne": True}},
            {"$set": {"email_sent": True}},
        )
        if res.modified_count == 0:
            return
        order = await db.orders.find_one({"id": order_id}, {"_id": 0})
        to = (order or {}).get("shipping_info", {}).get("email")
        if not order or not to:
            return
        subject = f"Your {EMAIL_FROM_NAME} order is confirmed — #{order_id[:8].upper()}"
        email_id = await send_email(to=to, subject=subject, html=_order_email_html(order))
        logger.info("Order confirmation email sent for %s (email_id=%s)", order_id, email_id)

        # Also notify the admin mailbox for every new order so operators see
        # each placement in real time. Failures here don't affect the customer
        # confirmation flag (that has already been sent).
        try:
            admin_email = (os.environ.get("ADMIN_EMAIL") or "").lower().strip()
            if admin_email and admin_email != (to or "").lower().strip():
                buyer = (order.get("shipping_info") or {}).get("name", "Customer")
                admin_subject = (
                    f"[{EMAIL_FROM_NAME}] New order #{order_id[:8].upper()} "
                    f"— {buyer} · \u20b9{order['total']:.0f}"
                )
                await send_email(to=admin_email, subject=admin_subject, html=_order_email_html(order))
                logger.info("Admin order notification sent to %s for %s", admin_email, order_id)
        except Exception as e:
            logger.warning("Admin order notification failed for %s: %s", order_id, e)
    except Exception as e:
        await db.orders.update_one({"id": order_id}, {"$set": {"email_sent": False}})
        logger.error("Order confirmation email failed for %s: %s", order_id, e)

# --- Helpers ---
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode(), hashed.encode())
    except Exception:
        return False


def create_access_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "type": "access",
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
    }
    return pyjwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> Dict[str, Any]:
    return pyjwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])


async def get_current_user_optional(request: Request) -> Optional[Dict[str, Any]]:
    auth = request.headers.get("Authorization", "")
    token = auth[7:] if auth.startswith("Bearer ") else request.cookies.get("access_token")
    if token:
        try:
            payload = decode_token(token)
            user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
            if user:
                return user
        except Exception:
            pass
    # Emergent-managed Google Auth session cookie fallback
    session_token = request.cookies.get("session_token")
    if session_token:
        sess = await db.user_sessions.find_one({"session_token": session_token}, {"_id": 0})
        if sess:
            expires_at = sess.get("expires_at")
            if isinstance(expires_at, str):
                try:
                    expires_at = datetime.fromisoformat(expires_at)
                except Exception:
                    expires_at = None
            if expires_at is not None:
                if expires_at.tzinfo is None:
                    expires_at = expires_at.replace(tzinfo=timezone.utc)
                if expires_at >= datetime.now(timezone.utc):
                    user = await db.users.find_one({"id": sess["user_id"]}, {"_id": 0, "password_hash": 0})
                    if user:
                        return user
    return None


async def get_current_user(request: Request) -> Dict[str, Any]:
    user = await get_current_user_optional(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user


async def get_admin_user(request: Request) -> Dict[str, Any]:
    user = await get_current_user(request)
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


# --- Models ---
class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str = Field(min_length=1, max_length=100)
    age: Optional[int] = Field(default=None, ge=13, le=120)
    phone: Optional[str] = ""
    gender: Optional[str] = ""    # "male" | "female" | "other" | "prefer_not_to_say"
    address: Optional[str] = ""


class VerifySignupOtpRequest(BaseModel):
    challenge_token: str
    otp: str = Field(min_length=6, max_length=6)


class UserLogin(BaseModel):
    email: str  # username or email
    password: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class VerifyOtpRequest(BaseModel):
    email: EmailStr
    otp: str = Field(min_length=6, max_length=6)


class ResetPasswordRequest(BaseModel):
    reset_token: str
    new_password: str = Field(min_length=6)


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=6)


class ChangeEmailRequest(BaseModel):
    current_password: str
    new_email: EmailStr


class Verify2FARequest(BaseModel):
    challenge_token: str
    otp: str = Field(min_length=6, max_length=6)
    remember_device: bool = False


class Toggle2FARequest(BaseModel):
    enabled: bool
    current_password: str


class ProductVariant(BaseModel):
    size: Optional[str] = None
    color: Optional[str] = None
    stock: int = Field(default=100, ge=0)


class ProductCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=5000)
    price: float = Field(gt=0)
    compare_at_price: Optional[float] = Field(default=None, gt=0)
    gender: Literal["men", "women", "unisex"]
    category: Literal["tshirts", "hoodies", "wallets"]
    subcategory: Optional[str] = None  # oversized | gym-fit | regular-fit (for tshirts)
    images: List[str] = []
    variants: List[ProductVariant] = []
    tags: List[str] = []
    featured: bool = False
    active: bool = True


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = Field(default=None, gt=0)
    compare_at_price: Optional[float] = Field(default=None, gt=0)
    gender: Optional[Literal["men", "women", "unisex"]] = None
    category: Optional[Literal["tshirts", "hoodies", "wallets"]] = None
    subcategory: Optional[str] = None
    images: Optional[List[str]] = None
    variants: Optional[List[ProductVariant]] = None
    tags: Optional[List[str]] = None
    featured: Optional[bool] = None
    active: Optional[bool] = None


class CartItem(BaseModel):
    product_id: str
    quantity: int = Field(default=1, ge=1, le=99)
    size: Optional[str] = None
    color: Optional[str] = None


class OrderCreate(BaseModel):
    items: List[CartItem] = Field(min_length=1, max_length=100)
    shipping_name: str = Field(min_length=1, max_length=100)
    shipping_email: EmailStr
    shipping_phone: str = Field(min_length=5, max_length=30)
    shipping_address: str = Field(min_length=1, max_length=300)
    shipping_city: str = Field(min_length=1, max_length=100)
    shipping_state: str = Field(default="", max_length=100)
    shipping_zip: str = Field(min_length=1, max_length=20)
    shipping_country: str = Field(default="India", max_length=100)
    payment_method: Literal["stripe", "cod"]
    coupon_code: Optional[str] = None
    notes: Optional[str] = Field(default="", max_length=1000)


class ReviewMedia(BaseModel):
    type: str  # "image" | "video"
    url: str


class ReviewCreate(BaseModel):
    product_id: str
    rating: int = Field(ge=1, le=5)
    title: str = ""
    body: str = ""
    media: List[ReviewMedia] = []


class WishlistAdd(BaseModel):
    product_id: str


class CouponCreate(BaseModel):
    code: str
    type: str = "percent"  # percent | fixed
    value: float = Field(gt=0)
    min_order: float = Field(default=0, ge=0)
    max_uses: Optional[int] = Field(default=None, ge=1)
    active: bool = True


class CouponUpdate(BaseModel):
    value: Optional[float] = Field(default=None, gt=0)
    min_order: Optional[float] = Field(default=None, ge=0)
    max_uses: Optional[int] = Field(default=None, ge=1)
    active: Optional[bool] = None


class CouponValidate(BaseModel):
    code: str
    subtotal: float = Field(ge=0)


# --- Auth Endpoints ---
def _signup_otp_email_html(otp: str, name: str) -> str:
    return f"""
    <div style="font-family:Georgia,serif;background:#efe5d0;padding:32px;color:#1a1918">
      <div style="max-width:520px;margin:0 auto;background:#fff;padding:40px 32px;border:1px solid #e2d8c3">
        <div style="font-family:Menlo,monospace;font-size:11px;letter-spacing:0.3em;text-transform:uppercase;color:#5c564d;margin-bottom:12px">
          &mdash; White Owlz &middot; Verify your email
        </div>
        <h1 style="font-size:30px;line-height:1.05;margin:0 0 16px">
          Welcome, {escape(name or 'owl')}.<br>
          <span style="font-style:italic;color:#c63a2e">one last step.</span>
        </h1>
        <p style="font-size:15px;line-height:1.6">
          Enter this 6-digit code on the signup page to finish creating your account.
          It expires in 10 minutes.
        </p>
        <div style="margin:32px 0;text-align:center">
          <div style="display:inline-block;background:#1a1918;color:#efe5d0;font-family:Menlo,monospace;font-size:36px;letter-spacing:0.4em;padding:20px 32px;border-radius:4px">
            {otp}
          </div>
        </div>
        <p style="font-size:12px;color:#5c564d;font-family:Menlo,monospace;letter-spacing:0.1em">
          Didn't sign up? Ignore this email — no account is created without this code.
        </p>
      </div>
    </div>
    """


@api.post("/auth/register")
async def register(payload: UserRegister):
    """Create the user in `email_verified=False` state and email a 6-digit OTP.

    The user cannot log in until they call /auth/verify-signup-otp with the code.
    """
    email = payload.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing and existing.get("email_verified"):
        raise HTTPException(status_code=400, detail="Email already registered")

    user_id = existing["id"] if existing else str(uuid.uuid4())
    profile = {
        "id": user_id,
        "email": email,
        "name": payload.name,
        "age": payload.age,
        "phone": (payload.phone or "").strip(),
        "gender": (payload.gender or "").strip(),
        "address": (payload.address or "").strip(),
        "password_hash": hash_password(payload.password),
        "role": "customer",
        "email_verified": False,
        "created_at": existing.get("created_at", now_iso()) if existing else now_iso(),
    }
    if existing:
        await db.users.update_one({"id": existing["id"]}, {"$set": profile})
    else:
        await db.users.insert_one(profile)

    # Invalidate any previous unused signup OTPs for this user
    await db.signup_otps.update_many(
        {"user_id": user_id, "used": False},
        {"$set": {"used": True, "invalidated_at": now_iso()}},
    )

    otp = f"{secrets.randbelow(1_000_000):06d}"
    otp_hash = bcrypt.hashpw(otp.encode(), bcrypt.gensalt(rounds=6)).decode()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)
    await db.signup_otps.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "email": email,
        "otp_hash": otp_hash,
        "expires_at": expires_at,
        "attempts": 0,
        "used": False,
        "created_at": datetime.now(timezone.utc),
    })

    async def _send():
        try:
            await send_email(
                to=email,
                subject="White Owlz — Verify your email",
                html=_signup_otp_email_html(otp, payload.name),
            )
        except Exception as e:
            logger.exception("Failed to send signup OTP email: %s", e)
    asyncio.create_task(_send())

    challenge_token = pyjwt.encode(
        {
            "sub": user_id,
            "email": email,
            "purpose": "signup_verification",
            "exp": datetime.now(timezone.utc) + timedelta(minutes=11),
        },
        JWT_SECRET,
        algorithm=JWT_ALGORITHM,
    )
    return {
        "requires_verification": True,
        "challenge_token": challenge_token,
        "email_masked": _mask_email(email),
    }


@api.post("/auth/verify-signup-otp")
async def verify_signup_otp(payload: VerifySignupOtpRequest):
    """Complete signup: verify the emailed OTP, flip email_verified=True, issue JWT."""
    try:
        data = pyjwt.decode(payload.challenge_token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except pyjwt.ExpiredSignatureError:
        raise HTTPException(400, "Verification expired. Please sign up again.")
    except Exception:
        raise HTTPException(400, "Invalid challenge")
    if data.get("purpose") != "signup_verification":
        raise HTTPException(400, "Invalid challenge")

    user_id = data["sub"]
    otp_doc = await db.signup_otps.find_one(
        {"user_id": user_id, "used": False},
        sort=[("created_at", -1)],
    )
    if not otp_doc:
        raise HTTPException(400, "No pending verification — please sign up again")

    if otp_doc.get("attempts", 0) >= 5:
        await db.signup_otps.update_one({"id": otp_doc["id"]}, {"$set": {"used": True}})
        raise HTTPException(429, "Too many attempts. Sign up again to get a new code.")

    expires_at = otp_doc["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(400, "Code expired — please sign up again")

    if not bcrypt.checkpw(payload.otp.encode(), otp_doc["otp_hash"].encode()):
        await db.signup_otps.update_one({"id": otp_doc["id"]}, {"$inc": {"attempts": 1}})
        raise HTTPException(400, "Invalid code")

    await db.signup_otps.update_one({"id": otp_doc["id"]}, {"$set": {"used": True}})
    await db.users.update_one({"id": user_id}, {"$set": {"email_verified": True}})
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    token = create_access_token(user["id"], user["email"], user.get("role", "customer"))
    return {"user": user, "access_token": token, "token_type": "bearer"}


@api.post("/auth/login")
async def login(payload: UserLogin, request: Request):
    identifier = payload.email.lower().strip()
    # Allow login via username for admin
    user = await db.users.find_one({"$or": [{"email": identifier}, {"username": identifier}]})
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    # Email must be verified for customer accounts (admin & Google-linked users skip)
    if (
        user.get("role") != "admin"
        and not user.get("google_linked")
        and user.get("email_verified") is False
    ):
        raise HTTPException(status_code=403, detail="Please verify your email to sign in")

    # 2FA gate: if enabled AND no valid trusted-device cookie, require OTP step
    if user.get("two_factor_enabled"):
        device_token = request.cookies.get(f"td_{user['id'][:8]}")
        trusted = False
        if device_token:
            td = await db.trusted_devices.find_one({
                "user_id": user["id"],
                "device_token": device_token,
            })
            if td:
                exp = td.get("expires_at")
                if isinstance(exp, str):
                    try:
                        exp = datetime.fromisoformat(exp)
                    except Exception:
                        exp = None
                if exp is not None:
                    if exp.tzinfo is None:
                        exp = exp.replace(tzinfo=timezone.utc)
                    if exp >= datetime.now(timezone.utc):
                        trusted = True
        if not trusted:
            return await _issue_2fa_challenge(user)

    token = create_access_token(user["id"], user["email"], user.get("role", "customer"))
    safe = {k: v for k, v in user.items() if k not in ("password_hash", "_id")}
    return {"user": safe, "access_token": token, "token_type": "bearer"}


# --- Two-Factor Authentication (email OTP) ---
TWO_FA_OTP_EXPIRY_MINUTES = 5
TWO_FA_MAX_ATTEMPTS = 5
TRUSTED_DEVICE_DAYS = 30


def _mask_email(email: str) -> str:
    try:
        local, domain = email.split("@", 1)
    except ValueError:
        return "***"
    if len(local) <= 2:
        return local[0] + "*@" + domain
    return local[0] + local[1] + "*" * max(1, len(local) - 3) + local[-1] + "@" + domain


def _two_factor_email_html(otp: str, name: str) -> str:
    return f"""
    <div style="font-family:Georgia,serif;background:#efe5d0;padding:32px;color:#1a1918">
      <div style="max-width:520px;margin:0 auto;background:#fff;padding:40px 32px;border:1px solid #e2d8c3">
        <div style="font-family:Menlo,monospace;font-size:11px;letter-spacing:0.3em;text-transform:uppercase;color:#5c564d;margin-bottom:12px">
          &mdash; White Owlz &middot; Sign-in verification
        </div>
        <h1 style="font-size:30px;line-height:1.05;margin:0 0 16px">
          Hi {escape(name or 'owl')},<br>
          <span style="font-style:italic;color:#c63a2e">one more step.</span>
        </h1>
        <p style="font-size:15px;line-height:1.6">
          Use the one-time code below to finish signing in. It expires in
          {TWO_FA_OTP_EXPIRY_MINUTES} minutes. If this wasn't you, change your password now.
        </p>
        <div style="margin:32px 0;text-align:center">
          <div style="display:inline-block;background:#1a1918;color:#efe5d0;font-family:Menlo,monospace;font-size:36px;letter-spacing:0.4em;padding:20px 32px;border-radius:4px">
            {otp}
          </div>
        </div>
        <p style="font-size:12px;color:#5c564d;font-family:Menlo,monospace;letter-spacing:0.1em">
          White Owlz will never ask for this code over chat or phone.
        </p>
      </div>
    </div>
    """


async def _issue_2fa_challenge(user: Dict[str, Any]) -> Dict[str, Any]:
    """Generate + store an OTP, email it, and return a short-lived challenge token."""
    # Invalidate previous unused OTPs for this user
    await db.login_otps.update_many(
        {"user_id": user["id"], "used": False},
        {"$set": {"used": True, "invalidated_at": now_iso()}},
    )
    otp = f"{secrets.randbelow(1_000_000):06d}"
    otp_hash = bcrypt.hashpw(otp.encode(), bcrypt.gensalt(rounds=6)).decode()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=TWO_FA_OTP_EXPIRY_MINUTES)
    await db.login_otps.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "email": user["email"],
        "otp_hash": otp_hash,
        "expires_at": expires_at,
        "attempts": 0,
        "used": False,
        "created_at": datetime.now(timezone.utc),
    })

    async def _send():
        try:
            await send_email(
                to=user["email"],
                subject="White Owlz — Sign-in verification code",
                html=_two_factor_email_html(otp, user.get("name", "")),
            )
        except Exception as e:
            logger.exception("Failed to send 2FA email: %s", e)

    asyncio.create_task(_send())

    challenge_token = pyjwt.encode(
        {
            "sub": user["id"],
            "email": user["email"],
            "purpose": "2fa_challenge",
            "exp": datetime.now(timezone.utc) + timedelta(minutes=TWO_FA_OTP_EXPIRY_MINUTES + 1),
        },
        JWT_SECRET,
        algorithm=JWT_ALGORITHM,
    )
    return {
        "requires_2fa": True,
        "challenge_token": challenge_token,
        "email_masked": _mask_email(user["email"]),
    }


@api.post("/auth/verify-2fa")
async def verify_two_factor(payload: Verify2FARequest, response: Response):
    """Complete the login by verifying the 2FA OTP and issue the real access token."""
    try:
        data = pyjwt.decode(payload.challenge_token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except pyjwt.ExpiredSignatureError:
        raise HTTPException(400, "Challenge expired — sign in again")
    except Exception:
        raise HTTPException(400, "Invalid challenge")
    if data.get("purpose") != "2fa_challenge":
        raise HTTPException(400, "Invalid challenge")

    user_id = data["sub"]
    otp_doc = await db.login_otps.find_one(
        {"user_id": user_id, "used": False},
        sort=[("created_at", -1)],
    )
    if not otp_doc:
        raise HTTPException(400, "No pending verification — sign in again")

    if otp_doc.get("attempts", 0) >= TWO_FA_MAX_ATTEMPTS:
        await db.login_otps.update_one({"id": otp_doc["id"]}, {"$set": {"used": True}})
        raise HTTPException(429, "Too many attempts. Sign in again to get a new code.")

    expires_at = otp_doc["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(400, "Code expired — sign in again")

    if not bcrypt.checkpw(payload.otp.encode(), otp_doc["otp_hash"].encode()):
        await db.login_otps.update_one({"id": otp_doc["id"]}, {"$inc": {"attempts": 1}})
        raise HTTPException(400, "Invalid code")

    # Success — mark OTP used, issue real access token
    await db.login_otps.update_one({"id": otp_doc["id"]}, {"$set": {"used": True}})
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(404, "User not found")

    # Optional: remember this device for 30 days
    if payload.remember_device:
        device_token = secrets.token_urlsafe(32)
        exp = datetime.now(timezone.utc) + timedelta(days=TRUSTED_DEVICE_DAYS)
        await db.trusted_devices.insert_one({
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "device_token": device_token,
            "expires_at": exp,
            "created_at": datetime.now(timezone.utc),
        })
        response.set_cookie(
            key=f"td_{user_id[:8]}",
            value=device_token,
            max_age=TRUSTED_DEVICE_DAYS * 24 * 60 * 60,
            path="/",
            httponly=True,
            secure=True,
            samesite="none",
        )

    access_token = create_access_token(user["id"], user["email"], user.get("role", "customer"))
    return {"user": user, "access_token": access_token, "token_type": "bearer"}


@api.post("/auth/2fa/toggle")
async def toggle_two_factor(payload: Toggle2FARequest, user=Depends(get_current_user)):
    """User (or admin) enables/disables 2FA on their own account. Requires current password."""
    stored = await db.users.find_one({"id": user["id"]})
    if not stored or not verify_password(payload.current_password, stored.get("password_hash", "")):
        raise HTTPException(401, "Current password is incorrect")
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"two_factor_enabled": bool(payload.enabled)}},
    )
    # When 2FA is toggled off, revoke every trusted device for this user
    if not payload.enabled:
        await db.trusted_devices.delete_many({"user_id": user["id"]})
    return {"ok": True, "two_factor_enabled": bool(payload.enabled)}


@api.get("/auth/me")
async def me(user=Depends(get_current_user)):
    user.pop("_id", None)
    return user


# --- Emergent-managed Google Auth ---
# REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
EMERGENT_SESSION_URL = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"


@api.post("/auth/session")
async def emergent_session(request: Request, response: Response):
    """Exchange an Emergent OAuth session_id for a persistent app session.

    Reads the one-time session_id from the X-Session-ID header, calls Emergent's
    OAuth service to resolve the user, merges/creates a user by email in our DB,
    stores a 7-day session_token in the `user_sessions` collection, sets an
    httpOnly cookie AND returns a JWT so the existing frontend flow keeps working.
    """
    session_id = request.headers.get("X-Session-ID") or request.headers.get("x-session-id")
    if not session_id:
        raise HTTPException(400, "Missing X-Session-ID header")
    async with httpx.AsyncClient(timeout=15.0) as client_h:
        try:
            r = await client_h.get(EMERGENT_SESSION_URL, headers={"X-Session-ID": session_id})
        except httpx.HTTPError as e:
            raise HTTPException(502, f"Auth provider unreachable: {e}")
    if r.status_code != 200:
        raise HTTPException(401, "Invalid or expired Google session")
    payload = r.json()
    email = (payload.get("email") or "").lower().strip()
    if not email:
        raise HTTPException(400, "Google account did not return an email")
    name = payload.get("name") or email.split("@")[0]
    picture = payload.get("picture")
    session_token = payload.get("session_token")
    if not session_token:
        raise HTTPException(502, "No session token from provider")

    # Merge account by email (do NOT create duplicate if user exists)
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user = existing
        updates = {}
        if picture and existing.get("picture") != picture:
            updates["picture"] = picture
        if not existing.get("google_linked"):
            updates["google_linked"] = True
        if updates:
            await db.users.update_one({"id": existing["id"]}, {"$set": updates})
            user.update(updates)
    else:
        user = {
            "id": str(uuid.uuid4()),
            "email": email,
            "name": name,
            "role": "customer",
            "picture": picture,
            "google_linked": True,
            "created_at": now_iso(),
        }
        await db.users.insert_one(user)

    # Store session_token (7-day) as per playbook
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.insert_one({
        "user_id": user["id"],
        "session_token": session_token,
        "expires_at": expires_at,
        "created_at": datetime.now(timezone.utc),
    })

    # Set httpOnly cookie
    response.set_cookie(
        key="session_token",
        value=session_token,
        max_age=7 * 24 * 60 * 60,
        path="/",
        httponly=True,
        secure=True,
        samesite="none",
    )

    # Also mint a JWT so the existing localStorage-based frontend flow keeps working
    jwt_token = create_access_token(user["id"], user["email"], user.get("role", "customer"))
    safe = {k: v for k, v in user.items() if k not in ("password_hash", "_id")}
    return {"user": safe, "access_token": jwt_token, "token_type": "bearer"}


@api.post("/auth/logout")
async def logout(request: Request, response: Response):
    session_token = request.cookies.get("session_token")
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    response.delete_cookie("session_token", path="/", samesite="none", secure=True)
    response.delete_cookie("access_token", path="/")
    return {"ok": True}


# --- Forgot Password (OTP via email) ---
OTP_EXPIRY_MINUTES = 10
OTP_MAX_ATTEMPTS = 5
OTP_RATE_LIMIT_PER_HOUR = 5


def _otp_email_html(otp: str, name: str) -> str:
    return f"""
    <div style="font-family:Georgia,serif;background:#efe5d0;padding:32px;color:#1a1918">
      <div style="max-width:520px;margin:0 auto;background:#fff;padding:40px 32px;border:1px solid #e2d8c3">
        <div style="font-family:Menlo,monospace;font-size:11px;letter-spacing:0.3em;text-transform:uppercase;color:#5c564d;margin-bottom:12px">
          &mdash; White Owlz &middot; Password reset
        </div>
        <h1 style="font-size:32px;line-height:1.05;margin:0 0 16px">
          Hello {escape(name or 'owl')},<br>
          <span style="font-style:italic;color:#c63a2e">reset your key.</span>
        </h1>
        <p style="font-size:15px;line-height:1.6;color:#1a1918">
          Use the one-time code below to reset your White Owlz password. It expires in
          {OTP_EXPIRY_MINUTES} minutes. If you didn't request this, ignore this email &mdash;
          your account stays locked and safe.
        </p>
        <div style="margin:32px 0;text-align:center">
          <div style="display:inline-block;background:#1a1918;color:#efe5d0;font-family:Menlo,monospace;font-size:36px;letter-spacing:0.4em;padding:20px 32px;border-radius:4px">
            {otp}
          </div>
        </div>
        <p style="font-size:12px;color:#5c564d;font-family:Menlo,monospace;letter-spacing:0.1em">
          For your safety, never share this code. White Owlz will never ask for it.
        </p>
      </div>
    </div>
    """


async def _hash_otp(otp: str) -> str:
    return bcrypt.hashpw(otp.encode("utf-8"), bcrypt.gensalt(rounds=6)).decode("utf-8")


def _verify_otp_hash(otp: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(otp.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


@api.post("/auth/forgot-password")
async def forgot_password(payload: ForgotPasswordRequest, request: Request):
    """Issue a 6-digit OTP to the account's email if it exists.

    Always returns 200 with a generic message to prevent user enumeration.
    """
    email = payload.email.lower().strip()
    generic = {"ok": True, "message": "If an account with that email exists, a reset code has been sent."}

    # Rate limit: max 5 OTPs per email per hour
    one_hour_ago = datetime.now(timezone.utc) - timedelta(hours=1)
    recent_count = await db.password_reset_otps.count_documents(
        {"email": email, "created_at": {"$gte": one_hour_ago}}
    )
    if recent_count >= OTP_RATE_LIMIT_PER_HOUR:
        return generic  # silently rate-limit — attacker learns nothing

    user = await db.users.find_one({"email": email}, {"_id": 0, "password_hash": 0})
    if not user:
        return generic

    # Invalidate any previous unused OTPs for this email
    await db.password_reset_otps.update_many(
        {"email": email, "used": False},
        {"$set": {"used": True, "invalidated_at": now_iso()}},
    )

    # Generate 6-digit OTP
    otp = f"{secrets.randbelow(1_000_000):06d}"
    otp_hash = await _hash_otp(otp)
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=OTP_EXPIRY_MINUTES)

    await db.password_reset_otps.insert_one({
        "id": str(uuid.uuid4()),
        "email": email,
        "user_id": user["id"],
        "otp_hash": otp_hash,
        "expires_at": expires_at,
        "attempts": 0,
        "used": False,
        "created_at": datetime.now(timezone.utc),
    })

    # Send OTP email async so response stays fast
    async def _send():
        try:
            await send_email(
                to=email,
                subject="White Owlz — Your password reset code",
                html=_otp_email_html(otp, user.get("name", "")),
            )
        except Exception as e:
            logger.exception("Failed to send OTP email: %s", e)

    asyncio.create_task(_send())
    return generic


@api.post("/auth/verify-otp")
async def verify_otp(payload: VerifyOtpRequest):
    """Verify the OTP and return a short-lived reset_token JWT."""
    email = payload.email.lower().strip()
    otp = payload.otp.strip()
    otp_doc = await db.password_reset_otps.find_one(
        {"email": email, "used": False},
        sort=[("created_at", -1)],
    )
    if not otp_doc:
        raise HTTPException(400, "Invalid or expired code")

    if otp_doc.get("attempts", 0) >= OTP_MAX_ATTEMPTS:
        await db.password_reset_otps.update_one(
            {"id": otp_doc["id"]}, {"$set": {"used": True}}
        )
        raise HTTPException(429, "Too many attempts. Request a new code.")

    expires_at = otp_doc["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(400, "Invalid or expired code")

    if not _verify_otp_hash(otp, otp_doc["otp_hash"]):
        await db.password_reset_otps.update_one(
            {"id": otp_doc["id"]}, {"$inc": {"attempts": 1}}
        )
        raise HTTPException(400, "Invalid or expired code")

    # Success — mark OTP used
    await db.password_reset_otps.update_one(
        {"id": otp_doc["id"]}, {"$set": {"used": True, "verified_at": now_iso()}}
    )

    # Issue a short-lived reset token (15 min) — only usable for password reset
    reset_payload = {
        "sub": otp_doc["user_id"],
        "email": email,
        "purpose": "password_reset",
        "exp": datetime.now(timezone.utc) + timedelta(minutes=15),
    }
    reset_token = pyjwt.encode(reset_payload, JWT_SECRET, algorithm=JWT_ALGORITHM)
    return {"reset_token": reset_token}


@api.post("/auth/reset-password")
async def reset_password(payload: ResetPasswordRequest):
    """Consume the reset_token and set a new password."""
    try:
        data = pyjwt.decode(payload.reset_token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except pyjwt.ExpiredSignatureError:
        raise HTTPException(400, "Reset session expired. Please start over.")
    except Exception:
        raise HTTPException(400, "Invalid reset token")

    if data.get("purpose") != "password_reset":
        raise HTTPException(400, "Invalid reset token")

    user_id = data.get("sub")
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(404, "User not found")

    new_hash = hash_password(payload.new_password)
    await db.users.update_one(
        {"id": user_id},
        {"$set": {"password_hash": new_hash, "password_updated_at": now_iso()}},
    )

    # Security: invalidate all existing sessions (Google + JWT) for this user
    await db.user_sessions.delete_many({"user_id": user_id})

    return {"ok": True, "message": "Password updated. Please sign in."}


@api.post("/auth/change-password")
async def change_password(payload: ChangePasswordRequest, user=Depends(get_current_user)):
    """Any authenticated user (including admin) rotates their own password."""
    stored = await db.users.find_one({"id": user["id"]})
    if not stored or not verify_password(payload.current_password, stored.get("password_hash", "")):
        raise HTTPException(401, "Current password is incorrect")
    if payload.current_password == payload.new_password:
        raise HTTPException(400, "New password must differ from current password")
    new_hash = hash_password(payload.new_password)
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"password_hash": new_hash, "password_updated_at": now_iso()}},
    )
    # Invalidate all other sessions for this user
    await db.user_sessions.delete_many({"user_id": user["id"]})
    return {"ok": True, "message": "Password updated"}


@api.post("/auth/change-email")
async def change_email(payload: ChangeEmailRequest, user=Depends(get_current_user)):
    """Any authenticated user (including admin) rotates their own email."""
    stored = await db.users.find_one({"id": user["id"]})
    if not stored or not verify_password(payload.current_password, stored.get("password_hash", "")):
        raise HTTPException(401, "Current password is incorrect")
    new_email = payload.new_email.lower().strip()
    if new_email == stored.get("email"):
        raise HTTPException(400, "New email must differ from current email")
    existing = await db.users.find_one({"email": new_email, "id": {"$ne": user["id"]}})
    if existing:
        raise HTTPException(409, "That email is already in use")
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"email": new_email, "email_updated_at": now_iso()}},
    )
    return {"ok": True, "email": new_email}


# --- Product Endpoints ---
@api.get("/products")
async def list_products(
    gender: Optional[str] = None,
    category: Optional[str] = None,
    subcategory: Optional[str] = None,
    featured: Optional[bool] = None,
    search: Optional[str] = None,
    limit: int = 100,
):
    q: Dict[str, Any] = {"active": True}
    if gender:
        q["$or"] = [{"gender": gender}, {"gender": "unisex"}]
    if category:
        q["category"] = category
    if subcategory:
        q["subcategory"] = subcategory
    if featured is not None:
        q["featured"] = featured
    if search:
        q["name"] = {"$regex": re.escape(search), "$options": "i"}
    limit = max(1, min(limit, 500))
    docs = await db.products.find(q, {"_id": 0}).limit(limit).to_list(length=limit)
    return docs


@api.get("/products/{product_id}")
async def get_product(product_id: str):
    doc = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Product not found")
    return doc


@api.post("/products", dependencies=[Depends(get_admin_user)])
async def create_product(payload: ProductCreate):
    doc = payload.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = now_iso()
    doc["updated_at"] = now_iso()
    await db.products.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.patch("/products/{product_id}", dependencies=[Depends(get_admin_user)])
async def update_product(product_id: str, payload: ProductUpdate):
    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    updates["updated_at"] = now_iso()
    result = await db.products.update_one({"id": product_id}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(404, "Product not found")
    doc = await db.products.find_one({"id": product_id}, {"_id": 0})
    return doc


@api.delete("/products/{product_id}", dependencies=[Depends(get_admin_user)])
async def delete_product(product_id: str):
    result = await db.products.delete_one({"id": product_id})
    if result.deleted_count == 0:
        raise HTTPException(404, "Product not found")
    return {"ok": True}


# --- Image Upload ---
@api.post("/upload", dependencies=[Depends(get_admin_user)])
async def upload_image(file: UploadFile = File(...)):
    ext = (file.filename.rsplit(".", 1)[-1] if "." in file.filename else "jpg").lower()
    if ext not in {"jpg", "jpeg", "png", "webp", "gif"}:
        raise HTTPException(400, "Unsupported file type")
    contents = await file.read()
    if len(contents) > 8 * 1024 * 1024:
        raise HTTPException(400, "File too large (max 8 MB)")
    b64 = base64.b64encode(contents).decode()
    mime = f"image/{ 'jpeg' if ext == 'jpg' else ext }"
    data_url = f"data:{mime};base64,{b64}"
    return {"url": data_url}


# --- Review Media Upload (customers can attach photos + short videos) ---
REVIEW_IMAGE_EXTS = {"jpg", "jpeg", "png", "webp", "gif"}
REVIEW_VIDEO_EXTS = {"mp4", "webm", "mov", "quicktime"}
REVIEW_MEDIA_MAX_BYTES = 8 * 1024 * 1024  # 8 MB per file


@api.post("/reviews/upload")
async def upload_review_media(
    file: UploadFile = File(...),
    user=Depends(get_current_user),
):
    """Any authenticated customer can attach a photo or short video to their review."""
    ext = (file.filename.rsplit(".", 1)[-1] if "." in file.filename else "").lower()
    if ext in REVIEW_IMAGE_EXTS:
        media_type = "image"
        mime = f"image/{ 'jpeg' if ext == 'jpg' else ext }"
    elif ext in REVIEW_VIDEO_EXTS:
        media_type = "video"
        mime = f"video/{ 'quicktime' if ext == 'mov' else ext }"
    else:
        raise HTTPException(400, "Unsupported file type. Use JPG/PNG/WEBP/GIF or MP4/WEBM/MOV.")
    contents = await file.read()
    if len(contents) > REVIEW_MEDIA_MAX_BYTES:
        raise HTTPException(400, "File too large (max 8 MB)")
    b64 = base64.b64encode(contents).decode()
    data_url = f"data:{mime};base64,{b64}"
    return {"url": data_url, "type": media_type}


# --- Wishlist ---
@api.get("/wishlist")
async def get_wishlist(user=Depends(get_current_user)):
    doc = await db.wishlists.find_one({"user_id": user["id"]}, {"_id": 0})
    ids = doc.get("product_ids", []) if doc else []
    if not ids:
        return []
    products = await db.products.find({"id": {"$in": ids}}, {"_id": 0}).to_list(length=200)
    return products


@api.post("/wishlist")
async def add_wishlist(payload: WishlistAdd, user=Depends(get_current_user)):
    await db.wishlists.update_one(
        {"user_id": user["id"]},
        {"$addToSet": {"product_ids": payload.product_id}},
        upsert=True,
    )
    return {"ok": True}


@api.delete("/wishlist/{product_id}")
async def remove_wishlist(product_id: str, user=Depends(get_current_user)):
    await db.wishlists.update_one(
        {"user_id": user["id"]},
        {"$pull": {"product_ids": product_id}},
    )
    return {"ok": True}


# --- Reviews ---
@api.get("/products/{product_id}/reviews")
async def list_reviews(product_id: str, limit: int = 4):
    """Return the top reviews (default: 4) sorted by rating desc then recency."""
    docs = await db.reviews.find({"product_id": product_id}, {"_id": 0}).sort(
        [("rating", -1), ("created_at", -1)]
    ).to_list(length=max(1, min(limit, 100)))
    return await mark_verified_reviews(docs)


@api.post("/reviews")
async def create_review(payload: ReviewCreate, user=Depends(get_current_user)):
    if len(payload.media) > 6:
        raise HTTPException(400, "You can attach up to 6 photos/videos per review")

    # Delivery gate — only customers with a DELIVERED order for this product may review
    delivered = await db.orders.find_one({
        "user_id": user["id"],
        "status": {"$in": ["delivered", "completed"]},
        "items.product_id": payload.product_id,
    })
    if not delivered and user.get("role") != "admin":
        raise HTTPException(
            403,
            "You can only rate a product after your order has been delivered.",
        )

    # One review per (user, product) — later submissions overwrite
    existing = await db.reviews.find_one({
        "user_id": user["id"], "product_id": payload.product_id,
    })
    doc = payload.model_dump()
    doc["user_id"] = user["id"]
    doc["user_name"] = user.get("name", "Customer")
    doc["created_at"] = now_iso()
    if existing:
        doc["id"] = existing["id"]
        await db.reviews.update_one({"id": existing["id"]}, {"$set": doc})
    else:
        doc["id"] = str(uuid.uuid4())
        await db.reviews.insert_one(doc)
    doc.pop("_id", None)
    marked = await mark_verified_reviews([doc])
    return marked[0]


@api.delete("/reviews/{review_id}", dependencies=[Depends(get_admin_user)])
async def delete_review(review_id: str):
    """Admin-only moderation: hide/remove a review from the storefront."""
    res = await db.reviews.delete_one({"id": review_id})
    if res.deleted_count == 0:
        raise HTTPException(404, "Review not found")
    return {"ok": True, "id": review_id}


@api.get("/reviews/recent")
async def recent_reviews(limit: int = 12):
    docs = await db.reviews.find({}, {"_id": 0}).sort("created_at", -1).to_list(length=limit)
    docs = await mark_verified_reviews(docs)
    # Attach product title/image if available
    product_ids = list({d.get("product_id") for d in docs if d.get("product_id")})
    products = {}
    if product_ids:
        async for p in db.products.find({"id": {"$in": product_ids}}, {"_id": 0, "id": 1, "title": 1, "images": 1}):
            products[p["id"]] = p
    for d in docs:
        p = products.get(d.get("product_id"))
        if p:
            d["product_title"] = p.get("title")
            imgs = p.get("images") or []
            d["product_image"] = imgs[0] if imgs else None
    return docs


# --- Coupons ---
async def _validate_coupon(code: str, subtotal: float):
    c = await db.coupons.find_one({"code": code.upper().strip()}, {"_id": 0})
    if not c or not c.get("active"):
        raise HTTPException(400, "Invalid promo code")
    if c.get("max_uses") is not None and c.get("used_count", 0) >= c["max_uses"]:
        raise HTTPException(400, "This promo code has reached its usage limit")
    if subtotal < c.get("min_order", 0):
        raise HTTPException(400, f"This code needs a minimum order of ₹{c['min_order']:.0f}")
    if c["type"] == "percent":
        discount = round(subtotal * c["value"] / 100, 2)
    else:
        discount = float(c["value"])
    discount = round(min(discount, subtotal), 2)
    return c, discount


@api.post("/coupons", dependencies=[Depends(get_admin_user)])
async def create_coupon(payload: CouponCreate):
    code = payload.code.upper().strip()
    if not code:
        raise HTTPException(400, "Code is required")
    if payload.type not in ("percent", "fixed"):
        raise HTTPException(400, "Type must be percent or fixed")
    if payload.type == "percent" and not (0 < payload.value <= 100):
        raise HTTPException(400, "Percent value must be between 1 and 100")
    if payload.value <= 0:
        raise HTTPException(400, "Value must be positive")
    if await db.coupons.find_one({"code": code}):
        raise HTTPException(400, "A coupon with this code already exists")
    doc = payload.model_dump()
    doc.update({"code": code, "id": str(uuid.uuid4()), "used_count": 0, "created_at": now_iso()})
    await db.coupons.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.get("/coupons", dependencies=[Depends(get_admin_user)])
async def list_coupons():
    return await db.coupons.find({}, {"_id": 0}).sort("created_at", -1).to_list(length=200)


@api.patch("/coupons/{coupon_id}", dependencies=[Depends(get_admin_user)])
async def update_coupon(coupon_id: str, payload: CouponUpdate):
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(400, "Nothing to update")
    result = await db.coupons.update_one({"id": coupon_id}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(404, "Coupon not found")
    return await db.coupons.find_one({"id": coupon_id}, {"_id": 0})


@api.delete("/coupons/{coupon_id}", dependencies=[Depends(get_admin_user)])
async def delete_coupon(coupon_id: str):
    result = await db.coupons.delete_one({"id": coupon_id})
    if result.deleted_count == 0:
        raise HTTPException(404, "Coupon not found")
    return {"ok": True}


@api.post("/coupons/validate")
async def validate_coupon(payload: CouponValidate):
    c, discount = await _validate_coupon(payload.code, payload.subtotal)
    return {"valid": True, "code": c["code"], "type": c["type"], "value": c["value"], "discount": discount}


# --- Orders ---
async def _calculate_order(items: List[CartItem]):
    subtotal = 0.0
    line_items = []
    for it in items:
        p = await db.products.find_one({"id": it.product_id}, {"_id": 0})
        if not p:
            raise HTTPException(400, f"Product not found: {it.product_id}")
        price = float(p["price"])
        subtotal += price * it.quantity
        line_items.append({
            "product_id": p["id"],
            "name": p["name"],
            "image": p.get("images", [""])[0] if p.get("images") else "",
            "price": price,
            "quantity": it.quantity,
            "size": it.size,
            "color": it.color,
        })
    shipping = 0.0 if subtotal >= 999 else 79.0
    tax = round(subtotal * 0.05, 2)
    total = round(subtotal + shipping + tax, 2)
    return line_items, subtotal, shipping, tax, total


@api.post("/orders")
async def create_order(payload: OrderCreate, request: Request):
    user = await get_current_user_optional(request)
    line_items, subtotal, shipping, tax, total = await _calculate_order(payload.items)
    coupon, discount = None, 0.0
    if payload.coupon_code:
        coupon, discount = await _validate_coupon(payload.coupon_code, subtotal)
        discounted_sub = round(subtotal - discount, 2)
        shipping = 0.0 if discounted_sub >= 999 else 79.0
        tax = round(discounted_sub * 0.05, 2)
        total = round(discounted_sub + shipping + tax, 2)
    order_id = str(uuid.uuid4())
    # Allocate a sequential, human-friendly order number (WO-000001, WO-000002, ...)
    counter = await db.counters.find_one_and_update(
        {"_id": "order_number"},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    order_number = int(counter.get("seq", 1))
    order = {
        "id": order_id,
        "order_number": order_number,
        "user_id": user["id"] if user else None,
        "guest_email": payload.shipping_email if not user else None,
        "items": line_items,
        "subtotal": subtotal,
        "coupon_code": coupon["code"] if coupon else None,
        "discount": discount,
        "shipping": shipping,
        "tax": tax,
        "total": total,
        "currency": "INR",
        "shipping_info": {
            "name": payload.shipping_name,
            "email": payload.shipping_email,
            "phone": payload.shipping_phone,
            "address": payload.shipping_address,
            "city": payload.shipping_city,
            "state": payload.shipping_state,
            "zip": payload.shipping_zip,
            "country": payload.shipping_country,
        },
        "payment_method": payload.payment_method,
        "payment_status": "pending",
        "status": "placed" if payload.payment_method == "cod" else "awaiting_payment",
        "notes": payload.notes,
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.orders.insert_one(order)
    if coupon:
        await db.coupons.update_one({"code": coupon["code"]}, {"$inc": {"used_count": 1}})

    if payload.payment_method == "stripe":
        try:
            host = str(request.base_url).rstrip("/")
            origin = request.headers.get("origin") or host.replace("/api", "")
            success_url = f"{origin}/order/success?session_id={{CHECKOUT_SESSION_ID}}&order_id={order_id}"
            cancel_url = f"{origin}/checkout?cancelled=1"
            stripe.api_key = os.environ["STRIPE_API_KEY"]
            session = await asyncio.to_thread(
                stripe.checkout.Session.create,
                mode="payment",
                payment_method_types=["card"],
                line_items=[{
                    "price_data": {
                        "currency": "inr",
                        "unit_amount": int(round(total * 100)),
                        "product_data": {"name": "White Owlz order"},
                    },
                    "quantity": 1,
                }],
                success_url=success_url,
                cancel_url=cancel_url,
                metadata={"order_id": order_id},
                payment_intent_data={"metadata": {"order_id": order_id}},
            )
            await db.orders.update_one(
                {"id": order_id},
                {"$set": {"stripe_session_id": session.id, "updated_at": now_iso()}},
            )
            await db.payment_transactions.insert_one({
                "session_id": session.id,
                "order_id": order_id,
                "amount": total,
                "currency": "inr",
                "status": "initiated",
                "payment_status": "pending",
                "created_at": now_iso(),
                "updated_at": now_iso(),
            })
            return {"order_id": order_id, "checkout_url": session.url, "session_id": session.id}
        except Exception as e:
            logger.exception("Stripe checkout failed: %s", e)
            await db.orders.update_one(
                {"id": order_id}, {"$set": {"status": "payment_failed", "updated_at": now_iso()}}
            )
            if coupon:
                await db.coupons.update_one(
                    {"code": coupon["code"], "used_count": {"$gt": 0}},
                    {"$inc": {"used_count": -1}},
                )
            raise HTTPException(500, "Payment initialization failed")

    asyncio.create_task(_send_order_confirmation(order_id))
    return {"order_id": order_id, "status": "placed"}


# --- Order timeline helper (visual 5-day delivery tracker) ---
ORDER_STAGES = [
    ("placed",           "Order placed",     0),
    ("confirmed",        "Confirmed",        1),
    ("shipped",          "Shipped",          2),
    ("out_for_delivery", "Out for delivery", 4),
    ("delivered",        "Delivered",        5),
]
_STATUS_TO_STAGE_INDEX = {
    "awaiting_payment": 0,
    "payment_failed":   0,
    "placed":           0,
    "confirmed":        1,
    "paid":             1,
    "processing":       1,
    "shipped":          2,
    "out_for_delivery": 3,
    "delivered":        4,
    "completed":        4,
    "cancelled":        -1,
}


def compute_order_timeline(order: Dict[str, Any]) -> Dict[str, Any]:
    """Return {stages: [...], eta: '5-day' iso date, current_index}.

    - Each stage has key, label, state ('done' | 'current' | 'upcoming'), and an ETA date.
    - `current_index` is the highest stage reached from `order.status`.
    - ETA is placed-date + N days per ORDER_STAGES table so shoppers see the promised
      "delivered within 5 days" arc even before the admin ticks each step.
    """
    order_status = (order.get("status") or "placed").lower()
    current_index = _STATUS_TO_STAGE_INDEX.get(order_status, 0)
    cancelled = current_index == -1
    if cancelled:
        current_index = 0

    placed_at_raw = order.get("created_at")
    try:
        placed_at = datetime.fromisoformat(placed_at_raw.replace("Z", "+00:00")) if isinstance(placed_at_raw, str) else placed_at_raw
    except Exception:
        placed_at = datetime.now(timezone.utc)
    if placed_at is None or not isinstance(placed_at, datetime):
        placed_at = datetime.now(timezone.utc)
    if placed_at.tzinfo is None:
        placed_at = placed_at.replace(tzinfo=timezone.utc)

    stages = []
    for idx, (key, label, day_offset) in enumerate(ORDER_STAGES):
        eta = placed_at + timedelta(days=day_offset)
        if cancelled:
            state = "upcoming" if idx > 0 else "done"
        elif idx < current_index:
            state = "done"
        elif idx == current_index:
            state = "current"
        else:
            state = "upcoming"
        stages.append({
            "key": key,
            "label": label,
            "state": state,
            "eta": eta.date().isoformat(),
        })
    return {
        "stages": stages,
        "current_index": current_index,
        "cancelled": cancelled,
        "delivery_eta": (placed_at + timedelta(days=5)).date().isoformat(),
    }


def _attach_timeline(order: Dict[str, Any]) -> Dict[str, Any]:
    order["timeline"] = compute_order_timeline(order)
    return order


# --- Verified purchase helper (green tag on real buyers' reviews) ---
_VERIFIED_ORDER_STATUSES = {"placed", "confirmed", "paid", "processing", "shipped",
                            "out_for_delivery", "delivered", "completed"}


async def mark_verified_reviews(reviews: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Set review['verified']=True when the reviewer has a real order containing the product.

    Batched: one aggregated Mongo query per (user_id, product_id) set in the list.
    """
    if not reviews:
        return reviews
    keys = {(r.get("user_id"), r.get("product_id")) for r in reviews if r.get("user_id") and r.get("product_id")}
    if not keys:
        for r in reviews:
            r["verified"] = False
        return reviews

    user_ids = list({u for u, _ in keys})
    product_ids = list({p for _, p in keys})

    verified_pairs: set = set()
    async for order in db.orders.find(
        {
            "user_id": {"$in": user_ids},
            "items.product_id": {"$in": product_ids},
            "status": {"$in": list(_VERIFIED_ORDER_STATUSES)},
        },
        {"_id": 0, "user_id": 1, "items.product_id": 1},
    ):
        uid = order.get("user_id")
        for it in order.get("items", []):
            pid = it.get("product_id")
            if uid and pid:
                verified_pairs.add((uid, pid))

    for r in reviews:
        r["verified"] = (r.get("user_id"), r.get("product_id")) in verified_pairs
    return reviews


@api.get("/orders")
async def list_orders(user=Depends(get_current_user)):
    if user.get("role") == "admin":
        docs = await db.orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(length=500)
    else:
        docs = await db.orders.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(length=200)
    return [_attach_timeline(d) for d in docs]


@api.get("/admin/orders/export.xlsx", dependencies=[Depends(get_admin_user)])
async def export_orders_xlsx():
    """Categorised XLSX with two sheets: Orders (one row per order) and Order Items
    (one row per line item). Downloadable anytime by the admin."""
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment
    from fastapi.responses import StreamingResponse

    docs = await db.orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(length=10000)

    wb = Workbook()
    header_font = Font(bold=True, color="EFE5D0")
    header_fill = PatternFill("solid", fgColor="1A1918")
    header_align = Alignment(horizontal="left", vertical="center")

    def write_header(ws, cols):
        for i, c in enumerate(cols, start=1):
            cell = ws.cell(row=1, column=i, value=c)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = header_align
        ws.freeze_panes = "A2"

    # Sheet 1: Orders summary
    ws1 = wb.active
    ws1.title = "Orders"
    order_cols = [
        "Order #", "Order ID", "Placed at (UTC)", "Customer name", "Email", "Phone",
        "Address", "City", "State", "Country", "ZIP",
        "Items", "Subtotal ₹", "Discount ₹", "Total ₹",
        "Payment method", "Payment status", "Order status",
        "Coupon", "Notes",
    ]
    write_header(ws1, order_cols)
    for i, o in enumerate(docs, start=2):
        ship = o.get("shipping_info") or {}
        ws1.cell(row=i, column=1, value=o.get("order_number"))
        ws1.cell(row=i, column=2, value=o.get("id"))
        ws1.cell(row=i, column=3, value=o.get("created_at"))
        ws1.cell(row=i, column=4, value=ship.get("name"))
        ws1.cell(row=i, column=5, value=ship.get("email") or o.get("guest_email"))
        ws1.cell(row=i, column=6, value=ship.get("phone"))
        ws1.cell(row=i, column=7, value=ship.get("address"))
        ws1.cell(row=i, column=8, value=ship.get("city"))
        ws1.cell(row=i, column=9, value=ship.get("state"))
        ws1.cell(row=i, column=10, value=ship.get("country"))
        ws1.cell(row=i, column=11, value=ship.get("zip"))
        ws1.cell(row=i, column=12, value=len(o.get("items") or []))
        ws1.cell(row=i, column=13, value=float(o.get("subtotal") or 0))
        ws1.cell(row=i, column=14, value=float(o.get("discount") or 0))
        ws1.cell(row=i, column=15, value=float(o.get("total") or 0))
        ws1.cell(row=i, column=16, value=o.get("payment_method"))
        ws1.cell(row=i, column=17, value=o.get("payment_status"))
        ws1.cell(row=i, column=18, value=o.get("status"))
        ws1.cell(row=i, column=19, value=o.get("coupon_code"))
        ws1.cell(row=i, column=20, value=o.get("notes"))
    for col_letter, w in zip("ABCDEFGHIJKLMNOPQRST",
                             [10, 38, 22, 22, 26, 16, 44, 16, 14, 14, 10, 8, 12, 12, 12, 14, 14, 14, 14, 30]):
        ws1.column_dimensions[col_letter].width = w

    # Sheet 2: Line items
    ws2 = wb.create_sheet("Order Items")
    item_cols = [
        "Order #", "Order ID", "Placed at (UTC)", "Product ID", "Title",
        "Size", "Color", "Quantity", "Unit ₹", "Line total ₹",
    ]
    write_header(ws2, item_cols)
    row = 2
    for o in docs:
        for it in (o.get("items") or []):
            qty = float(it.get("quantity") or 1)
            unit = float(it.get("price") or 0)
            ws2.cell(row=row, column=1, value=o.get("order_number"))
            ws2.cell(row=row, column=2, value=o.get("id"))
            ws2.cell(row=row, column=3, value=o.get("created_at"))
            ws2.cell(row=row, column=4, value=it.get("product_id"))
            ws2.cell(row=row, column=5, value=it.get("title") or it.get("name"))
            ws2.cell(row=row, column=6, value=it.get("size"))
            ws2.cell(row=row, column=7, value=it.get("color"))
            ws2.cell(row=row, column=8, value=qty)
            ws2.cell(row=row, column=9, value=unit)
            ws2.cell(row=row, column=10, value=unit * qty)
            row += 1
    for col_letter, w in zip("ABCDEFGHIJ", [10, 38, 22, 38, 34, 10, 12, 10, 12, 14]):
        ws2.column_dimensions[col_letter].width = w

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    filename = f"whiteowlz-orders-{datetime.now(timezone.utc).strftime('%Y%m%d-%H%M')}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@api.get("/orders/{order_id}")
async def get_order(order_id: str, request: Request):
    doc = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Order not found")
    user = await get_current_user_optional(request)
    is_owner = bool(user and doc.get("user_id") == user.get("id"))
    is_admin = bool(user and user.get("role") == "admin")
    if not is_owner and not is_admin:
        # The order ID is an opaque confirmation capability. Never disclose
        # customer PII to anonymous callers; keep only the summary needed by
        # the order-success page.
        shipping = doc.get("shipping_info") or {}
        doc["shipping_info"] = {
            "city": shipping.get("city"),
            "country": shipping.get("country"),
        }
        for key in ("guest_email", "user_id", "notes"):
            doc.pop(key, None)
    return _attach_timeline(doc)


@api.patch("/orders/{order_id}", dependencies=[Depends(get_admin_user)])
async def update_order_status(order_id: str, payload: Dict[str, Any]):
    allowed_statuses = {
        "placed", "confirmed", "paid", "processing", "shipped",
        "out_for_delivery", "delivered", "completed", "cancelled",
        "awaiting_payment", "payment_failed",
    }
    allowed_payment_statuses = {"pending", "paid", "failed", "refunded"}
    updates: Dict[str, Any] = {"updated_at": now_iso()}
    if "status" in payload:
        if payload["status"] not in allowed_statuses:
            raise HTTPException(400, "Invalid order status")
        updates["status"] = payload["status"]
    if "payment_status" in payload:
        if payload["payment_status"] not in allowed_payment_statuses:
            raise HTTPException(400, "Invalid payment status")
        updates["payment_status"] = payload["payment_status"]
    result = await db.orders.update_one({"id": order_id}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(404, "Order not found")
    doc = await db.orders.find_one({"id": order_id}, {"_id": 0})
    return doc


# --- Payments (Stripe) ---
@api.get("/payments/status/{session_id}")
async def payment_status(session_id: str, request: Request):
    record = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    if not record:
        raise HTTPException(404, "Transaction not found")
    if record.get("payment_status") != "paid":
        try:
            stripe.api_key = os.environ["STRIPE_API_KEY"]
            status_obj = await asyncio.to_thread(
                stripe.checkout.Session.retrieve,
                session_id,
            )
            if status_obj.payment_status == "paid" or status_obj.status == "complete":
                await db.payment_transactions.update_one(
                    {"session_id": session_id, "payment_status": {"$ne": "paid"}},
                    {"$set": {"status": "completed", "payment_status": "paid", "updated_at": now_iso()}},
                )
                order_id = record.get("order_id")
                if order_id:
                    await db.orders.update_one(
                        {"id": order_id, "payment_status": {"$ne": "paid"}},
                        {"$set": {"payment_status": "paid", "status": "placed", "updated_at": now_iso()}},
                    )
                    asyncio.create_task(_send_order_confirmation(order_id))
                record = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
        except Exception as e:
            logger.warning("Stripe status poll error: %s", e)
    return {
        "session_id": record["session_id"],
        "status": record.get("status"),
        "payment_status": record.get("payment_status"),
        "order_id": record.get("order_id"),
    }


@api.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    try:
        body = await request.body()
        sig = request.headers.get("Stripe-Signature", "")
        stripe.api_key = os.environ["STRIPE_API_KEY"]
        event = stripe.Webhook.construct_event(
            body,
            sig,
            os.environ["STRIPE_WEBHOOK_SECRET"],
        )
        session = event["data"]["object"]
        if (
            event["type"] == "checkout.session.completed"
            and session.get("payment_status") == "paid"
        ):
            await db.payment_transactions.update_one(
                {"session_id": session["id"], "payment_status": {"$ne": "paid"}},
                {"$set": {"status": "completed", "payment_status": "paid", "updated_at": now_iso()}},
            )
            record = await db.payment_transactions.find_one({"session_id": session["id"]}, {"_id": 0})
            if record and record.get("order_id"):
                await db.orders.update_one(
                    {"id": record["order_id"], "payment_status": {"$ne": "paid"}},
                    {"$set": {"payment_status": "paid", "status": "placed", "updated_at": now_iso()}},
                )
                asyncio.create_task(_send_order_confirmation(record["order_id"]))
        return {"ok": True}
    except Exception as e:
        logger.exception("Webhook error: %s", e)
        return JSONResponse({"detail": "Invalid webhook request"}, status_code=400)


# --- Admin Stats ---
@api.get("/admin/stats", dependencies=[Depends(get_admin_user)])
async def admin_stats():
    products_count = await db.products.count_documents({})
    orders_count = await db.orders.count_documents({})
    users_count = await db.users.count_documents({"role": "customer"})
    recent_orders = await db.orders.find({}, {"_id": 0}).sort("created_at", -1).limit(10).to_list(length=10)
    paid_orders = await db.orders.find({"payment_status": "paid"}, {"_id": 0, "total": 1}).to_list(length=1000)
    revenue = round(sum(o.get("total", 0) for o in paid_orders), 2)
    return {
        "products": products_count,
        "orders": orders_count,
        "customers": users_count,
        "revenue": revenue,
        "recent_orders": recent_orders,
    }


@api.get("/")
async def root():
    return {"message": "White Owlz API", "version": "1.0"}


# --- Startup ---
async def seed_admin_and_products():
    # Ensure indexes
    await db.users.create_index("email", unique=True)
    await db.products.create_index("id", unique=True)
    await db.orders.create_index("id", unique=True)

    admin_email = os.environ["ADMIN_EMAIL"].lower().strip()
    admin_username = os.environ["ADMIN_USERNAME"].strip()
    admin_password = os.environ["ADMIN_PASSWORD"]

    # Idempotent by ROLE — one admin row only. On boot we RECONCILE that row
    # against the .env values so operators can rotate the admin's email /
    # username / password by editing .env and restarting the backend.
    any_admin = await db.users.find_one({"role": "admin"})
    if not any_admin:
        # No admin at all — bootstrap one from the .env seed values with 2FA on
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "email": admin_email,
            "username": admin_username,
            "name": "Admin",
            "password_hash": hash_password(admin_password),
            "role": "admin",
            "two_factor_enabled": True,
            "created_at": now_iso(),
        })
        logger.info("Admin user bootstrapped: %s", admin_email)
    else:
        updates: Dict[str, Any] = {}
        if (any_admin.get("email") or "").lower() != admin_email:
            updates["email"] = admin_email
        if (any_admin.get("username") or "") != admin_username:
            updates["username"] = admin_username
        # Password is compared by verifying the current plaintext against the
        # stored hash. If it no longer matches (i.e. .env was rotated), rehash.
        if not verify_password(admin_password, any_admin.get("password_hash") or ""):
            updates["password_hash"] = hash_password(admin_password)
        if updates:
            await db.users.update_one({"_id": any_admin["_id"]}, {"$set": updates})
            # Any password/email rotation invalidates all existing sessions so a
            # stale JWT or trusted-device cookie can't survive the rotation.
            if "password_hash" in updates or "email" in updates:
                await db.user_sessions.delete_many({"user_id": any_admin.get("id")})
            logger.info("Admin reconciled from .env (%s)", ", ".join(updates.keys()))

    # Seed products only if collection is empty
    count = await db.products.count_documents({})
    if count > 0:
        return

    seed = [
        {
            "name": "Aurora Oversized Tee",
            "description": "Heavyweight 260 GSM oversized tee. Cropped hem. Boxy silhouette. Made for those who wear their attitude.",
            "price": 1299.0,
            "compare_at_price": 1799.0,
            "gender": "men",
            "category": "tshirts",
            "subcategory": "oversized",
            "images": [
                "https://images.unsplash.com/photo-1622519407650-3df9883f76a5?ixlib=rb-4.1.0&q=85&fm=jpg&crop=entropy&cs=srgb&w=1200",
                "https://images.unsplash.com/photo-1561653476-e4d0d852f86b?ixlib=rb-4.1.0&q=85&fm=jpg&crop=entropy&cs=srgb&w=1200",
            ],
            "variants": [
                {"size": "S", "stock": 10}, {"size": "M", "stock": 15},
                {"size": "L", "stock": 20}, {"size": "XL", "stock": 10},
            ],
            "tags": ["new", "streetwear"],
            "featured": True,
        },
        {
            "name": "Ember Gym Fit Tee",
            "description": "Sweat-resistant. Muscle-hugging. Cut for the discipline of the iron temple.",
            "price": 999.0,
            "compare_at_price": 1399.0,
            "gender": "men",
            "category": "tshirts",
            "subcategory": "gym-fit",
            "images": [
                "https://images.unsplash.com/photo-1635650804060-bb009bcb2ea5?ixlib=rb-4.1.0&q=85&fm=jpg&crop=entropy&cs=srgb&w=1200",
            ],
            "variants": [{"size": "S", "stock": 8}, {"size": "M", "stock": 12}, {"size": "L", "stock": 8}],
            "tags": ["bestseller"],
            "featured": True,
        },
        {
            "name": "Cormorant Regular Fit Tee",
            "description": "The classic. 100% combed cotton. A daily uniform in cream and dusk.",
            "price": 799.0,
            "gender": "men",
            "category": "tshirts",
            "subcategory": "regular-fit",
            "images": [
                "https://images.unsplash.com/photo-1561653476-e4d0d852f86b?ixlib=rb-4.1.0&q=85&fm=jpg&crop=entropy&cs=srgb&w=1200",
            ],
            "variants": [{"size": "S", "stock": 20}, {"size": "M", "stock": 25}, {"size": "L", "stock": 20}],
            "tags": [],
            "featured": False,
        },
        {
            "name": "Nightfall Hoodie",
            "description": "400 GSM french terry. Kangaroo pocket. Owl embroidery on chest.",
            "price": 2499.0,
            "compare_at_price": 2999.0,
            "gender": "men",
            "category": "hoodies",
            "images": [
                "https://images.unsplash.com/photo-1508216310976-c518daae0cdc?ixlib=rb-4.1.0&q=85&fm=jpg&crop=entropy&cs=srgb&w=1200",
            ],
            "variants": [{"size": "M", "stock": 10}, {"size": "L", "stock": 12}, {"size": "XL", "stock": 8}],
            "tags": ["new"],
            "featured": True,
        },
        {
            "name": "Solstice Oversized Tee",
            "description": "Drop shoulder. Extended hem. For the women who move first.",
            "price": 1299.0,
            "gender": "women",
            "category": "tshirts",
            "subcategory": "oversized",
            "images": [
                "https://images.unsplash.com/photo-1582127975623-baf1e7eed613?ixlib=rb-4.1.0&q=85&fm=jpg&crop=entropy&cs=srgb&w=1200",
            ],
            "variants": [{"size": "XS", "stock": 8}, {"size": "S", "stock": 12}, {"size": "M", "stock": 10}],
            "tags": ["new"],
            "featured": True,
        },
        {
            "name": "Velvet Gym Fit Tee",
            "description": "Second-skin fit. Moisture-wicking. Cut in cream and clay.",
            "price": 999.0,
            "gender": "women",
            "category": "tshirts",
            "subcategory": "gym-fit",
            "images": [
                "https://images.unsplash.com/photo-1526476148966-98bd039463ea?ixlib=rb-4.1.0&q=85&fm=jpg&crop=entropy&cs=srgb&w=1200",
            ],
            "variants": [{"size": "XS", "stock": 10}, {"size": "S", "stock": 10}, {"size": "M", "stock": 10}],
            "tags": ["bestseller"],
            "featured": False,
        },
        {
            "name": "Ivory Regular Fit Tee",
            "description": "Softly tailored, uncomplicated. The one you'll reach for on quiet mornings.",
            "price": 799.0,
            "gender": "women",
            "category": "tshirts",
            "subcategory": "regular-fit",
            "images": [
                "https://images.unsplash.com/photo-1582127975623-baf1e7eed613?ixlib=rb-4.1.0&q=85&fm=jpg&crop=entropy&cs=srgb&w=1200",
            ],
            "variants": [{"size": "S", "stock": 20}, {"size": "M", "stock": 20}, {"size": "L", "stock": 15}],
            "tags": [],
            "featured": False,
        },
        {
            "name": "Cedar Hoodie",
            "description": "Cropped women's hood. Heavy fleece. Vintage-wash cream.",
            "price": 2499.0,
            "gender": "women",
            "category": "hoodies",
            "images": [
                "https://images.unsplash.com/photo-1526476148966-98bd039463ea?ixlib=rb-4.1.0&q=85&fm=jpg&crop=entropy&cs=srgb&w=1200",
            ],
            "variants": [{"size": "S", "stock": 10}, {"size": "M", "stock": 10}, {"size": "L", "stock": 8}],
            "tags": ["new"],
            "featured": True,
        },
        {
            "name": "Falcon Bifold Wallet",
            "description": "Full-grain leather. Hand-stitched. 6 card slots, one hidden pocket.",
            "price": 1499.0,
            "compare_at_price": 1899.0,
            "gender": "unisex",
            "category": "wallets",
            "images": [
                "https://images.unsplash.com/photo-1627123424574-724758594e93?ixlib=rb-4.1.0&q=85&fm=jpg&crop=entropy&cs=srgb&w=1200",
            ],
            "variants": [{"color": "Tan", "stock": 20}, {"color": "Onyx", "stock": 20}],
            "tags": ["bestseller"],
            "featured": True,
        },
        {
            "name": "Owl Card Holder",
            "description": "Minimalist. Six cards. One motto. Vegetable-tanned in cream leather.",
            "price": 899.0,
            "gender": "unisex",
            "category": "wallets",
            "images": [
                "https://images.unsplash.com/photo-1606503825008-909a67e63c3d?ixlib=rb-4.1.0&q=85&fm=jpg&crop=entropy&cs=srgb&w=1200",
            ],
            "variants": [{"color": "Cream", "stock": 25}, {"color": "Espresso", "stock": 25}],
            "tags": [],
            "featured": False,
        },
    ]
    for s in seed:
        s["id"] = str(uuid.uuid4())
        s["active"] = True
        s["created_at"] = now_iso()
        s["updated_at"] = now_iso()
        # Ensure variants are dicts (not ProductVariant)
        s["variants"] = [dict(v) for v in s.get("variants", [])]
    await db.products.insert_many(seed)
    logger.info("Seeded %d products", len(seed))


@app.on_event("startup")
async def on_startup():
    try:
        await db.command("ping")
    except Exception as exc:
        logger.exception("MongoDB startup ping failed")
        raise RuntimeError("MongoDB connection failed") from exc
    await seed_admin_and_products()


@app.on_event("shutdown")
async def on_shutdown():
    client.close()


# --- Register router & middleware ---
app.include_router(api)

# Static files for uploaded images (optional; we currently return data URIs)
app.mount("/api/static", StaticFiles(directory=str(UPLOAD_DIR)), name="static")

# SEC-002: Never combine `*` with credentials — browsers reject it AND Starlette
# would reflect the requesting origin, which is a data-theft vector. We require
# an explicit CORS_ORIGINS allowlist from .env and fail fast if it contains "*".
_cors_raw = os.environ["CORS_ORIGINS"].strip()
_cors_origins = [o.strip() for o in _cors_raw.split(",") if o.strip()]
if any(o == "*" for o in _cors_origins) or not _cors_origins:
    raise RuntimeError(
        "CORS_ORIGINS must be an explicit list of origins (comma-separated). "
        "Wildcard '*' is not allowed when allow_credentials=True."
    )
for origin in _cors_origins:
    parsed = urlparse(origin)
    if (
        parsed.scheme not in ("http", "https")
        or not parsed.hostname
        or parsed.path
        or parsed.query
        or parsed.fragment
    ):
        raise RuntimeError(f"Invalid CORS origin: {origin!r}")

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=_cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)
