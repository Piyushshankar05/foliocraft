"""Rule-based CV parser that converts plain resume text into structured portfolio JSON."""

from __future__ import annotations

import re
from typing import Any

SECTION_PATTERNS: dict[str, list[str]] = {
    "summary": [
        r"summary",
        r"professional summary",
        r"career summary",
        r"objective",
        r"career objective",
        r"about",
        r"about me",
        r"profile",
        r"executive summary",
    ],
    "skills": [
        r"skills",
        r"technical skills",
        r"core competencies",
        r"competencies",
        r"technologies",
        r"tech stack",
        r"tools\s*(&|and)\s*technologies",
        r"key skills",
    ],
    "experience": [
        r"experience",
        r"work experience",
        r"professional experience",
        r"employment",
        r"employment history",
        r"career history",
        r"work history",
        r"internships?",
    ],
    "projects": [
        r"projects?",
        r"personal projects?",
        r"academic projects?",
        r"selected projects?",
        r"key projects?",
        r"open source",
    ],
    "education": [
        r"education",
        r"academic background",
        r"academics",
        r"qualifications",
        r"educational qualifications",
    ],
    "certifications": [
        r"certifications?",
        r"certificates?",
        r"licenses?\s*(&|and)\s*certifications?",
        r"courses?",
        r"awards?",
        r"achievements?",
        r"honors?\s*(&|and)\s*awards?",
    ],
}

SECTION_HEADER_MAP: list[tuple[str, re.Pattern[str]]] = [
    (
        section,
        re.compile(r"^\s*(?:#{1,4}\s*)?(?:" + "|".join(patterns) + r")\s*[:\-–—]?\s*$", re.I),
    )
    for section, patterns in SECTION_PATTERNS.items()
]

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(r"(?:\+?\d{1,3}[\s\-.]?)?(?:\(?\d{3,5}\)?[\s\-.]?)\d{3,4}[\s\-.]?\d{3,4}")
URL_RE = re.compile(r"(?:https?://)?(?:www\.)?(?:github\.com|linkedin\.com|[a-zA-Z0-9\-]+\.[a-zA-Z]{2,})(?:/[^\s|,;)]*)?", re.I)
DATE_RANGE_RE = re.compile(
    r"(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\b(?:19|20)\d{2}\b)"
    r"\s*(?:[-–—]|to)\s*"
    r"(?:Present|Current|Now|Ongoing|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\b(?:19|20)\d{2}\b)",
    re.I,
)
SINGLE_YEAR_RE = re.compile(r"\b(?:19|20)\d{2}\b")
BULLET_PREFIX_RE = re.compile(r"^\s*(?:[•●▪▸‣◦\-\*–—]|\d+[.)])\s+")


def _normalize_url(raw: str) -> str:
    clean = raw.strip().rstrip(".,;:)")
    if not clean.lower().startswith(("http://", "https://")):
        return f"https://{clean}"
    return clean


def _is_bullet(line: str) -> bool:
    return bool(BULLET_PREFIX_RE.match(line))


def _strip_bullet(line: str) -> str:
    return BULLET_PREFIX_RE.sub("", line).strip()


def _detect_section(line: str) -> str | None:
    stripped = line.strip()
    if not stripped or len(stripped) > 48:
        return None
    # Avoid matching full sentences
    if stripped.endswith(".") and len(stripped.split()) > 3:
        return None
    for section, pattern in SECTION_HEADER_MAP:
        if pattern.match(stripped):
            return section
    return None


