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
from src.storage import is_valid_slug, load_portfolio, save_portfolio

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


def _render_public_page_html(data: dict) -> str:
    name = str(data.get("name") or "Portfolio").strip() or "Portfolio"
    role = str(data.get("role") or "Personal Portfolio").strip() or "Personal Portfolio"
    summary = str(data.get("summary") or f"View {name}'s portfolio built with FolioCraft.").strip()
    desc = (summary[:155] + "...") if len(summary) > 158 else summary

    esc_title = html.escape(f"{name} — {role}", quote=True)
    esc_desc = html.escape(desc, quote=True)
    json_payload = _safe_json_for_script(data)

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
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content="{esc_title}" />
  <meta name="twitter:description" content="{esc_desc}" />
  <link rel="icon" type="image/svg+xml" href="/static/icon.svg" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;700&family=Playfair+Display:wght@700;800&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet" />
  <style id="publicPortfolioStyle"></style>
  <style>
    html,body{{margin:0;padding:0;min-height:100vh;}}
    .public-floating-bar{{position:fixed;bottom:16px;right:16px;z-index:60;display:flex;}}
    .pub-pill{{display:inline-flex;align-items:center;justify-content:center;padding:8px 14px;border-radius:999px;font-family:'Inter',system-ui,sans-serif;font-size:0.78rem;font-weight:700;text-decoration:none;background:rgba(15,23,42,0.82);color:#f1f5f9;border:1px solid rgba(148,163,184,0.3);backdrop-filter:blur(10px);box-shadow:0 8px 24px rgba(0,0,0,0.32);}}
    .pub-pill:hover{{border-color:rgba(59,130,246,0.7);}}
    @media print{{.public-floating-bar{{display:none !important;}}}}
  </style>
</head>
<body>
  <div id="publicPortfolioMount"></div>
  <div class="public-floating-bar">
    <a href="/" class="pub-pill">Built with FolioCraft</a>
  </div>
  <script id="fcPortfolioData" type="application/json">{json_payload}</script>
  <script src="/static/portfolio-renderer.js"></script>
  <script>
    (function () {{
      var raw = document.getElementById("fcPortfolioData");
      var data = JSON.parse(raw ? raw.textContent : "{{}}");
      var R = window.FolioRenderer;
      document.getElementById("publicPortfolioStyle").textContent = R.getPortfolioCss(data, "#publicPortfolioMount");
      document.getElementById("publicPortfolioMount").innerHTML = R.renderPortfolioInner(data, {{ interactive: false }});
      document.addEventListener("click", function (e) {{
        var link = e.target.closest('a[href^="#pf-"]');
        if (!link) return;
        var id = link.getAttribute("href").slice(1);
        var el = id ? document.getElementById(id) : null;
        if (el) {{
          e.preventDefault();
          el.scrollIntoView({{ behavior: "smooth", block: "start" }});
        }}
      }});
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


async def api_publish(request: Request) -> JSONResponse:
    try:
        body = await request.json()
        portfolio = body.get("portfolio") if isinstance(body, dict) and "portfolio" in body else body
        if not isinstance(portfolio, dict):
            return JSONResponse({"error": "Invalid portfolio payload."}, status_code=400)
        saved = save_portfolio(portfolio)
        slug = saved["id"]
        scheme = request.headers.get("x-forwarded-proto") or request.url.scheme or "https"
        host = request.headers.get("x-forwarded-host") or request.headers.get("host") or request.url.netloc
        short_url = f"{scheme}://{host}/p/{slug}"
        return JSONResponse({"id": slug, "url": short_url, "storage": saved["storage"]})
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


async def public_portfolio_page(request: Request) -> HTMLResponse:
    slug = str(request.path_params.get("slug") or "").strip().lower()
    if not is_valid_slug(slug):
        return HTMLResponse(_render_not_found_html(), status_code=404)
    data = load_portfolio(slug)
    if not data:
        return HTMLResponse(_render_not_found_html(), status_code=404)
    return HTMLResponse(
        _render_public_page_html(data),
        status_code=200,
        headers={"Cache-Control": "public, max-age=300, s-maxage=86400"},
    )


routes = [
    Route("/", homepage),
    Route("/p/{slug}", public_portfolio_page, methods=["GET"]),
    Route("/api/health", api_health, methods=["GET"]),
    Route("/api/sample", api_sample, methods=["GET"]),
    Route("/api/parse", api_parse, methods=["POST"]),
    Route("/api/analyze", api_analyze, methods=["POST"]),
    Route("/api/publish", api_publish, methods=["POST"]),
    Route("/api/portfolio/{slug}", api_get_portfolio, methods=["GET"]),
    Mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static"),
]

app = Starlette(debug=False, routes=routes)
