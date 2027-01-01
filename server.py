"""FolioCraft — Starlette API server for CV parsing, ATS analysis, and portfolio generation."""

from __future__ import annotations

import html
import json
from pathlib import Path

from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import FileResponse, HTMLResponse, JSONResponse
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from src.analyzer import analyze_resume
from src.extractor import MAX_TEXT_CHARS, extract_text_from_bytes
from src.parser import parse_resume
from src.storage import (
    get_views,
    increment_view,
    is_valid_slug,
    list_messages,
    load_portfolio,
    sanitize_slug,
    save_message,
    save_portfolio,
    slug_exists,
)

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
SAMPLE_CV_PATH = BASE_DIR / "data" / "sample_cv.txt"
MAX_UPLOAD_BYTES = 4 * 1024 * 1024  # Safe under Vercel 4.5 MB limit


def _build_response(text: str, filename: str, jd_text: str = "") -> dict:
    clean_text = (text or "").strip()[:MAX_TEXT_CHARS]
    parsed = parse_resume(clean_text)
    analysis = analyze_resume(clean_text, parsed, jd_text)
    return {
        "source": filename,
        "raw_text": clean_text,
        "portfolio": parsed,
        "analysis": analysis,
    }


async def homepage(_request: Request) -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


async def about_page(_request: Request) -> FileResponse:
    return FileResponse(STATIC_DIR / "about.html")


async def contact_page(_request: Request) -> FileResponse:
    return FileResponse(STATIC_DIR / "contact.html")


async def privacy_page(_request: Request) -> FileResponse:
    return FileResponse(STATIC_DIR / "privacy.html")


async def terms_page(_request: Request) -> FileResponse:
    return FileResponse(STATIC_DIR / "terms.html")


async def api_health(_request: Request) -> JSONResponse:
    return JSONResponse({"status": "ok", "app": "FolioCraft"})


async def api_sample(_request: Request) -> JSONResponse:
    if not SAMPLE_CV_PATH.exists():
        return JSONResponse({"error": "Sample CV not found."}, status_code=404)
    text = SAMPLE_CV_PATH.read_text(encoding="utf-8")
    return JSONResponse(_build_response(text, "sample_cv.txt"))


async def api_parse(request: Request) -> JSONResponse:
    try:
        content_type = (request.headers.get("content-type") or "").lower()
        jd_text = ""

        if "multipart/form-data" in content_type:
            form = await request.form()
            jd_text = str(form.get("job_description") or "")
            upload = form.get("file")
            pasted_text = str(form.get("text") or "").strip()

            if upload is not None and hasattr(upload, "read"):
                raw_bytes = await upload.read()
                if len(raw_bytes) > MAX_UPLOAD_BYTES:
                    return JSONResponse(
                        {"error": "File is larger than 4 MB. Please compress it or paste your CV text."},
                        status_code=413,
                    )
                filename = getattr(upload, "filename", "resume.pdf") or "resume.pdf"
                text = extract_text_from_bytes(filename, raw_bytes)
                return JSONResponse(_build_response(text, filename, jd_text))

            if len(pasted_text) >= 20:
                return JSONResponse(_build_response(pasted_text, "pasted_cv.txt", jd_text))

            return JSONResponse(
                {"error": "Please upload a PDF/DOCX/TXT file or paste at least 20 characters of CV text."},
                status_code=400,
            )

        body = await request.json()
        pasted_text = str(body.get("text") or "").strip()
        jd_text = str(body.get("job_description") or "")
        filename = str(body.get("filename") or "pasted_cv.txt")
        if len(pasted_text) < 20:
            return JSONResponse(
                {"error": "Please paste at least 20 characters of your CV text."},
                status_code=400,
            )
        return JSONResponse(_build_response(pasted_text, filename, jd_text))

    except ValueError as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)
    except Exception as exc:
        return JSONResponse({"error": f"Failed to parse resume: {exc}"}, status_code=500)