def _extract_contact(header_lines: list[str], full_text: str) -> dict[str, str]:
    joined_header = "\n".join(header_lines)
    email_match = EMAIL_RE.search(joined_header) or EMAIL_RE.search(full_text)
    email = email_match.group(0) if email_match else ""

    # Avoid picking up date ranges or zip codes as phones
    phone = ""
    for candidate in PHONE_RE.findall(joined_header) or PHONE_RE.findall(full_text[:600]):
        digits = re.sub(r"\D", "", candidate)
        if 10 <= len(digits) <= 13:
            phone = candidate.strip()
            break

    github = ""
    linkedin = ""
    website = ""
    for match in URL_RE.findall(joined_header + "\n" + full_text[:1000]):
        low = match.lower()
        # Ignore emails mistaken for domains
        if "@" in match or low.endswith((".png", ".jpg", ".pdf", ".docx")):
            continue
        if email and low in email.lower():
            continue
        url = _normalize_url(match)
        if "github.com" in low and not github:
            github = url
        elif "linkedin.com" in low and not linkedin:
            linkedin = url
        elif not website and not any(skip in low for skip in ("gmail.com", "yahoo.com", "outlook.com", "hotmail.com")):
            website = url

    # Guess location (e.g. "Bengaluru, India" or "San Francisco, CA")
    location = ""
    for line in header_lines[:6]:
        if any(tok in line.lower() for tok in ("@", "http", "github.com", "linkedin.com")):
            # Try pipe/bullet-separated chunks
            for part in re.split(r"[|•·]", line):
                p = part.strip()
                if (
                    p
                    and "@" not in p
                    and "http" not in p.lower()
                    and not re.search(r"\d{5,}", p)
                    and re.match(r"^[A-Z][a-zA-Z .'-]+,\s*[A-Z][a-zA-Z .'-]+$", p)
                ):
                    location = p
                    break
        elif re.match(r"^[A-Z][a-zA-Z .'-]+,\s*[A-Z][a-zA-Z .'-]+$", line.strip()):
            location = line.strip()
        if location:
            break

    # Guess Name & Role from top clean lines
    name = ""
    role = ""
    skip_words = ("resume", "curriculum vitae", "cv", "page ")
    for raw in header_lines[:6]:
        line = re.sub(r"^#+\s*", "", raw).strip()
        if not line:
            continue
        low = line.lower()
        if any(w in low for w in skip_words):
            continue
        if EMAIL_RE.search(line) or "http" in low or "github.com" in low or "linkedin.com" in low:
            continue
        digits = re.sub(r"\D", "", line)
        if len(digits) >= 7:
            continue

        if not name:
            # Handle "Name | Role" on first line
            if "|" in line:
                parts = [p.strip() for p in line.split("|") if p.strip()]
                if parts:
                    name = parts[0]
                    if len(parts) > 1 and not role:
                        role = parts[1]
            elif len(line.split()) <= 5 and len(line) <= 45:
                name = line
        elif not role:
            if len(line) <= 85 and not _is_bullet(line):
                role = line
                break

    if not name:
        name = "Your Name"
    if not role:
        role = "Software Developer & Problem Solver"

    return {
        "name": name,
        "role": role,
        "email": email,
        "phone": phone,
        "location": location,
        "github": github,
        "linkedin": linkedin,
        "website": website,
    }


def _parse_skills(lines: list[str]) -> list[str]:
    skills: list[str] = []
    seen: set[str] = set()
    for line in lines:
        cleaned = _strip_bullet(line)
        if not cleaned:
            continue
        # Remove category prefix like "Languages: Python, JS"
        if ":" in cleaned:
            _, rest = cleaned.split(":", 1)
            if rest.strip():
                cleaned = rest.strip()
        parts = re.split(r"[,|•·;/]+", cleaned)
        for part in parts:
            skill = part.strip(" .-*()[]")
            if 1 <= len(skill) <= 40 and not skill.isdigit():
                key = skill.lower()
                if key not in seen:
                    seen.add(key)
                    skills.append(skill)
    return skills[:40]


def _extract_date_from_line(line: str) -> tuple[str, str]:
    match = DATE_RANGE_RE.search(line)
    if match:
        date_str = match.group(0).strip()
        rest = (line[: match.start()] + line[match.end() :]).strip(" |-–—•,()")
        return rest, date_str
    return line.strip(), ""


