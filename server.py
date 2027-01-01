"""FolioCraft — Starlette API server for CV parsing, ATS analysis, and portfolio generation."""

from __future__ import annotations

from pathlib import Path

from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import FileResponse, JSONResponse
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from src.analyzer import analyze_resume
from src.extractor import MAX_TEXT_CHARS, extract_text_from_bytes
from src.parser import parse_resume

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


routes = [
    Route("/", homepage),
    Route("/api/health", api_health, methods=["GET"]),
    Route("/api/sample", api_sample, methods=["GET"]),
    Route("/api/parse", api_parse, methods=["POST"]),
    Route("/api/analyze", api_analyze, methods=["POST"]),
    Mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static"),
]

app = Starlette(debug=False, routes=routes)
