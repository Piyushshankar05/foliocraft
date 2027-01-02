"""Pytest tests for FolioCraft extractor, resume parser, ATS analyzer, and API."""

from __future__ import annotations

import io
import zipfile
from pathlib import Path

from starlette.testclient import TestClient

from server import app
from src.analyzer import analyze_resume, match_job_description
from src.extractor import extract_text_from_bytes
from src.parser import parse_resume

SAMPLE_PATH = Path(__file__).resolve().parent.parent / "data" / "sample_cv.txt"


def test_parse_sample_cv_extracts_all_sections() -> None:
    text = SAMPLE_PATH.read_text(encoding="utf-8")
    parsed = parse_resume(text)
    assert parsed["name"] == "Aarav Verma"
    assert parsed["email"] == "aarav.verma@example.com"
    assert "github.com" in parsed["github"]
    assert "linkedin.com" in parsed["linkedin"]
    assert len(parsed["skills"]) >= 10
    assert len(parsed["experience"]) >= 2
    assert len(parsed["projects"]) >= 3
    assert len(parsed["education"]) >= 1
    assert len(parsed["certifications"]) >= 2


def test_analyzer_scores_strong_sample_high() -> None:
    text = SAMPLE_PATH.read_text(encoding="utf-8")
    parsed = parse_resume(text)
    result = analyze_resume(text, parsed)
    assert result["score"] >= 80
    assert result["metrics_count"] >= 4
    assert len(result["breakdown"]) == 6


def test_analyzer_flags_weak_resume() -> None:
    weak_text = "Rahul\nResponsible for worked on tasks and helped with simple coding work."
    parsed = parse_resume(weak_text)
    result = analyze_resume(weak_text, parsed)
    assert result["score"] < 45
    assert "responsible for" in result["weak_phrases_found"]
    assert any("contact" in tip["title"].lower() for tip in result["tips"])


def test_job_description_matcher() -> None:
    text = SAMPLE_PATH.read_text(encoding="utf-8")
    jd = "Looking for a developer skilled in Python, FastAPI, SQL, Kubernetes, GraphQL, and Machine Learning."
    match = match_job_description(text, jd)
    assert match is not None
    assert "python" in match["matched_keywords"]
    assert "fastapi" in match["matched_keywords"]
    assert "kubernetes" in match["missing_keywords"]
    assert 0 <= match["match_score"] <= 100


def test_docx_extractor_reads_paragraphs() -> None:
    buf = io.BytesIO()
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        '<w:body>'
        '<w:p><w:r><w:t>Priya Sharma</w:t></w:r></w:p>'
        '<w:p><w:r><w:t>Backend Engineer | priya@example.com</w:t></w:r></w:p>'
        '<w:p><w:r><w:t>Skills: Python, Django, PostgreSQL, Docker</w:t></w:r></w:p>'
        '</w:body></w:document>'
    )
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("word/document.xml", xml)
    extracted = extract_text_from_bytes("cv.docx", buf.getvalue())
    assert "Priya Sharma" in extracted
    assert "priya@example.com" in extracted
    assert "Django" in extracted


def test_api_endpoints_end_to_end() -> None:
    client = TestClient(app)

    r_health = client.get("/api/health")
    assert r_health.status_code == 200
    assert r_health.json()["status"] == "ok"

    r_sample = client.get("/api/sample")
    assert r_sample.status_code == 200
    data = r_sample.json()
    assert data["portfolio"]["name"] == "Aarav Verma"
    assert data["analysis"]["score"] >= 80

    r_parse = client.post(
        "/api/parse",
        json={
            "text": SAMPLE_PATH.read_text(encoding="utf-8"),
            "job_description": "Hiring for Python, React, PostgreSQL, Docker, and Kubernetes experience.",
        },
    )
    assert r_parse.status_code == 200
    jd_match = r_parse.json()["analysis"]["jd_match"]
    assert jd_match is not None
    assert "python" in jd_match["matched_keywords"]

    r_home = client.get("/")
    assert r_home.status_code == 200
    assert "FolioCraft" in r_home.text


