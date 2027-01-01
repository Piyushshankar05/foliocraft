/* Shared portfolio renderer for Live Preview, Public Share Link, and Standalone HTML Download. */
(function (global) {
  "use strict";

  const THEMES = {
    obsidian: {
      name: "Obsidian Dark",
      bg: "#090d16",
      surface: "#111827",
      surface2: "#162033",
      border: "rgba(148, 163, 184, 0.16)",
      text: "#f1f5f9",
      muted: "#94a3b8",
      accent: "#3b82f6",
      accent2: "#06b6d4",
      accentSoft: "rgba(59, 130, 246, 0.14)",
      badgeText: "#93c5fd",
      heroGlow: "radial-gradient(600px circle at 15% 0%, rgba(59,130,246,0.18), transparent 60%), radial-gradient(500px circle at 85% 10%, rgba(6,182,212,0.12), transparent 60%)",
      font: "'Inter', system-ui, -apple-system, sans-serif",
      mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
    },
    editorial: {
      name: "Minimal Light",
      bg: "#fafafa",
      surface: "#ffffff",
      surface2: "#f1f5f9",
      border: "rgba(15, 23, 42, 0.12)",
      text: "#0f172a",
      muted: "#475569",
      accent: "#111827",
      accent2: "#2563eb",
      accentSoft: "rgba(37, 99, 235, 0.08)",
      badgeText: "#1d4ed8",
      heroGlow: "radial-gradient(600px circle at 10% 0%, rgba(37,99,235,0.06), transparent 60%)",
      font: "'Inter', system-ui, -apple-system, sans-serif",
      mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
    },
    emerald: {
      name: "Terminal Emerald",
      bg: "#06100c",
      surface: "#0b1a14",
      surface2: "#11261e",
      border: "rgba(16, 185, 129, 0.2)",
      text: "#ecfdf5",
      muted: "#94b5a7",
      accent: "#10b981",
      accent2: "#34d399",
      accentSoft: "rgba(16, 185, 129, 0.13)",
      badgeText: "#6ee7b7",
      heroGlow: "radial-gradient(650px circle at 15% 0%, rgba(16,185,129,0.16), transparent 60%)",
      font: "'Inter', system-ui, -apple-system, sans-serif",
      mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
    },
    amber: {
      name: "Warm Graphite",
      bg: "#12100e",
      surface: "#1b1815",
      surface2: "#25211c",
      border: "rgba(245, 158, 11, 0.18)",
      text: "#fafaf9",
      muted: "#a8a29e",
      accent: "#f59e0b",
      accent2: "#fb923c",
      accentSoft: "rgba(245, 158, 11, 0.14)",
      badgeText: "#fcd34d",
      heroGlow: "radial-gradient(650px circle at 18% 0%, rgba(245,158,11,0.14), transparent 60%)",
      font: "'Inter', system-ui, -apple-system, sans-serif",
      mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
    },
  };

  function escapeHtml(val) {
    return String(val == null ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizeUrl(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    const lower = s.toLowerCase();
    if (lower.startsWith("http://") || lower.startsWith("https://") || lower.startsWith("mailto:") || lower.startsWith("tel:")) {
      return s;
    }
    if (s.includes(".") && !s.includes(" ") && !lower.startsWith("javascript:")) {
      return "https://" + s;
    }
    return "";
  }

  function initials(name) {
    const parts = String(name || "FC").trim().split(/\s+/).filter(Boolean);
    return ((parts[0] || "F")[0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
  }

  function getPortfolioCss(themeKey, scopePrefix) {
    const t = THEMES[themeKey] || THEMES.obsidian;
    const s = scopePrefix ? scopePrefix + " " : "";
    const rootSel = scopePrefix || ":root";
    return `
${rootSel} {
  --pf-bg: ${t.bg};
  --pf-surface: ${t.surface};
  --pf-surface-2: ${t.surface2};
  --pf-border: ${t.border};
  --pf-text: ${t.text};
  --pf-muted: ${t.muted};
  --pf-accent: ${t.accent};
  --pf-accent-2: ${t.accent2};
  --pf-accent-soft: ${t.accentSoft};
  --pf-badge-text: ${t.badgeText};
  --pf-font: ${t.font};
  --pf-mono: ${t.mono};
  background: var(--pf-bg);
  color: var(--pf-text);
  font-family: var(--pf-font);
  line-height: 1.6;
}
${s}* { box-sizing: border-box; }
${s}.pf-shell {
  min-height: 100%;
  background: ${t.heroGlow}, var(--pf-bg);
  color: var(--pf-text);
  padding-bottom: 56px;
}
${s}.pf-nav {
  position: sticky;
  top: 0;
  z-index: 10;
  backdrop-filter: blur(12px);
  background: color-mix(in srgb, var(--pf-bg) 82%, transparent);
  border-bottom: 1px solid var(--pf-border);
}
${s}.pf-nav-inner {
  max-width: 980px;
  margin: 0 auto;
  padding: 14px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
${s}.pf-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 700;
  font-size: 0.95rem;
  color: var(--pf-text);
  text-decoration: none;
}
${s}.pf-avatar-dot {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: linear-gradient(135deg, var(--pf-accent), var(--pf-accent-2));
  color: #ffffff;
  font-size: 0.78rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
${s}.pf-nav-links {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
}
${s}.pf-nav-links a {
  color: var(--pf-muted);
  text-decoration: none;
  font-size: 0.85rem;
  font-weight: 500;
  transition: color 0.15s ease;
}
${s}.pf-nav-links a:hover { color: var(--pf-text); }
${s}.pf-container {
  max-width: 980px;
  margin: 0 auto;
  padding: 0 24px;
}
${s}.pf-hero {
  padding: 58px 0 38px;
}
${s}.pf-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.78rem;
  font-family: var(--pf-mono);
  color: var(--pf-badge-text);
  background: var(--pf-accent-soft);
  border: 1px solid var(--pf-border);
  border-radius: 999px;
  padding: 5px 12px;
  margin-bottom: 18px;
}
${s}.pf-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pf-accent-2);
}
${s}.pf-name {
  margin: 0 0 8px;
  font-size: clamp(2rem, 4.6vw, 3.3rem);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.08;
}
${s}.pf-role {
  margin: 0 0 18px;
  font-size: clamp(1.05rem, 2.2vw, 1.35rem);
  font-weight: 500;
  color: var(--pf-accent-2);
}
${s}.pf-summary {
  max-width: 680px;
  margin: 0 0 24px;
  color: var(--pf-muted);
  font-size: 1.02rem;
}
${s}.pf-meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 24px;
  color: var(--pf-muted);
  font-size: 0.88rem;
}
${s}.pf-meta-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 9px;
  background: var(--pf-surface);
  border: 1px solid var(--pf-border);
  color: var(--pf-muted);
  text-decoration: none;
}
${s}.pf-meta-chip:hover { color: var(--pf-text); border-color: var(--pf-accent); }
${s}.pf-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
${s}.pf-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 42px;
  padding: 0 18px;
  border-radius: 10px;
  font-size: 0.9rem;
  font-weight: 600;
  text-decoration: none;
  border: 1px solid var(--pf-border);
  transition: transform 0.14s ease, border-color 0.14s ease;
}
${s}.pf-btn:hover { transform: translateY(-1px); }
${s}.pf-btn-primary {
  background: var(--pf-accent);
  color: #ffffff;
  border-color: transparent;
}
${s}.pf-btn-ghost {
  background: var(--pf-surface);
  color: var(--pf-text);
}
${s}.pf-btn-ghost:hover { border-color: var(--pf-accent); }
${s}.pf-section {
  padding: 34px 0 8px;
}
${s}.pf-section-title {
  margin: 0 0 18px;
  font-size: 1.25rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  display: flex;
  align-items: center;
  gap: 10px;
}
${s}.pf-section-title::after {
  content: "";
  flex: 1;
  height: 1px;
  background: var(--pf-border);
}
${s}.pf-skills {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
}
${s}.pf-skill {
  padding: 6px 13px;
  border-radius: 999px;
  background: var(--pf-surface);
  border: 1px solid var(--pf-border);
  color: var(--pf-text);
  font-size: 0.85rem;
  font-weight: 500;
}
${s}.pf-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
}
${s}.pf-card {
  background: var(--pf-surface);
  border: 1px solid var(--pf-border);
  border-radius: 14px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: border-color 0.16s ease, transform 0.16s ease;
}
${s}.pf-card:hover { border-color: var(--pf-accent); transform: translateY(-2px); }
${s}.pf-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
${s}.pf-card-title {
  margin: 0;
  font-size: 1.04rem;
  font-weight: 700;
  color: var(--pf-text);
}
${s}.pf-card-sub {
  color: var(--pf-accent-2);
  font-size: 0.84rem;
  font-family: var(--pf-mono);
}
${s}.pf-card-desc {
  margin: 0;
  color: var(--pf-muted);
  font-size: 0.91rem;
}
${s}.pf-link-out {
  margin-top: auto;
  color: var(--pf-badge-text);
  font-size: 0.85rem;
  font-weight: 600;
  text-decoration: none;
}
${s}.pf-link-out:hover { text-decoration: underline; }
${s}.pf-timeline {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
${s}.pf-exp-card {
  background: var(--pf-surface);
  border: 1px solid var(--pf-border);
  border-left: 3px solid var(--pf-accent);
  border-radius: 12px;
  padding: 18px 20px;
}
${s}.pf-exp-top {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 6px;
}
${s}.pf-exp-role { margin: 0; font-size: 1.02rem; font-weight: 700; }
${s}.pf-exp-company { color: var(--pf-accent-2); font-weight: 600; font-size: 0.9rem; }
${s}.pf-exp-period {
  font-family: var(--pf-mono);
  font-size: 0.78rem;
  color: var(--pf-muted);
  background: var(--pf-surface-2);
  padding: 3px 9px;
  border-radius: 999px;
}
${s}.pf-bullets {
  margin: 10px 0 0;
  padding-left: 18px;
  color: var(--pf-muted);
  font-size: 0.92rem;
}
${s}.pf-bullets li { margin-bottom: 5px; }
${s}.pf-cert-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 12px;
}
${s}.pf-cert {
  background: var(--pf-surface);
  border: 1px solid var(--pf-border);
  border-radius: 11px;
  padding: 13px 16px;
  font-size: 0.9rem;
  color: var(--pf-text);
}
${s}.pf-contact-box {
  margin-top: 40px;
  background: var(--pf-surface);
  border: 1px solid var(--pf-border);
  border-radius: 16px;
  padding: 28px 24px;
  text-align: center;
}
${s}.pf-contact-box h3 { margin: 0 0 8px; font-size: 1.35rem; }
${s}.pf-contact-box p { margin: 0 0 20px; color: var(--pf-muted); }
${s}.pf-footer {
  text-align: center;
  color: var(--pf-muted);
  font-size: 0.8rem;
  margin-top: 32px;
}
@media (max-width: 640px) {
  ${s}.pf-nav-inner { padding: 12px 16px; }
  ${s}.pf-nav-links { display: none; }
  ${s}.pf-container { padding: 0 16px; }
  ${s}.pf-hero { padding: 38px 0 26px; }
}
`;
  }

  function renderPortfolioInner(data) {
    const d = data || {};
    const name = escapeHtml(d.name || "Your Name");
    const role = escapeHtml(d.role || "Developer & Creator");
    const summary = escapeHtml(d.summary || "");
    const email = String(d.email || "").trim();
    const phone = String(d.phone || "").trim();
    const location = String(d.location || "").trim();
    const github = sanitizeUrl(d.github);
    const linkedin = sanitizeUrl(d.linkedin);
    const website = sanitizeUrl(d.website);

    const skills = Array.isArray(d.skills) ? d.skills.filter(Boolean) : [];
    const experience = Array.isArray(d.experience) ? d.experience.filter((e) => e && (e.role || e.company)) : [];
    const projects = Array.isArray(d.projects) ? d.projects.filter((p) => p && p.name) : [];
    const education = Array.isArray(d.education) ? d.education.filter((e) => e && (e.degree || e.school)) : [];
    const certifications = Array.isArray(d.certifications) ? d.certifications.filter(Boolean) : [];

    const navLinks = [];
    if (skills.length) navLinks.push('<a href="#pf-skills">Skills</a>');
    if (experience.length) navLinks.push('<a href="#pf-experience">Experience</a>');
    if (projects.length) navLinks.push('<a href="#pf-projects">Projects</a>');
    if (education.length) navLinks.push('<a href="#pf-education">Education</a>');
    navLinks.push('<a href="#pf-contact">Contact</a>');

    const metaChips = [];
    if (location) metaChips.push(`<span class="pf-meta-chip">${escapeHtml(location)}</span>`);
    if (email) metaChips.push(`<a class="pf-meta-chip" href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`);
    if (phone) metaChips.push(`<a class="pf-meta-chip" href="tel:${escapeHtml(phone.replace(/\s+/g, ""))}">${escapeHtml(phone)}</a>`);

    const ctaButtons = [];
    if (email) ctaButtons.push(`<a class="pf-btn pf-btn-primary" href="mailto:${escapeHtml(email)}">Contact Me</a>`);
    if (github) ctaButtons.push(`<a class="pf-btn pf-btn-ghost" href="${escapeHtml(github)}" target="_blank" rel="noopener noreferrer">GitHub</a>`);
    if (linkedin) ctaButtons.push(`<a class="pf-btn pf-btn-ghost" href="${escapeHtml(linkedin)}" target="_blank" rel="noopener noreferrer">LinkedIn</a>`);
    if (website) ctaButtons.push(`<a class="pf-btn pf-btn-ghost" href="${escapeHtml(website)}" target="_blank" rel="noopener noreferrer">Website</a>`);

    const skillsHtml = skills.length
      ? `<section class="pf-section" id="pf-skills">
          <h2 class="pf-section-title">Skills & Tools</h2>
          <div class="pf-skills">${skills.map((s) => `<span class="pf-skill">${escapeHtml(s)}</span>`).join("")}</div>
        </section>`
      : "";

    const expHtml = experience.length
      ? `<section class="pf-section" id="pf-experience">
          <h2 class="pf-section-title">Experience</h2>
          <div class="pf-timeline">
            ${experience
              .map((exp) => {
                const bullets = Array.isArray(exp.highlights) ? exp.highlights.filter(Boolean) : [];
                return `<article class="pf-exp-card">
                  <div class="pf-exp-top">
                    <div>
                      <h3 class="pf-exp-role">${escapeHtml(exp.role || "")}</h3>
                      ${exp.company ? `<div class="pf-exp-company">${escapeHtml(exp.company)}</div>` : ""}
                    </div>
                    ${exp.period ? `<span class="pf-exp-period">${escapeHtml(exp.period)}</span>` : ""}
                  </div>
                  ${bullets.length ? `<ul class="pf-bullets">${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>` : ""}
                </article>`;
              })
              .join("")}
          </div>
        </section>`
      : "";

    const projHtml = projects.length
      ? `<section class="pf-section" id="pf-projects">
          <h2 class="pf-section-title">Featured Projects</h2>
          <div class="pf-grid">
            ${projects
              .map((proj) => {
                const link = sanitizeUrl(proj.link);
                return `<article class="pf-card">
                  <div class="pf-card-head">
                    <h3 class="pf-card-title">${escapeHtml(proj.name || "")}</h3>
                  </div>
                  ${proj.tech ? `<div class="pf-card-sub">${escapeHtml(proj.tech)}</div>` : ""}
                  ${proj.description ? `<p class="pf-card-desc">${escapeHtml(proj.description)}</p>` : ""}
                  ${link ? `<a class="pf-link-out" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">View Project &rarr;</a>` : ""}
                </article>`;
              })
              .join("")}
          </div>
        </section>`
      : "";

    const eduHtml = education.length
      ? `<section class="pf-section" id="pf-education">
          <h2 class="pf-section-title">Education</h2>
          <div class="pf-timeline">
            ${education
              .map((edu) => `<article class="pf-exp-card">
                <div class="pf-exp-top">
                  <div>
                    <h3 class="pf-exp-role">${escapeHtml(edu.degree || "")}</h3>
                    ${edu.school ? `<div class="pf-exp-company">${escapeHtml(edu.school)}</div>` : ""}
                  </div>
                  ${edu.period ? `<span class="pf-exp-period">${escapeHtml(edu.period)}</span>` : ""}
                </div>
                ${edu.details ? `<p class="pf-card-desc" style="margin-top:8px;">${escapeHtml(edu.details)}</p>` : ""}
              </article>`)
              .join("")}
          </div>
        </section>`
      : "";

    const certHtml = certifications.length
      ? `<section class="pf-section" id="pf-certs">
          <h2 class="pf-section-title">Certifications & Achievements</h2>
          <div class="pf-cert-list">${certifications.map((c) => `<div class="pf-cert">${escapeHtml(c)}</div>`).join("")}</div>
        </section>`
      : "";

    return `<div class="pf-shell">
      <nav class="pf-nav">
        <div class="pf-nav-inner">
          <a class="pf-brand" href="#pf-top">
            <span class="pf-avatar-dot">${escapeHtml(initials(d.name))}</span>
            <span>${name}</span>
          </a>
          <div class="pf-nav-links">${navLinks.join("")}</div>
        </div>
      </nav>
      <main class="pf-container" id="pf-top">
        <header class="pf-hero">
          <div class="pf-eyebrow"><span class="pf-status-dot"></span>Available for opportunities</div>
          <h1 class="pf-name">${name}</h1>
          <p class="pf-role">${role}</p>
          ${summary ? `<p class="pf-summary">${summary}</p>` : ""}
          ${metaChips.length ? `<div class="pf-meta-row">${metaChips.join("")}</div>` : ""}
          ${ctaButtons.length ? `<div class="pf-actions">${ctaButtons.join("")}</div>` : ""}
        </header>
        ${skillsHtml}
        ${expHtml}
        ${projHtml}
        ${eduHtml}
        ${certHtml}
        <section class="pf-contact-box" id="pf-contact">
          <h3>Let&apos;s build something together</h3>
          <p>Open to internships, full-time roles, freelance projects, and collaborations.</p>
          <div class="pf-actions" style="justify-content:center;">${ctaButtons.join("")}</div>
        </section>
        <footer class="pf-footer">&copy; ${new Date().getFullYear()} ${name}</footer>
      </main>
    </div>`;
  }

  function buildStandaloneHtml(data) {
    const themeKey = THEMES[data && data.theme] ? data.theme : "obsidian";
    const title = escapeHtml((data && data.name ? data.name + " — Portfolio" : "Portfolio"));
    const desc = escapeHtml((data && data.role) || "Personal Developer Portfolio");
    const css = getPortfolioCss(themeKey, "");
    const body = renderPortfolioInner(data);
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <meta name="description" content="${desc}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
  <style>
    html, body { margin: 0; padding: 0; min-height: 100%; scroll-behavior: smooth; }
    ${css}
  </style>
</head>
<body>
${body}
</body>
</html>`;
  }

  global.FolioRenderer = {
    THEMES,
    escapeHtml,
    sanitizeUrl,
    getPortfolioCss,
    renderPortfolioInner,
    buildStandaloneHtml,
  };
})(window);
