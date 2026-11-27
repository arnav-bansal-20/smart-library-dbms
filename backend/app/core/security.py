import uuid
import time
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Optional
from jose import jwt, JWTError
from passlib.context import CryptContext
from app.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# In-memory sliding-window login rate limiter (max 5 failed attempts per 5 minutes)
MAX_LOGIN_ATTEMPTS = 5
LOCKOUT_WINDOW_SECONDS = 300
_failed_login_attempts: dict[str, list[float]] = defaultdict(list)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies a plain password against the stored bcrypt hash."""
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    """Generates a bcrypt hash for a plain password."""
    return pwd_context.hash(password)


def check_login_rate_limit(identifier: str) -> Optional[int]:
    """
    Returns remaining lockout seconds if identifier exceeded MAX_LOGIN_ATTEMPTS
    within LOCKOUT_WINDOW_SECONDS, otherwise None.
    """
    now = time.time()
    recent = [t for t in _failed_login_attempts[identifier] if now - t < LOCKOUT_WINDOW_SECONDS]
    _failed_login_attempts[identifier] = recent
    if len(recent) >= MAX_LOGIN_ATTEMPTS:
        oldest = recent[0]
        return max(1, int(LOCKOUT_WINDOW_SECONDS - (now - oldest)))
    return None


def record_failed_login(identifier: str) -> int:
    """Records a failed login timestamp and returns current attempt count in window."""
    now = time.time()
    recent = [t for t in _failed_login_attempts[identifier] if now - t < LOCKOUT_WINDOW_SECONDS]
    recent.append(now)
    _failed_login_attempts[identifier] = recent
    return len(recent)


def clear_failed_logins(identifier: str) -> None:
    """Clears failed login history after a successful authentication."""
    _failed_login_attempts.pop(identifier, None)


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Creates a signed JWT access token with unique jti (for revocation) and iat/exp."""
    to_encode = data.copy()
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({
        "jti": str(uuid.uuid4()),
        "iat": now,
        "exp": expire,
    })
    return jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> Optional[dict]:
    """Decodes and validates a JWT token."""
    try:
        return jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
    except JWTError:
        return None