def _parse_experience(lines: list[str]) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    current: dict[str, Any] | None = None

    for raw in lines:
        line = raw.strip()
        if not line:
            continue
        if _is_bullet(line):
            bullet = _strip_bullet(line)
            if current is None:
                current = {"role": "Experience", "company": "", "period": "", "highlights": []}
            current["highlights"].append(bullet)
            continue

        rest, period = _extract_date_from_line(line)
        # Heuristic: new entry header if line contains date range, pipe separator, or short title while previous has bullets
        is_new_entry = bool(period) or ("|" in line) or (current is None) or (current and len(current["highlights"]) > 0 and len(line) <= 75)
        if is_new_entry and not line.endswith("."):
            if current:
                items.append(current)
            # Split "Role | Company" or "Role - Company" or "Role at Company"
            title = rest
            company = ""
            if "|" in rest:
                parts = [p.strip() for p in rest.split("|", 1)]
                title, company = parts[0], parts[1] if len(parts) > 1 else ""
            elif " at " in rest:
                parts = rest.split(" at ", 1)
                title, company = parts[0].strip(), parts[1].strip()
            elif re.search(r"\s[-–—]\s", rest):
                parts = re.split(r"\s[-–—]\s", rest, maxsplit=1)
                title, company = parts[0].strip(), parts[1].strip()
            current = {
                "role": title or "Role",
                "company": company,
                "period": period,
                "highlights": [],
            }
        else:
            if current is None:
                current = {"role": line[:60], "company": "", "period": "", "highlights": []}
            elif not current["company"] and not current["highlights"] and len(line) <= 65:
                sub_rest, sub_period = _extract_date_from_line(line)
                current["company"] = sub_rest
                if sub_period and not current["period"]:
                    current["period"] = sub_period
            else:
                current["highlights"].append(line)

    if current:
        items.append(current)
    return items[:10]


def _parse_projects(lines: list[str]) -> list[dict[str, Any]]:
    projects: list[dict[str, Any]] = []
    current: dict[str, Any] | None = None

    for raw in lines:
        line = raw.strip()
        if not line:
            continue
        if _is_bullet(line):
            bullet = _strip_bullet(line)
            if current is None:
                current = {"name": "Project", "tech": "", "link": "", "description": ""}
            if current["description"]:
                current["description"] += " " + bullet
            else:
                current["description"] = bullet
            continue

        url_match = URL_RE.search(line)
        link = _normalize_url(url_match.group(0)) if url_match else ""
        clean_line = URL_RE.sub("", line).strip(" |-–—()")

        starts_new = (
            current is None
            or bool(current["description"])
            or "|" in clean_line
            or bool(link)
            or (len(clean_line) <= 65 and not clean_line.endswith("."))
        )
        if starts_new and not clean_line.endswith("."):
            if current:
                projects.append(current)
            name = clean_line
            tech = ""
            if "|" in clean_line:
                parts = [p.strip() for p in clean_line.split("|", 1)]
                name, tech = parts[0], parts[1]
            elif re.search(r"\s[-–—]\s", clean_line):
                parts = re.split(r"\s[-–—]\s", clean_line, maxsplit=1)
                name, tech = parts[0].strip(), parts[1].strip()
            elif "(" in clean_line and clean_line.endswith(")"):
                m = re.match(r"^(.*?)\s*\(([^)]+)\)$", clean_line)
                if m:
                    name, tech = m.group(1).strip(), m.group(2).strip()
            current = {
                "name": name or "Project",
                "tech": tech,
                "link": link,
                "description": "",
            }
        else:
            if current is None:
                current = {"name": "Project", "tech": "", "link": link, "description": clean_line}
            else:
                if link and not current["link"]:
                    current["link"] = link
                if current["description"]:
                    current["description"] += " " + clean_line
                else:
                    current["description"] = clean_line

    if current:
        projects.append(current)
    return projects[:12]


