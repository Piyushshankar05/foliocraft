"""ATS Resume Analyzer & Job Description Keyword Matcher (100% free, rule-based)."""

from __future__ import annotations

import re
from typing import Any

ACTION_VERBS = {
    "built", "created", "designed", "developed", "engineered", "implemented", "launched",
    "led", "managed", "optimized", "improved", "reduced", "increased", "automated",
    "deployed", "architected", "delivered", "streamlined", "analyzed", "trained",
    "researched", "scaled", "collaborated", "mentored", "integrated", "migrated",
    "refactored", "shipped", "accelerated", "transformed", "spearheaded", "achieved",
    "solved", "visualized", "tested", "maintained", "configured", "published",
}

WEAK_PHRASES = [
    "responsible for",
    "worked on",
    "helped with",
    "assisted in",
    "tasked with",
    "duties included",
    "familiar with",
    "tried to",
]

STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "your", "will", "have", "has",
    "are", "you", "our", "not", "but", "can", "all", "one", "more", "about", "into",
    "their", "they", "them", "been", "being", "than", "then", "also", "such", "other",
    "using", "use", "used", "work", "working", "team", "role", "position", "job",
    "years", "year", "experience", "strong", "good", "excellent", "ability", "skills",
    "required", "preferred", "plus", "including", "within", "across", "must", "should",
    "would", "could", "able", "looking", "seeking", "join", "company", "candidate",
    "responsibilities", "requirements", "qualifications", "benefits", "description",
    "who", "what", "when", "where", "how", "why", "per", "day", "time", "full", "part",
    "well", "new", "make", "like", "very", "high", "both", "any", "etc", "may", "need",
}

TECH_MULTI_KEYWORDS = [
    "machine learning", "deep learning", "data science", "data analysis", "natural language processing",
    "computer vision", "power bi", "google cloud", "rest api", "rest apis", "ci/cd", "full stack",
    "front end", "back end", "node.js", "next.js", "react.js", "scikit-learn", "spring boot",
    "unit testing", "system design", "version control", "object oriented", "agile",
]

METRIC_RE = re.compile(
    r"(?:\b\d+(?:\.\d+)?\s*(?:[%+]|(?:x|ms|s|sec|min|k|m|b|users|customers|requests|pages|models|projects|hours|days)\b)|\$\s*\d+[\d,]*|₹\s*\d+[\d,]*)",
    re.I,
)


def _extract_jd_keywords(jd_text: str) -> list[str]:
    low = jd_text.lower()
    found: list[str] = []
    seen: set[str] = set()

    for phrase in TECH_MULTI_KEYWORDS:
        if phrase in low and phrase not in seen:
            seen.add(phrase)
            found.append(phrase)

    tokens = re.findall(r"[a-zA-Z][a-zA-Z0-9+#.\-]{1,24}", low)
    freq: dict[str, int] = {}
    for tok in tokens:
        clean = tok.strip(".-")
        if len(clean) < 2 or clean in STOPWORDS or clean.isdigit():
            continue
        freq[clean] = freq.get(clean, 0) + 1

    # Prioritize repeated words + likely tech/domain terms
    ranked = sorted(
        freq.items(),
        key=lambda kv: (kv[1], 1 if any(c in kv[0] for c in "+#.") else 0, len(kv[0]) >= 5),
        reverse=True,
    )
    for word, _count in ranked:
        if word not in seen:
            seen.add(word)
            found.append(word)
        if len(found) >= 28:
            break
    return found


def match_job_description(resume_text: str, jd_text: str) -> dict[str, Any] | None:
    """Compare resume text against a job description and return keyword match details."""
    clean_jd = (jd_text or "").strip()
    if len(clean_jd) < 25:
        return None

    keywords = _extract_jd_keywords(clean_jd)
    if not keywords:
        return None

    res_low = resume_text.lower()
    matched: list[str] = []
    missing: list[str] = []
    for kw in keywords:
        pattern = r"(?<![a-z0-9])" + re.escape(kw) + r"(?![a-z0-9])"
        if re.search(pattern, res_low):
            matched.append(kw)
        else:
            missing.append(kw)

    score = round((len(matched) / len(keywords)) * 100)
    return {
        "match_score": score,
        "total_keywords": len(keywords),
        "matched_keywords": matched,
        "missing_keywords": missing,
    }


