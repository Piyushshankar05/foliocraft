"""Persistent portfolio link storage using Vercel Blob REST API (with local dev fallback)."""

from __future__ import annotations

import json
import os
import re
import secrets
import string
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

BLOB_API_BASE = "https://blob.vercel-storage.com"
BLOB_PREFIX = "portfolios/"
MAX_PORTFOLIO_BYTES = 250 * 1024  # 250 KB safe cap (compressed photo + full CV fits comfortably)

SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]{2,38}$")
SLUG_ALPHABET = string.ascii_lowercase + string.digits

LOCAL_STORE_DIR = Path(__file__).resolve().parent.parent / "data" / "published"


def _get_blob_token() -> str:
    return (os.environ.get("BLOB_READ_WRITE_TOKEN") or "").strip()


def _extract_store_id(token: str) -> str:
    # Vercel Blob tokens have format: vercel_blob_rw_<storeId>_<secret>
    parts = token.split("_")
    if len(parts) >= 5 and parts[0] == "vercel" and parts[1] == "blob" and parts[2] == "rw":
        return parts[3].lower()
    return ""


def make_slug(name: str = "") -> str:
    """Create a short, readable, URL-safe slug like 'rahul-k7m2x9'."""
    cleaned = re.sub(r"[^a-z0-9]+", "-", (name or "").lower()).strip("-")
    prefix = cleaned.split("-")[0][:12] if cleaned else ""
    rand = "".join(secrets.choice(SLUG_ALPHABET) for _ in range(6))
    if prefix and len(prefix) >= 2:
        slug = f"{prefix}-{rand}"
    else:
        slug = f"pf-{rand}"
    return slug


def is_valid_slug(slug: str) -> bool:
    return bool(slug and SLUG_RE.match(slug))


def save_portfolio(data: dict[str, Any]) -> dict[str, str]:
    """Save a read-only portfolio JSON snapshot and return {id, storage}."""
    if not isinstance(data, dict):
        raise ValueError("Portfolio payload must be a JSON object.")

    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    if len(raw) > MAX_PORTFOLIO_BYTES:
        raise ValueError("Portfolio data is too large (max 250 KB). Try removing or using a smaller photo URL.")

    token = _get_blob_token()
    name = str(data.get("name") or "")

    # Try up to 3 slugs in the ultra-rare event of a collision
    for _ in range(3):
        slug = make_slug(name)
        if token:
            url = f"{BLOB_API_BASE}/{BLOB_PREFIX}{slug}.json"
            req = urllib.request.Request(
                url,
                data=raw,
                method="PUT",
                headers={
                    "Authorization": f"Bearer {token}",
                    "Content-Type": "application/json",
                    "x-content-type": "application/json",
                    "x-add-random-suffix": "0",
                    "x-allow-overwrite": "0",
                    "x-cache-control-max-age": "31536000",
                },
            )
            try:
                with urllib.request.urlopen(req, timeout=15) as resp:
                    body = resp.read().decode("utf-8")
                    info = json.loads(body) if body else {}
                    return {"id": slug, "storage": "vercel-blob", "blob_url": str(info.get("url") or "")}
            except urllib.error.HTTPError as exc:
                err_body = exc.read().decode("utf-8", errors="ignore")
                if exc.code == 409 or "already exists" in err_body.lower():
                    continue
                raise RuntimeError(f"Blob storage error ({exc.code}): {err_body[:200]}") from exc
        else:
            LOCAL_STORE_DIR.mkdir(parents=True, exist_ok=True)
            path = LOCAL_STORE_DIR / f"{slug}.json"
            if path.exists():
                continue
            path.write_bytes(raw)
            return {"id": slug, "storage": "local", "blob_url": ""}

    raise RuntimeError("Could not generate a unique short link. Please try again.")


def _fetch_json_url(url: str, headers: dict[str, str] | None = None) -> dict[str, Any] | None:
    req = urllib.request.Request(url, method="GET", headers=headers or {})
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


def load_portfolio(slug: str) -> dict[str, Any] | None:
    """Load a previously published read-only portfolio by slug."""
    if not is_valid_slug(slug):
        return None

    token = _get_blob_token()
    if token:
        pathname = f"{BLOB_PREFIX}{slug}.json"
        store_id = _extract_store_id(token)
        if store_id:
            direct_url = f"https://{store_id}.public.blob.vercel-storage.com/{pathname}"
            data = _fetch_json_url(direct_url)
            if isinstance(data, dict):
                return data

        # Fallback: ask Blob list API for exact pathname URL
        qs = urllib.parse.urlencode({"prefix": pathname, "limit": "5"})
        list_req = urllib.request.Request(
            f"{BLOB_API_BASE}?{qs}",
            method="GET",
            headers={"Authorization": f"Bearer {token}"},
        )
        try:
            with urllib.request.urlopen(list_req, timeout=12) as resp:
                listing = json.loads(resp.read().decode("utf-8"))
                for item in listing.get("blobs") or []:
                    if item.get("pathname") == pathname and item.get("url"):
                        data = _fetch_json_url(str(item["url"]))
                        if isinstance(data, dict):
                            return data
        except Exception:
            return None
        return None

    # Local dev / pytest fallback
    path = LOCAL_STORE_DIR / f"{slug}.json"
    if not path.exists():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else None
    except Exception:
        return None
