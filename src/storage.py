"""Persistent portfolio link storage using Vercel Blob REST API (with local dev fallback).

Supports:
- Auto-generated & custom username slugs (/p/piyushshankar)
- Optional Edit PIN (salted PBKDF2-SHA256) to update the same live link safely
- Lightweight view counter (views/{slug}.json)
- Visitor contact form messages (messages/{slug}/*.json, PIN-gated inbox)
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import secrets
import string
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

BLOB_API_BASE = "https://blob.vercel-storage.com"
BLOB_PREFIX = "portfolios/"
META_PREFIX = "meta/"
VIEWS_PREFIX = "views/"
MESSAGES_PREFIX = "messages/"
MAX_PORTFOLIO_BYTES = 250 * 1024  # 250 KB safe cap

SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]{2,34}$")
PIN_RE = re.compile(r"^[a-zA-Z0-9]{4,12}$")
SLUG_ALPHABET = string.ascii_lowercase + string.digits

RESERVED_SLUGS = {
    "api", "admin", "static", "health", "sample", "home", "login", "signup",
    "about", "contact", "terms", "privacy", "help", "support", "index",
    "foliocraft", "dashboard", "settings", "edit", "new", "portfolio", "share",
}

LOCAL_STORE_DIR = Path(__file__).resolve().parent.parent / "data" / "published"


def _get_blob_token() -> str:
    return (os.environ.get("BLOB_READ_WRITE_TOKEN") or "").strip()


def _extract_store_id(token: str) -> str:
    parts = token.split("_")
    if len(parts) >= 5 and parts[0] == "vercel" and parts[1] == "blob" and parts[2] == "rw":
        return parts[3].lower()
    return ""


def _hash_pin(pin: str, salt_hex: str) -> str:
    return hashlib.pbkdf2_hmac(
        "sha256",
        pin.encode("utf-8"),
        bytes.fromhex(salt_hex),
        100_000,
    ).hex()


def sanitize_slug(raw: str) -> str:
    cleaned = re.sub(r"[^a-z0-9-]+", "-", (raw or "").strip().lower()).strip("-")
    cleaned = re.sub(r"-{2,}", "-", cleaned)
    return cleaned[:35]


def make_slug(name: str = "") -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "-", (name or "").lower()).strip("-")
    prefix = cleaned.split("-")[0][:12] if cleaned else ""
    rand = "".join(secrets.choice(SLUG_ALPHABET) for _ in range(6))
    if prefix and len(prefix) >= 2:
        return f"{prefix}-{rand}"
    return f"pf-{rand}"


def is_valid_slug(slug: str) -> bool:
    return bool(slug and SLUG_RE.match(slug) and slug not in RESERVED_SLUGS)


def is_valid_pin(pin: str) -> bool:
    return bool(pin and PIN_RE.match(pin))


def _blob_put(pathname: str, raw: bytes, allow_overwrite: bool = False, max_age: int = 31536000) -> dict[str, Any]:
    token = _get_blob_token()
    url = f"{BLOB_API_BASE}/{pathname}"
    req = urllib.request.Request(
        url,
        data=raw,
        method="PUT",
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "x-content-type": "application/json",
            "x-add-random-suffix": "0",
            "x-allow-overwrite": "1" if allow_overwrite else "0",
            "x-cache-control-max-age": str(max_age),
        },
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        body = resp.read().decode("utf-8")
        return json.loads(body) if body else {}


def _blob_list(prefix: str, limit: int = 50) -> list[dict[str, Any]]:
    token = _get_blob_token()
    qs = urllib.parse.urlencode({"prefix": prefix, "limit": str(limit)})
    req = urllib.request.Request(
        f"{BLOB_API_BASE}?{qs}",
        method="GET",
        headers={"Authorization": f"Bearer {token}"},
    )
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return list(data.get("blobs") or [])
    except Exception:
        return []


def _fetch_json_url(url: str, no_cache: bool = False) -> dict[str, Any] | None:
    target = url
    if no_cache:
        sep = "&" if "?" in url else "?"
        target = f"{url}{sep}_t={int(time.time() * 1000)}"
    headers = {"Cache-Control": "no-cache"} if no_cache else {}
    req = urllib.request.Request(target, method="GET", headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            if resp.status != 200:
                return None
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            return None
        raise
    except Exception:
        return None


def _get_json(pathname: str, no_cache: bool = False) -> dict[str, Any] | None:
    token = _get_blob_token()
    if token:
        store_id = _extract_store_id(token)
        if store_id:
            data = _fetch_json_url(f"https://{store_id}.public.blob.vercel-storage.com/{pathname}", no_cache=no_cache)
            if isinstance(data, dict):
                return data
        for item in _blob_list(pathname, limit=5):
            if item.get("pathname") == pathname and item.get("url"):
                data = _fetch_json_url(str(item["url"]), no_cache=no_cache)
                if isinstance(data, dict):
                    return data
        return None

    path = LOCAL_STORE_DIR / pathname
    if not path.exists():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def _put_json(pathname: str, obj: dict[str, Any], allow_overwrite: bool = False, max_age: int = 31536000) -> dict[str, Any]:
    raw = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    token = _get_blob_token()
    if token:
        return _blob_put(pathname, raw, allow_overwrite=allow_overwrite, max_age=max_age)

    path = LOCAL_STORE_DIR / pathname
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists() and not allow_overwrite:
        raise FileExistsError("Already exists")
    path.write_bytes(raw)
    return {"pathname": pathname, "url": ""}


def slug_exists(slug: str) -> bool:
    if not is_valid_slug(slug):
        return True  # Treat invalid/reserved as unavailable
    return _get_json(f"{BLOB_PREFIX}{slug}.json") is not None


def _verify_pin(slug: str, pin: str) -> bool:
    if not is_valid_pin(pin):
        return False
    meta = _get_json(f"{META_PREFIX}{slug}.json", no_cache=True)
    if not meta or not meta.get("salt") or not meta.get("pin_hash"):
        return False
    expected = str(meta["pin_hash"])
    candidate = _hash_pin(pin, str(meta["salt"]))
    return hmac.compare_digest(expected, candidate)


def save_portfolio(
    data: dict[str, Any],
    custom_slug: str = "",
    edit_pin: str = "",
    update_slug: str = "",
) -> dict[str, Any]:
    """Save or PIN-update a read-only portfolio snapshot."""
    if not isinstance(data, dict):
        raise ValueError("Portfolio payload must be a JSON object.")

    raw_check = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    if len(raw_check) > MAX_PORTFOLIO_BYTES:
        raise ValueError("Portfolio data is too large (max 250 KB). Try removing or using a smaller photo URL.")

    clean_pin = (edit_pin or "").strip()
    if clean_pin and not is_valid_pin(clean_pin):
        raise ValueError("Edit PIN must be 4–12 letters or digits (no spaces/symbols).")

    storage_name = "vercel-blob" if _get_blob_token() else "local"

    # Case 1: Updating an existing link using Edit PIN
    target_update = sanitize_slug(update_slug)
    if target_update:
        if not is_valid_slug(target_update):
            raise ValueError("Invalid link username.")
        if not clean_pin:
            raise PermissionError("Enter your Edit PIN to update this link.")
        if not _verify_pin(target_update, clean_pin):
            raise PermissionError("Wrong Edit PIN or this link was created without a PIN.")
        info = _put_json(f"{BLOB_PREFIX}{target_update}.json", data, allow_overwrite=True, max_age=60)
        return {
            "id": target_update,
            "storage": storage_name,
            "updated": True,
            "has_pin": True,
            "blob_url": str(info.get("url") or ""),
        }

    # Case 2: New custom username link
    desired = sanitize_slug(custom_slug)
    if desired:
        if not SLUG_RE.match(desired):
            raise ValueError("Custom name must be 3–35 chars (lowercase letters, numbers, or hyphens).")
        if desired in RESERVED_SLUGS:
            raise ValueError(f"'{desired}' is reserved. Please pick another username.")
        if slug_exists(desired):
            raise FileExistsError(f"'/p/{desired}' is already taken. Try another name!")
        candidates = [desired]
    else:
        name = str(data.get("name") or "")
        candidates = [make_slug(name) for _ in range(3)]

    for slug in candidates:
        pathname = f"{BLOB_PREFIX}{slug}.json"
        try:
            info = _put_json(pathname, data, allow_overwrite=False, max_age=31536000)
        except FileExistsError:
            if desired:
                raise FileExistsError(f"'/p/{desired}' is already taken. Try another name!")
            continue
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="ignore")
            if exc.code == 409 or "already exists" in err_body.lower():
                if desired:
                    raise FileExistsError(f"'/p/{desired}' is already taken. Try another name!")
                continue
            raise RuntimeError(f"Blob storage error ({exc.code}): {err_body[:200]}") from exc

        has_pin = False
        if clean_pin:
            salt = secrets.token_hex(16)
            meta = {
                "salt": salt,
                "pin_hash": _hash_pin(clean_pin, salt),
                "created_at": int(time.time()),
            }
            _put_json(f"{META_PREFIX}{slug}.json", meta, allow_overwrite=False, max_age=0)
            has_pin = True

        return {
            "id": slug,
            "storage": storage_name,
            "updated": False,
            "has_pin": has_pin,
            "blob_url": str(info.get("url") or ""),
        }

    raise RuntimeError("Could not generate a unique short link. Please try again.")


def load_portfolio(slug: str) -> dict[str, Any] | None:
    if not is_valid_slug(slug):
        return None
    return _get_json(f"{BLOB_PREFIX}{slug}.json", no_cache=False)


def get_views(slug: str) -> int:
    if not is_valid_slug(slug):
        return 0
    doc = _get_json(f"{VIEWS_PREFIX}{slug}.json", no_cache=True)
    if not doc:
        return 0
    try:
        return max(0, int(doc.get("count") or 0))
    except Exception:
        return 0


def increment_view(slug: str) -> int:
    if not is_valid_slug(slug):
        return 0
    current = get_views(slug)
    updated = current + 1
    try:
        _put_json(
            f"{VIEWS_PREFIX}{slug}.json",
            {"count": updated, "updated_at": int(time.time())},
            allow_overwrite=True,
            max_age=0,
        )
    except Exception:
        return current
    return updated


def save_message(slug: str, sender_name: str, sender_email: str, message: str) -> dict[str, Any]:
    if not is_valid_slug(slug):
        raise ValueError("Invalid portfolio link.")
    if not load_portfolio(slug):
        raise FileNotFoundError("Portfolio not found.")

    clean_name = (sender_name or "").strip()[:80]
    clean_email = (sender_email or "").strip()[:120]
    clean_msg = (message or "").strip()[:1200]
    if len(clean_name) < 2:
        raise ValueError("Please enter your name.")
    if "@" not in clean_email or "." not in clean_email:
        raise ValueError("Please enter a valid email address.")
    if len(clean_msg) < 5:
        raise ValueError("Please write a short message (at least 5 characters).")

    ts = int(time.time())
    msg_id = f"{ts}-{''.join(secrets.choice(SLUG_ALPHABET) for _ in range(5))}"
    doc = {
        "id": msg_id,
        "name": clean_name,
        "email": clean_email,
        "message": clean_msg,
        "created_at": ts,
    }
    _put_json(f"{MESSAGES_PREFIX}{slug}/{msg_id}.json", doc, allow_overwrite=False, max_age=0)
    return {"ok": True, "id": msg_id}


def list_messages(slug: str, edit_pin: str) -> list[dict[str, Any]]:
    if not is_valid_slug(slug):
        raise ValueError("Invalid portfolio link.")
    if not _verify_pin(slug, (edit_pin or "").strip()):
        raise PermissionError("Invalid Edit PIN for this portfolio link.")

    prefix = f"{MESSAGES_PREFIX}{slug}/"
    token = _get_blob_token()
    items: list[dict[str, Any]] = []
    if token:
        blobs = _blob_list(prefix, limit=50)
        blobs.sort(key=lambda b: str(b.get("pathname") or ""), reverse=True)
        for b in blobs[:30]:
            u = str(b.get("url") or "")
            if not u:
                continue
            doc = _fetch_json_url(u, no_cache=True)
            if isinstance(doc, dict):
                items.append(doc)
        return items

    folder = LOCAL_STORE_DIR / prefix
    if not folder.exists():
        return []
    for p in sorted(folder.glob("*.json"), reverse=True)[:30]:
        try:
            doc = json.loads(p.read_text(encoding="utf-8"))
            if isinstance(doc, dict):
                items.append(doc)
        except Exception:
            continue
    return items