def test_short_link_publish_and_public_view(tmp_path: Path, monkeypatch) -> None:
    import src.storage as storage_mod

    monkeypatch.delenv("BLOB_READ_WRITE_TOKEN", raising=False)
    monkeypatch.setattr(storage_mod, "LOCAL_STORE_DIR", tmp_path)

    client = TestClient(app)
    sample = client.get("/api/sample").json()["portfolio"]
    sample["layout"] = "bento"
    sample["theme"] = "violet"

    pub = client.post("/api/publish", json={"portfolio": sample})
    assert pub.status_code == 200
    body = pub.json()
    slug = body["id"]
    assert "/p/" in body["url"]
    assert len(body["url"]) < 80

    # JSON fetch returns exact saved snapshot
    got = client.get(f"/api/portfolio/{slug}")
    assert got.status_code == 200
    assert got.json()["name"] == "Aarav Verma"
    assert got.json()["layout"] == "bento"

    # Public HTML page has zero editor chrome and OG tags
    page = client.get(f"/p/{slug}")
    assert page.status_code == 200
    assert "interactive: false" in page.text
    assert 'id="appChrome"' not in page.text
    assert "Aarav Verma" in page.text
    assert "og:title" in page.text
    assert "Built with FolioCraft" not in page.text
    assert "FolioCraft" not in page.text

    # Invalid/missing slugs handled safely
    assert client.get("/api/portfolio/..bad").status_code in (400, 404)
    assert client.get("/p/does-not-exist-123").status_code == 404


def test_custom_slug_pin_views_messages_and_og(tmp_path: Path, monkeypatch) -> None:
    import src.storage as storage_mod

    monkeypatch.delenv("BLOB_READ_WRITE_TOKEN", raising=False)
    monkeypatch.setattr(storage_mod, "LOCAL_STORE_DIR", tmp_path)

    client = TestClient(app)
    sample = client.get("/api/sample").json()["portfolio"]

    # Check slug availability
    chk1 = client.get("/api/check-slug?slug=piyush-dev")
    assert chk1.status_code == 200
    assert chk1.json()["available"] is True

    # Publish with custom slug + Edit PIN
    pub = client.post(
        "/api/publish",
        json={"portfolio": sample, "custom_slug": "piyush-dev", "edit_pin": "2468"},
    )
    assert pub.status_code == 200
    assert pub.json()["id"] == "piyush-dev"
    assert pub.json()["has_pin"] is True

    # Duplicate custom slug rejected
    dup = client.post("/api/publish", json={"portfolio": sample, "custom_slug": "piyush-dev"})
    assert dup.status_code == 409

    # Wrong PIN cannot update same link
    bad_upd = client.post(
        "/api/publish",
        json={"portfolio": sample, "update_slug": "piyush-dev", "edit_pin": "9999"},
    )
    assert bad_upd.status_code == 403

    # Correct PIN updates same link cleanly
    sample["role"] = "Senior AI Engineer"
    good_upd = client.post(
        "/api/publish",
        json={"portfolio": sample, "update_slug": "piyush-dev", "edit_pin": "2468"},
    )
    assert good_upd.status_code == 200
    assert good_upd.json()["updated"] is True
    assert client.get("/api/portfolio/piyush-dev").json()["role"] == "Senior AI Engineer"

    # View counter increments & persists
    assert client.get("/api/views/piyush-dev").json()["views"] == 0
    assert client.post("/api/view/piyush-dev").json()["views"] == 1
    assert client.post("/api/view/piyush-dev").json()["views"] == 2
    assert client.get("/api/views/piyush-dev").json()["views"] == 2

    # Visitor message + PIN-gated inbox
    msg = client.post(
        "/api/contact/piyush-dev",
        json={"name": "Recruiter", "email": "hr@company.com", "message": "Interested in your profile!"},
    )
    assert msg.status_code == 200 and msg.json()["ok"] is True
    assert client.post("/api/messages/piyush-dev", json={"edit_pin": "0000"}).status_code == 403
    inbox = client.post("/api/messages/piyush-dev", json={"edit_pin": "2468"})
    assert inbox.status_code == 200
    assert len(inbox.json()["messages"]) == 1
    assert inbox.json()["messages"][0]["email"] == "hr@company.com"

    # Dynamic OG SVG card + Smart bullet rewriter
    og = client.get("/api/og/piyush-dev.svg")
    assert og.status_code == 200 and "image/svg+xml" in og.headers["content-type"]
    assert "Aarav Verma" in og.text
    assert "Built with FolioCraft" not in og.text

    weak_cv = "Rahul\n- Responsible for managing daily backend deployments."
    weak_parsed = parse_resume(weak_cv)
    weak_analysis = analyze_resume(weak_cv, weak_parsed)
    assert len(weak_analysis["rewrite_suggestions"]) >= 1
    assert weak_analysis["rewrite_suggestions"][0]["suggested"].startswith("Led ")


def test_trust_and_legal_pages_served() -> None:
    client = TestClient(app)
    for route, heading in [
        ("/about", "About FolioCraft"),
        ("/contact", "Direct Channels"),
        ("/privacy", "Privacy Policy"),
        ("/terms", "Terms of Service"),
    ]:
        resp = client.get(route)
        assert resp.status_code == 200, f"{route} returned {resp.status_code}"
        assert heading in resp.text

