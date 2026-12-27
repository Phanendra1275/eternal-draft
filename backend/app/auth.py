"""Supabase access-token verification for FastAPI routes."""
import asyncio
import hashlib
import time
from dataclasses import dataclass
from functools import lru_cache

import httpx
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import settings

ASYMMETRIC_ALGS = ["ES256", "RS256"]
AUDIENCE = "authenticated"
REMOTE_CACHE_SECONDS = 60.0
REMOTE_CACHE_MAX = 2048

_bearer = HTTPBearer(auto_error=False)
# sha256(token) -> (user, monotonic expiry). Only used for legacy HS256 projects.
_remote_cache: dict[str, tuple["AuthUser", float]] = {}


@dataclass(frozen=True)
class AuthUser:
    id: str
    email: str | None = None


def _unauthorized(message: str) -> HTTPException:
    return HTTPException(
        status_code=401, detail=message, headers={"WWW-Authenticate": "Bearer"}
    )


def _auth_unavailable() -> HTTPException:
    return HTTPException(
        status_code=503, detail="Could not reach the sign-in service. Please try again."
    )


@lru_cache(maxsize=1)
def _jwks_client(auth_url: str) -> jwt.PyJWKClient:
    return jwt.PyJWKClient(
        f"{auth_url}/.well-known/jwks.json",
        lifespan=600,
        headers={"User-Agent": "eternaldraft-backend"},
    )


async def _verify_with_jwks(token: str, auth_url: str) -> AuthUser:
    try:
        # PyJWKClient does blocking I/O when its key cache is cold
        key = await asyncio.to_thread(_jwks_client(auth_url).get_signing_key_from_jwt, token)
        claims = jwt.decode(
            token,
            key.key,
            algorithms=ASYMMETRIC_ALGS,
            audience=AUDIENCE,
            issuer=auth_url,
            leeway=10,
            options={"require": ["exp", "sub", "aud", "iss"]},
        )
    except jwt.PyJWKClientConnectionError:
        raise _auth_unavailable()
    except jwt.PyJWTError:
        raise _unauthorized("Your session is invalid or has expired. Please sign in again.")
    return AuthUser(id=claims["sub"], email=claims.get("email"))


async def _verify_with_auth_server(token: str, auth_url: str) -> AuthUser:
    """Projects still on the shared JWT secret: let Supabase validate the token itself."""
    cache_key = hashlib.sha256(token.encode()).hexdigest()
    now = time.monotonic()
    cached = _remote_cache.get(cache_key)
    if cached and cached[1] > now:
        return cached[0]

    try:
        async with httpx.AsyncClient(timeout=10) as client:
            res = await client.get(
                f"{auth_url}/user",
                headers={
                    "apikey": settings.supabase_publishable_key,
                    "Authorization": f"Bearer {token}",
                },
            )
    except httpx.HTTPError:
        raise _auth_unavailable()
    if res.status_code == 429 or res.status_code >= 500:
        raise _auth_unavailable()
    if res.status_code != 200:
        raise _unauthorized("Your session is invalid or has expired. Please sign in again.")

    body = res.json()
    user = AuthUser(id=body["id"], email=body.get("email"))
    if len(_remote_cache) >= REMOTE_CACHE_MAX:
        _remote_cache.clear()
    _remote_cache[cache_key] = (user, now + REMOTE_CACHE_SECONDS)
    return user


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> AuthUser:
    base_url = settings.supabase_url.strip().rstrip("/")
    if not base_url:
        # Fail closed: never serve user data when auth has not been configured
        raise HTTPException(
            status_code=503, detail="Sign-in is not configured on the server (SUPABASE_URL)."
        )
    if not credentials:
        raise _unauthorized("Please sign in to continue.")

    token = credentials.credentials
    try:
        alg = jwt.get_unverified_header(token).get("alg")
    except jwt.PyJWTError:
        raise _unauthorized("Invalid access token.")

    auth_url = f"{base_url}/auth/v1"
    if alg in ASYMMETRIC_ALGS:
        return await _verify_with_jwks(token, auth_url)
    if alg == "HS256":
        return await _verify_with_auth_server(token, auth_url)
    raise _unauthorized("Invalid access token.")