def _parse_education(lines: list[str]) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    current: dict[str, Any] | None = None

    for raw in lines:
        line = _strip_bullet(raw.strip())
        if not line:
            continue
        rest, period = _extract_date_from_line(line)
        if not period:
            ym = SINGLE_YEAR_RE.search(line)
            if ym:
                period = ym.group(0)
                rest = (line[: ym.start()] + line[ym.end() :]).strip(" |-–—•,()")

        has_degree = bool(
            re.search(
                r"\b(b\.?tech|b\.?e\.?|b\.?sc|b\.?s\.?|m\.?tech|m\.?sc|m\.?s\.?|mba|bca|mca|ph\.?d|bachelor|master|diploma|high school|xii|12th|10th)\b",
                line,
                re.I,
            )
        )
        if current is None or has_degree or (period and current.get("school")):
            if current:
                items.append(current)
            degree = rest
            school = ""
            if "|" in rest:
                parts = [p.strip() for p in rest.split("|", 1)]
                degree, school = parts[0], parts[1]
            elif " - " in rest or " – " in rest:
                parts = re.split(r"\s[-–—]\s", rest, maxsplit=1)
                degree, school = parts[0].strip(), parts[1].strip()
            current = {"degree": degree or line, "school": school, "period": period, "details": ""}
        else:
            if not current["school"]:
                current["school"] = rest
                if period and not current["period"]:
                    current["period"] = period
            else:
                current["details"] = (current["details"] + " " + line).strip()

    if current:
        items.append(current)
    return items[:6]


def _parse_certifications(lines: list[str]) -> list[str]:
    certs: list[str] = []
    for raw in lines:
        line = _strip_bullet(raw.strip())
        if line and len(line) >= 4:
            certs.append(line)
    return certs[:12]


def parse_resume(text: str) -> dict[str, Any]:
    """Parse raw CV text into structured portfolio dictionary."""
    raw_lines = text.splitlines()
    header_lines: list[str] = []
    sections: dict[str, list[str]] = {
        "summary": [],
        "skills": [],
        "experience": [],
        "projects": [],
        "education": [],
        "certifications": [],
    }

    current_section: str | None = None
    for line in raw_lines:
        detected = _detect_section(line)
        if detected:
            current_section = detected
            continue
        if current_section is None:
            if line.strip():
                header_lines.append(line.strip())
        else:
            sections[current_section].append(line)

    contact = _extract_contact(header_lines, text)
    summary_text = " ".join(_strip_bullet(l.strip()) for l in sections["summary"] if l.strip()).strip()
    if not summary_text:
        # Fallback: take a longer non-contact header line if present
        extra = [
            l
            for l in header_lines[2:]
            if len(l) > 55 and "@" not in l and "http" not in l.lower()
        ]
        summary_text = " ".join(extra[:2]).strip()
    if not summary_text:
        summary_text = f"Passionate {contact['role']} focused on building reliable, user-friendly solutions."

    skills = _parse_skills(sections["skills"])
    experience = _parse_experience(sections["experience"])
    projects = _parse_projects(sections["projects"])
    education = _parse_education(sections["education"])
    certifications = _parse_certifications(sections["certifications"])

    return {
        "layout": "split",
        "theme": "obsidian",
        "font": "sans",
        "cardStyle": "elevated",
        "bgPattern": "glow",
        "spacing": "balanced",
        "customAccent": "",
        "photo": "",
        "photoShape": "rounded",
        "sectionOrder": ["skills", "experience", "projects", "education", "certifications"],
        "hiddenSections": [],
        "sectionTitles": {},
        "name": contact["name"],
        "role": contact["role"],
        "summary": summary_text,
        "email": contact["email"],
        "phone": contact["phone"],
        "location": contact["location"],
        "github": contact["github"],
        "linkedin": contact["linkedin"],
        "website": contact["website"],
        "skills": skills,
        "experience": experience,
        "projects": projects,
        "education": education,
        "certifications": certifications,
        "_detected_sections": [k for k, v in sections.items() if any(line.strip() for line in v)],
    }