async def api_analyze(request: Request) -> JSONResponse:
    try:
        body = await request.json()
        raw_text = str(body.get("text") or "").strip()
        jd_text = str(body.get("job_description") or "").strip()
        portfolio = body.get("portfolio")

        if len(raw_text) < 20:
            return JSONResponse({"error": "Resume text is missing or too short."}, status_code=400)

        if not isinstance(portfolio, dict):
            portfolio = parse_resume(raw_text)
        elif "_detected_sections" not in portfolio:
            # Re-derive detected sections from edited portfolio fields
            detected = []
            if portfolio.get("summary"):
                detected.append("summary")
            if portfolio.get("skills"):
                detected.append("skills")
            if portfolio.get("experience"):
                detected.append("experience")
            if portfolio.get("projects"):
                detected.append("projects")
            if portfolio.get("education"):
                detected.append("education")
            if portfolio.get("certifications"):
                detected.append("certifications")
            portfolio = {**portfolio, "_detected_sections": detected}

        analysis = analyze_resume(raw_text, portfolio, jd_text)
        return JSONResponse({"analysis": analysis})
    except Exception as exc:
        return JSONResponse({"error": f"Analysis failed: {exc}"}, status_code=500)


def _safe_json_for_script(obj: dict) -> str:
    """Serialize JSON safely for inline <script type='application/json'> without XSS."""
    return (
        json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
        .replace("<", "\\u003c")
        .replace(">", "\\u003e")
        .replace("&", "\\u0026")
        .replace("\u2028", "\\u2028")
        .replace("\u2029", "\\u2029")
    )


def _render_og_svg(data: dict) -> str:
    name = html.escape(str(data.get("name") or "Portfolio")[:32])
    role = html.escape(str(data.get("role") or "Personal Portfolio")[:48])
    skills = [html.escape(str(s)[:16]) for s in (data.get("skills") or [])[:4] if s]
    parts = [p for p in str(data.get("name") or "FC").split() if p]
    initials = html.escape(((parts[0][0] if parts else "F") + (parts[1][0] if len(parts) > 1 else "")).upper())
    pills = ""
    x = 310
    for sk in skills:
        w = max(72, len(sk) * 10 + 28)
        pills += (
            f'<rect x="{x}" y="395" width="{w}" height="38" rx="19" fill="rgba(59,130,246,0.18)" '
            f'stroke="rgba(6,182,212,0.5)" stroke-width="1.5"/>'
            f'<text x="{x + w / 2}" y="420" text-anchor="middle" fill="#e0f2fe" '
            f'font-family="Inter,Arial,sans-serif" font-size="16" font-weight="600">{sk}</text>'
        )
        x += w + 14
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">'
        '<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">'
        '<stop offset="0%" stop-color="#090d16"/><stop offset="100%" stop-color="#111827"/></linearGradient>'
        '<linearGradient id="ac" x1="0" y1="0" x2="1" y2="1">'
        '<stop offset="0%" stop-color="#3b82f6"/><stop offset="100%" stop-color="#06b6d4"/></linearGradient></defs>'
        '<rect width="1200" height="630" fill="url(#bg)"/>'
        '<circle cx="1050" cy="110" r="240" fill="rgba(59,130,246,0.14)"/>'
        '<circle cx="140" cy="560" r="200" fill="rgba(6,182,212,0.12)"/>'
        '<rect x="64" y="64" width="1072" height="502" rx="28" fill="rgba(17,24,39,0.72)" '
        'stroke="rgba(148,163,184,0.22)" stroke-width="2"/>'
        '<rect x="112" y="195" width="156" height="156" rx="34" fill="url(#ac)"/>'
        f'<text x="190" y="294" text-anchor="middle" fill="#fff" font-family="Inter,Arial,sans-serif" '
        f'font-size="64" font-weight="800">{initials}</text>'
        '<text x="310" y="185" fill="#38bdf8" font-family="monospace" font-size="20" font-weight="700">PORTFOLIO</text>'
        f'<text x="310" y="272" fill="#f1f5f9" font-family="Inter,Arial,sans-serif" font-size="62" font-weight="800">{name}</text>'
        f'<text x="310" y="336" fill="#94a3b8" font-family="Inter,Arial,sans-serif" font-size="30" font-weight="500">{role}</text>'
        f'{pills}'
        '<text x="1080" y="520" text-anchor="end" fill="#64748b" font-family="Inter,Arial,sans-serif" font-size="18" font-weight="600">Built with FolioCraft</text>'
        '</svg>'
    )


