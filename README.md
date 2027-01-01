# FolioCraft — CV to Portfolio & ATS Analyzer

Turn any **CV / Resume (PDF, DOCX, TXT, MD, or pasted text)** into an **ATS Resume Report** and an **instant shareable portfolio website link** — 100% free, zero API keys, zero login, zero database.

## Features
- **Resume Upload & Parser** — Extracts Name, Headline, Summary, Contact, GitHub/LinkedIn/Website links, Skills, Experience, Projects, Education, and Certifications from `.pdf`, `.docx`, `.txt`, `.md`, or pasted text.
- **ATS Resume Analyzer** — Scores your resume `0–100` across Contact Info, Core Sections, Skills Density, Impact Metrics, Action Verbs, and Length/Readability, plus printable PDF report.
- **Job Description Keyword Matcher** — Paste any job description to see matched vs. missing keywords and match percentage.
- **Live Portfolio Builder (4 Themes)** — Edit every field live with Desktop & Mobile preview toggle across **Obsidian Dark** (default), **Minimal Light**, **Terminal Emerald**, and **Warm Graphite**.
- **Instant Shareable Portfolio Link (`/#p=...`)** — Compresses portfolio data with browser-native `gzip` + base64url right inside the URL hash. Anyone opening the link sees **only your clean full-screen portfolio website** (no editor or upload chrome).
- **One-Click Exports** — Copy share link, WhatsApp & LinkedIn share buttons, download standalone `.html` (self-contained for GitHub Pages / Netlify / Vercel), and download portfolio `.json`.
- **Browser Draft Auto-Save** — Keeps your latest edits locally in `localStorage`.

## Run Locally
```powershell
uv venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\uvicorn.exe server:app --reload --port 8080
```

## Run Tests
```powershell
.\.venv\Scripts\pytest.exe -v
```