WEAK_REWRITE_MAP = [
    ("responsible for ", "Led "),
    ("worked on ", "Built "),
    ("helped with ", "Contributed to "),
    ("assisted in ", "Supported "),
    ("tasked with ", "Executed "),
    ("duties included ", "Delivered "),
    ("familiar with ", "Applied "),
    ("tried to ", "Streamlined "),
]


def _build_rewrite_suggestions(resume_text: str, parsed: dict[str, Any]) -> list[dict[str, str]]:
    """Suggest stronger action-verb + metric rewrites for weak resume bullets (AI-free)."""
    candidates: list[str] = []
    for exp in parsed.get("experience") or []:
        if isinstance(exp, dict):
            for h in exp.get("highlights") or []:
                if isinstance(h, str) and len(h.strip()) > 12:
                    candidates.append(h.strip())
    if not candidates:
        for line in (resume_text or "").splitlines():
            clean = line.strip("•-* \t")
            if len(clean) > 16:
                candidates.append(clean)

    suggestions: list[dict[str, str]] = []
    seen: set[str] = set()
    for bullet in candidates:
        low = bullet.lower()
        for weak, strong in WEAK_REWRITE_MAP:
            if weak in low:
                idx = low.index(weak)
                tail = bullet[idx + len(weak):].strip(" .")
                tail = re.sub(r"^(?:the|a|an)\s+", "", tail, flags=re.I) if strong == "Led " else tail
                has_metric = bool(METRIC_RE.search(bullet))
                suffix = "." if has_metric else ", improving efficiency by ~25% (replace with your real metric)."
                improved = f"{strong}{tail}{suffix}"
                key = bullet.lower()
                if key not in seen:
                    seen.add(key)
                    suggestions.append({
                        "original": bullet,
                        "weak_phrase": weak.strip(),
                        "suggested": improved,
                    })
                break
        if len(suggestions) >= 6:
            break
    return suggestions