def _render_public_page_html(slug: str, data: dict) -> str:
    name = str(data.get("name") or "Portfolio").strip() or "Portfolio"
    role = str(data.get("role") or "Personal Portfolio").strip() or "Personal Portfolio"
    summary = str(data.get("summary") or f"View {name}'s portfolio built with FolioCraft.").strip()
    desc = (summary[:155] + "...") if len(summary) > 158 else summary

    esc_title = html.escape(f"{name} — {role}", quote=True)
    esc_desc = html.escape(desc, quote=True)
    esc_slug = html.escape(slug, quote=True)
    json_payload = _safe_json_for_script(data)
    og_image = "https://cdn.jsdelivr.net/gh/Piyushshankar05/foliocraft@main/static/hero-3d.jpg"

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>{esc_title}</title>
  <meta name="description" content="{esc_desc}" />
  <meta property="og:type" content="profile" />
  <meta property="og:title" content="{esc_title}" />
  <meta property="og:description" content="{esc_desc}" />
  <meta property="og:image" content="{og_image}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="{esc_title}" />
  <meta name="twitter:description" content="{esc_desc}" />
  <meta name="twitter:image" content="{og_image}" />
  <link rel="icon" type="image/svg+xml" href="/static/icon.svg" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;700&family=Playfair+Display:wght@700;800&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet" />
  <style id="publicPortfolioStyle"></style>
  <style>
    html,body{{margin:0;padding:0;min-height:100vh;}}
    .pub-progress{{position:fixed;top:0;left:0;right:0;height:3px;z-index:200;transform-origin:left center;transform:scaleX(0);background:linear-gradient(90deg,#3b82f6,#06b6d4);pointer-events:none;}}
    .public-floating-bar{{position:fixed;bottom:16px;right:16px;z-index:60;display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end;}}
    .pub-pill{{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 14px;border-radius:999px;font-family:'Inter',system-ui,sans-serif;font-size:0.78rem;font-weight:700;text-decoration:none;cursor:pointer;background:rgba(15,23,42,0.86);color:#f1f5f9;border:1px solid rgba(148,163,184,0.32);backdrop-filter:blur(10px);box-shadow:0 8px 24px rgba(0,0,0,0.32);transition:border-color 0.15s ease,transform 0.15s ease;}}
    .pub-pill:hover{{border-color:rgba(59,130,246,0.8);transform:translateY(-1px);}}
    .pub-pill-accent{{background:linear-gradient(135deg,#3b82f6,#06b6d4);border-color:transparent;color:#fff;}}
    .pub-reveal{{opacity:0;transform:perspective(1000px) translateY(22px) rotateX(3deg);transition:opacity 0.58s cubic-bezier(0.22,1,0.36,1),transform 0.58s cubic-bezier(0.22,1,0.36,1);}}
    .pub-reveal.is-in{{opacity:1;transform:perspective(1000px) translateY(0) rotateX(0);}}
    .pub-modal-backdrop{{position:fixed;inset:0;z-index:120;background:rgba(5,8,16,0.72);backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;padding:16px;}}
    .pub-modal-backdrop.open{{display:flex;}}
    .pub-modal{{width:100%;max-width:440px;background:#111827;color:#f1f5f9;border:1px solid rgba(148,163,184,0.28);border-radius:18px;padding:22px;font-family:'Inter',system-ui,sans-serif;box-shadow:0 24px 60px rgba(0,0,0,0.5);}}
    .pub-modal h3{{margin:0 0 6px;font-size:1.15rem;}}
    .pub-modal p{{margin:0 0 14px;color:#94a3b8;font-size:0.86rem;}}
    .pub-modal input,.pub-modal textarea{{width:100%;box-sizing:border-box;background:#0f1626;color:#f1f5f9;border:1px solid rgba(148,163,184,0.28);border-radius:10px;padding:10px 12px;font-family:inherit;font-size:0.9rem;margin-bottom:10px;}}
    .pub-modal-actions{{display:flex;justify-content:flex-end;gap:8px;margin-top:4px;}}
    .pub-msg-status{{font-size:0.82rem;margin-top:8px;min-height:18px;color:#34d399;}}
    @media (prefers-reduced-motion:reduce){{.pub-reveal{{opacity:1 !important;transform:none !important;transition:none !important;}}.pf-card,.pf-exp-card{{transform:none !important;transition:none !important;}}}}
    @media (max-width:600px){{.public-floating-bar{{left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));justify-content:center;}}}}
    @media print{{.public-floating-bar,.pub-progress,.pub-modal-backdrop,.pf-nav{{display:none !important;}}body{{background:#fff !important;color:#000 !important;}}.pub-reveal{{opacity:1 !important;transform:none !important;}}}}
  </style>
</head>
<body>
  <div class="pub-progress" id="pubProgress" aria-hidden="true"></div>
  <div id="publicPortfolioMount"></div>
  <div class="public-floating-bar">
    <button type="button" class="pub-pill" id="pubPrintBtn">Download PDF</button>
    <button type="button" class="pub-pill pub-pill-accent" id="pubMsgBtn">Send Message</button>
    <a href="/" class="pub-pill">Built with FolioCraft</a>
  </div>
  <div class="pub-modal-backdrop" id="pubMsgModal" role="dialog" aria-modal="true" aria-label="Send message">
    <div class="pub-modal">
      <h3>Message {html.escape(name)}</h3>
      <p>Send a quick note — it goes directly to the owner&apos;s FolioCraft inbox.</p>
      <form id="pubMsgForm">
        <input type="text" id="pmName" placeholder="Your Name" required maxlength="80" />
        <input type="email" id="pmEmail" placeholder="Your Email" required maxlength="120" />
        <textarea id="pmText" rows="4" placeholder="Hi! I saw your portfolio and..." required maxlength="1200"></textarea>
        <div class="pub-modal-actions">
          <button type="button" class="pub-pill" id="pmCloseBtn">Cancel</button>
          <button type="submit" class="pub-pill pub-pill-accent" id="pmSendBtn">Send</button>
        </div>
        <div class="pub-msg-status" id="pmStatus"></div>
      </form>
    </div>
  </div>
  <script id="fcPortfolioData" type="application/json">{json_payload}</script>
  <script src="/static/portfolio-renderer.js"></script>
  <script>
    (function () {{
      var SLUG = "{esc_slug}";
      var raw = document.getElementById("fcPortfolioData");
      var data = JSON.parse(raw ? raw.textContent : "{{}}");
      var R = window.FolioRenderer;
      document.getElementById("publicPortfolioStyle").textContent = R.getPortfolioCss(data, "#publicPortfolioMount");
      document.getElementById("publicPortfolioMount").innerHTML = R.renderPortfolioInner(data, {{ interactive: false }});

      // Smooth in-page scroll for section links
      document.addEventListener("click", function (e) {{
        var link = e.target.closest('a[href^="#pf-"]');
        if (!link) return;
        var id = link.getAttribute("href").slice(1);
        var el = id ? document.getElementById(id) : null;
        if (el) {{ e.preventDefault(); el.scrollIntoView({{ behavior: "smooth", block: "start" }}); }}
      }});

      // Print / Save Resume PDF
      document.getElementById("pubPrintBtn").addEventListener("click", function () {{ window.print(); }});

      // Contact form modal
      var modal = document.getElementById("pubMsgModal");
      var status = document.getElementById("pmStatus");
      document.getElementById("pubMsgBtn").addEventListener("click", function () {{ status.textContent = ""; modal.classList.add("open"); }});
      document.getElementById("pmCloseBtn").addEventListener("click", function () {{ modal.classList.remove("open"); }});
      modal.addEventListener("click", function (e) {{ if (e.target === modal) modal.classList.remove("open"); }});
      document.getElementById("pubMsgForm").addEventListener("submit", async function (e) {{
        e.preventDefault();
        var btn = document.getElementById("pmSendBtn");
        btn.disabled = true; btn.textContent = "Sending..."; status.style.color = "#94a3b8"; status.textContent = "";
        try {{
          var res = await fetch("/api/contact/" + encodeURIComponent(SLUG), {{
            method: "POST",
            headers: {{ "Content-Type": "application/json" }},
            body: JSON.stringify({{
              name: document.getElementById("pmName").value.trim(),
              email: document.getElementById("pmEmail").value.trim(),
              message: document.getElementById("pmText").value.trim(),
            }}),
          }});
          var d = await res.json();
          if (!res.ok) throw new Error(d.error || "Failed to send.");
          status.style.color = "#34d399"; status.textContent = "Message sent!";
          e.target.reset();
          setTimeout(function () {{ modal.classList.remove("open"); }}, 1100);
        }} catch (err) {{
          status.style.color = "#f87171"; status.textContent = err.message;
        }} finally {{
          btn.disabled = false; btn.textContent = "Send";
        }}
      }});

      // Lightweight scroll progress + 3D reveals + subtle card tilt
      var rm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      var fp = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
      var bar = document.getElementById("pubProgress");
      function updBar() {{
        var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        bar.style.transform = "scaleX(" + Math.min(1, Math.max(0, window.scrollY / max)).toFixed(4) + ")";
      }}
      window.addEventListener("scroll", updBar, {{ passive: true }}); updBar();

      var secs = document.querySelectorAll(".pf-section, .pf-contact-box, .pf-stats");
      if (!rm && "IntersectionObserver" in window) {{
        var io = new IntersectionObserver(function (entries) {{
          entries.forEach(function (en) {{ if (en.isIntersecting) {{ en.target.classList.add("is-in"); io.unobserve(en.target); }} }});
        }}, {{ threshold: 0.08 }});
        secs.forEach(function (el) {{ el.classList.add("pub-reveal"); io.observe(el); }});
      }}
      if (!rm && fp) {{
        document.querySelectorAll(".pf-card, .pf-exp-card, .pf-stat").forEach(function (c) {{
          c.addEventListener("pointermove", function (e) {{
            if (e.pointerType !== "mouse") return;
            var r = c.getBoundingClientRect();
            var px = (e.clientX - r.left) / Math.max(1, r.width) - 0.5;
            var py = (e.clientY - r.top) / Math.max(1, r.height) - 0.5;
            c.style.transform = "perspective(800px) rotateX(" + (-py * 6).toFixed(2) + "deg) rotateY(" + (px * 6).toFixed(2) + "deg) translateY(-2px)";
          }});
          c.addEventListener("pointerleave", function () {{ c.style.transform = ""; }});
        }});
      }}

      // Once-per-session view counter beacon
      try {{
        var vKey = "fc-viewed-" + SLUG;
        if (!sessionStorage.getItem(vKey)) {{
          sessionStorage.setItem(vKey, "1");
          if (navigator.sendBeacon) navigator.sendBeacon("/api/view/" + encodeURIComponent(SLUG));
          else fetch("/api/view/" + encodeURIComponent(SLUG), {{ method: "POST", keepalive: true }}).catch(function () {{}});
        }}
      }} catch (_e) {{}}
    }})();
  </script>
</body>
</html>"""


def _render_not_found_html() -> str:
    return """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Portfolio Not Found — FolioCraft</title>
  <link rel="icon" type="image/svg+xml" href="/static/icon.svg" />
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#090d16;color:#f1f5f9;font-family:'Inter',system-ui,sans-serif;padding:24px;box-sizing:border-box;text-align:center;}
    .box{max-width:420px;background:#111827;border:1px solid rgba(148,163,184,0.2);border-radius:18px;padding:28px 24px;}
    h1{margin:0 0 8px;font-size:1.35rem;}
    p{margin:0 0 18px;color:#94a3b8;font-size:0.92rem;line-height:1.5;}
    a{display:inline-flex;align-items:center;justify-content:center;padding:11px 20px;border-radius:10px;background:#3b82f6;color:#fff;text-decoration:none;font-weight:600;font-size:0.9rem;}
  </style>
</head>
<body>
  <div class="box">
    <h1>Portfolio link not found</h1>
    <p>This link may be broken or incomplete. Ask the owner to share their updated short link from FolioCraft.</p>
    <a href="/">Create Your Portfolio</a>
  </div>
</body>
</html>"""


async def api_check_slug(request: Request) -> JSONResponse:
    raw = str(request.query_params.get("slug") or "")
    slug = sanitize_slug(raw)
    if not slug or len(slug) < 3:
        return JSONResponse({"slug": slug, "available": False, "reason": "Use at least 3 letters/numbers."})
    if not is_valid_slug(slug):
        return JSONResponse({"slug": slug, "available": False, "reason": "Reserved or invalid username."})
    taken = slug_exists(slug)
    return JSONResponse({
        "slug": slug,
        "available": not taken,
        "reason": "Already taken!" if taken else "Available!",
    })


async def api_publish(request: Request) -> JSONResponse:
    try:
        body = await request.json()
        portfolio = body.get("portfolio") if isinstance(body, dict) and "portfolio" in body else body
        custom_slug = str(body.get("custom_slug") or "") if isinstance(body, dict) else ""
        edit_pin = str(body.get("edit_pin") or "") if isinstance(body, dict) else ""
        update_slug = str(body.get("update_slug") or "") if isinstance(body, dict) else ""
        if not isinstance(portfolio, dict):
            return JSONResponse({"error": "Invalid portfolio payload."}, status_code=400)
        saved = save_portfolio(portfolio, custom_slug=custom_slug, edit_pin=edit_pin, update_slug=update_slug)
        slug = saved["id"]
        scheme = request.headers.get("x-forwarded-proto") or request.url.scheme or "https"
        host = request.headers.get("x-forwarded-host") or request.headers.get("host") or request.url.netloc
        short_url = f"{scheme}://{host}/p/{slug}"
        return JSONResponse({
            "id": slug,
            "url": short_url,
            "storage": saved["storage"],
            "updated": saved.get("updated", False),
            "has_pin": saved.get("has_pin", False),
        })
    except FileExistsError as exc:
        return JSONResponse({"error": str(exc)}, status_code=409)
    except PermissionError as exc:
        return JSONResponse({"error": str(exc)}, status_code=403)
    except ValueError as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)
    except Exception as exc:
        return JSONResponse({"error": f"Failed to publish link: {exc}"}, status_code=500)


async def api_get_portfolio(request: Request) -> JSONResponse:
    slug = str(request.path_params.get("slug") or "").strip().lower()
    if not is_valid_slug(slug):
        return JSONResponse({"error": "Invalid portfolio ID."}, status_code=400)
    data = load_portfolio(slug)
    if not data:
        return JSONResponse({"error": "Portfolio not found."}, status_code=404)
    return JSONResponse(data)


async def api_view_post(request: Request) -> JSONResponse:
    slug = str(request.path_params.get("slug") or "").strip().lower()
    if not is_valid_slug(slug):
        return JSONResponse({"error": "Invalid slug."}, status_code=400)
    return JSONResponse({"slug": slug, "views": increment_view(slug)})


async def api_views_get(request: Request) -> JSONResponse:
    slug = str(request.path_params.get("slug") or "").strip().lower()
    if not is_valid_slug(slug):
        return JSONResponse({"error": "Invalid slug."}, status_code=400)
    return JSONResponse({"slug": slug, "views": get_views(slug)})


async def api_contact_post(request: Request) -> JSONResponse:
    slug = str(request.path_params.get("slug") or "").strip().lower()
    try:
        body = await request.json()
        res = save_message(
            slug,
            str(body.get("name") or ""),
            str(body.get("email") or ""),
            str(body.get("message") or ""),
        )
        return JSONResponse(res)
    except FileNotFoundError as exc:
        return JSONResponse({"error": str(exc)}, status_code=404)
    except ValueError as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)
    except Exception as exc:
        return JSONResponse({"error": f"Could not send message: {exc}"}, status_code=500)


async def api_messages_post(request: Request) -> JSONResponse:
    slug = str(request.path_params.get("slug") or "").strip().lower()
    try:
        body = await request.json()
        msgs = list_messages(slug, str(body.get("edit_pin") or ""))
        return JSONResponse({"slug": slug, "messages": msgs})
    except PermissionError as exc:
        return JSONResponse({"error": str(exc)}, status_code=403)
    except ValueError as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)
    except Exception as exc:
        return JSONResponse({"error": f"Could not load messages: {exc}"}, status_code=500)


async def api_og_svg(request: Request) -> HTMLResponse:
    slug = str(request.path_params.get("slug") or "").strip().lower()
    if slug.endswith(".svg"):
        slug = slug[:-4]
    data = load_portfolio(slug) if is_valid_slug(slug) else None
    if not data:
        return HTMLResponse("Not found", status_code=404)
    return HTMLResponse(
        _render_og_svg(data),
        media_type="image/svg+xml",
        headers={"Cache-Control": "public, max-age=3600"},
    )


async def public_portfolio_page(request: Request) -> HTMLResponse:
    slug = str(request.path_params.get("slug") or "").strip().lower()
    if not is_valid_slug(slug):
        return HTMLResponse(_render_not_found_html(), status_code=404)
    data = load_portfolio(slug)
    if not data:
        return HTMLResponse(_render_not_found_html(), status_code=404)
    return HTMLResponse(
        _render_public_page_html(slug, data),
        status_code=200,
        headers={"Cache-Control": "public, max-age=60, s-maxage=300"},
    )


routes = [
    Route("/", homepage),
    Route("/about", about_page, methods=["GET"]),
    Route("/contact", contact_page, methods=["GET"]),
    Route("/privacy", privacy_page, methods=["GET"]),
    Route("/terms", terms_page, methods=["GET"]),
    Route("/p/{slug}", public_portfolio_page, methods=["GET"]),
    Route("/api/health", api_health, methods=["GET"]),
    Route("/api/sample", api_sample, methods=["GET"]),
    Route("/api/parse", api_parse, methods=["POST"]),
    Route("/api/analyze", api_analyze, methods=["POST"]),
    Route("/api/check-slug", api_check_slug, methods=["GET"]),
    Route("/api/publish", api_publish, methods=["POST"]),
    Route("/api/portfolio/{slug}", api_get_portfolio, methods=["GET"]),
    Route("/api/view/{slug}", api_view_post, methods=["POST"]),
    Route("/api/views/{slug}", api_views_get, methods=["GET"]),
    Route("/api/contact/{slug}", api_contact_post, methods=["POST"]),
    Route("/api/messages/{slug}", api_messages_post, methods=["POST"]),
    Route("/api/og/{slug}", api_og_svg, methods=["GET"]),
    Mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static"),
]

app = Starlette(debug=False, routes=routes)