def analyze_resume(resume_text: str, parsed: dict[str, Any], jd_text: str = "") -> dict[str, Any]:
    """Compute ATS readiness score (0-100), category breakdown, and actionable tips."""
    words = re.findall(r"\b\w+\b", resume_text)
    word_count = len(words)
    low_text = resume_text.lower()

    # 1. Contact Info (15 pts)
    contact_pts = 0
    contact_checks = []
    if parsed.get("email"):
        contact_pts += 5
        contact_checks.append({"label": "Email address", "ok": True})
    else:
        contact_checks.append({"label": "Email address", "ok": False})

    if parsed.get("phone"):
        contact_pts += 4
        contact_checks.append({"label": "Phone number", "ok": True})
    else:
        contact_checks.append({"label": "Phone number", "ok": False})

    if parsed.get("linkedin") or parsed.get("github") or parsed.get("website"):
        contact_pts += 4
        contact_checks.append({"label": "LinkedIn / GitHub / Website link", "ok": True})
    else:
        contact_checks.append({"label": "LinkedIn / GitHub / Website link", "ok": False})

    if parsed.get("location"):
        contact_pts += 2
        contact_checks.append({"label": "Location", "ok": True})
    else:
        contact_checks.append({"label": "Location", "ok": False})

    # 2. Core Sections (25 pts)
    detected = set(parsed.get("_detected_sections") or [])
    section_weights = {
        "summary": 4,
        "skills": 6,
        "experience": 6,
        "projects": 5,
        "education": 4,
    }
    section_pts = sum(w for sec, w in section_weights.items() if sec in detected)
    section_checks = [
        {"label": sec.title(), "ok": sec in detected}
        for sec in ("summary", "skills", "experience", "projects", "education", "certifications")
    ]

    # 3. Skills Density (15 pts)
    skill_count = len(parsed.get("skills") or [])
    if skill_count >= 10:
        skill_pts = 15
    elif skill_count >= 6:
        skill_pts = 11
    elif skill_count >= 3:
        skill_pts = 6
    else:
        skill_pts = 2

    # 4. Impact & Metrics (20 pts)
    metrics_found = METRIC_RE.findall(resume_text)
    metric_count = len(metrics_found)
    if metric_count >= 5:
        impact_pts = 20
    elif metric_count >= 3:
        impact_pts = 15
    elif metric_count >= 1:
        impact_pts = 9
    else:
        impact_pts = 2

    # 5. Action Verbs & Writing Quality (15 pts)
    found_verbs = sorted({v for v in ACTION_VERBS if re.search(rf"\b{v}\b", low_text)})
    weak_found = [phrase for phrase in WEAK_PHRASES if phrase in low_text]
    verb_score = min(15, len(found_verbs) * 2.5)
    verb_pts = max(0, round(verb_score - len(weak_found) * 2))

    # 6. Length & Readability (10 pts)
    if 220 <= word_count <= 750:
        length_pts = 10
        length_status = "Ideal (1-page friendly)"
    elif 120 <= word_count < 220 or 750 < word_count <= 1000:
        length_pts = 7
        length_status = "Slightly short" if word_count < 220 else "Slightly long"
    else:
        length_pts = 4
        length_status = "Too short — add more detail" if word_count < 120 else "Too long — trim to 1-2 pages"

    total_score = min(100, contact_pts + section_pts + skill_pts + impact_pts + verb_pts + length_pts)

    if total_score >= 82:
        grade = "Strong"
    elif total_score >= 65:
        grade = "Good"
    elif total_score >= 45:
        grade = "Needs Polish"
    else:
        grade = "Weak"

    tips: list[dict[str, str]] = []
    if not parsed.get("email") or not parsed.get("phone"):
        tips.append({
            "priority": "high",
            "title": "Add complete contact details",
            "detail": "Recruiters expect an email and phone number clearly at the top of your CV.",
        })
    if not (parsed.get("github") or parsed.get("linkedin")):
        tips.append({
            "priority": "medium",
            "title": "Add LinkedIn or GitHub links",
            "detail": "Adding profile links increases recruiter trust and makes your portfolio richer.",
        })
    for sec in ("summary", "skills", "projects", "education", "experience"):
        if sec not in detected:
            tips.append({
                "priority": "high" if sec in ("skills", "education") else "medium",
                "title": f"Add a clear '{sec.title()}' section",
                "detail": f"ATS parsers look for standard headings like '{sec.title()}' to organize your resume.",
            })
    if metric_count < 3:
        tips.append({
            "priority": "high",
            "title": "Quantify your achievements with numbers",
            "detail": f"Only {metric_count} metric(s) found. Add %, time saved, user counts, or scores (e.g., 'Reduced load time by 40%').",
        })
    if weak_found:
        tips.append({
            "priority": "medium",
            "title": "Replace weak phrases with action verbs",
            "detail": f"Found passive phrase(s): {', '.join(weak_found)}. Start bullets with verbs like Built, Designed, Optimized, Led.",
        })
    if skill_count < 6:
        tips.append({
            "priority": "medium",
            "title": "Expand your Skills section",
            "detail": f"Only {skill_count} skill(s) detected. Aim for 8–15 relevant tools, languages, or domain skills.",
        })
    if word_count < 220 or word_count > 750:
        tips.append({
            "priority": "low",
            "title": "Adjust resume length",
            "detail": f"Your CV has {word_count} words ({length_status}). Sweet spot for most roles is 250–700 words.",
        })

    if not tips:
        tips.append({
            "priority": "low",
            "title": "Great job! Fine-tune per job description",
            "detail": "Your CV is well-structured. Paste a target Job Description above to verify keyword alignment before applying.",
        })

    jd_match = match_job_description(resume_text, jd_text)

    return {
        "score": total_score,
        "grade": grade,
        "word_count": word_count,
        "length_status": length_status,
        "metrics_count": metric_count,
        "action_verbs_found": found_verbs[:12],
        "weak_phrases_found": weak_found,
        "breakdown": [
            {"label": "Contact Info", "score": contact_pts, "max": 15},
            {"label": "Core Sections", "score": section_pts, "max": 25},
            {"label": "Skills Density", "score": skill_pts, "max": 15},
            {"label": "Impact & Metrics", "score": impact_pts, "max": 20},
            {"label": "Action Verbs", "score": verb_pts, "max": 15},
            {"label": "Length & Clarity", "score": length_pts, "max": 10},
        ],
        "contact_checks": contact_checks,
        "section_checks": section_checks,
        "tips": tips[:8],
        "rewrite_suggestions": _build_rewrite_suggestions(resume_text, parsed),
        "jd_match": jd_match,
    }
