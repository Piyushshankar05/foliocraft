/* FolioCraft Portfolio Renderer — 4 Distinct Layouts x 6 Color Themes x 3 Font Styles + Profile Photo.
   Shared by Live Preview, Full-Screen Preview Modal, Public Share Link Viewer, and Standalone HTML Download. */
(function (global) {
  "use strict";

  const LAYOUTS = {
    split: { name: "Modern Split", desc: "Bold hero with photo on right" },
    sidebar: { name: "Sidebar Studio", desc: "Sticky profile sidebar + scroll" },
    centered: { name: "Centered Spotlight", desc: "Clean centered showcase" },
    bento: { name: "Developer Grid", desc: "Sharp tech grid & bento cards" },
  };

  const THEMES = {
    obsidian: {
      name: "Obsidian Blue",
      bg: "#090d16",
      surface: "#111827",
      surface2: "#172136",
      border: "rgba(148, 163, 184, 0.16)",
      text: "#f1f5f9",
      muted: "#94a3b8",
      accent: "#3b82f6",
      accent2: "#06b6d4",
      accentSoft: "rgba(59, 130, 246, 0.14)",
      badgeText: "#93c5fd",
      heroGlow: "radial-gradient(650px circle at 15% 0%, rgba(59,130,246,0.2), transparent 60%), radial-gradient(500px circle at 90% 10%, rgba(6,182,212,0.14), transparent 55%)",
    },
    violet: {
      name: "Violet Nebula",
      bg: "#0c0816",
      surface: "#151026",
      surface2: "#1e1736",
      border: "rgba(167, 139, 250, 0.18)",
      text: "#f5f3ff",
      muted: "#a89ec9",
      accent: "#8b5cf6",
      accent2: "#ec4899",
      accentSoft: "rgba(139, 92, 246, 0.16)",
      badgeText: "#c4b5fd",
      heroGlow: "radial-gradient(650px circle at 15% 0%, rgba(139,92,246,0.22), transparent 60%), radial-gradient(500px circle at 85% 12%, rgba(236,72,153,0.12), transparent 55%)",
    },
    emerald: {
      name: "Emerald Cyber",
      bg: "#06100c",
      surface: "#0b1a14",
      surface2: "#11261e",
      border: "rgba(16, 185, 129, 0.2)",
      text: "#ecfdf5",
      muted: "#94b5a7",
      accent: "#10b981",
      accent2: "#34d399",
      accentSoft: "rgba(16, 185, 129, 0.14)",
      badgeText: "#6ee7b7",
      heroGlow: "radial-gradient(650px circle at 12% 0%, rgba(16,185,129,0.18), transparent 60%)",
    },
    amber: {
      name: "Warm Amber",
      bg: "#120f0d",
      surface: "#1c1714",
      surface2: "#26201c",
      border: "rgba(245, 158, 11, 0.2)",
      text: "#fafaf9",
      muted: "#b5aba2",
      accent: "#f59e0b",
      accent2: "#fb923c",
      accentSoft: "rgba(245, 158, 11, 0.15)",
      badgeText: "#fcd34d",
      heroGlow: "radial-gradient(650px circle at 15% 0%, rgba(245,158,11,0.16), transparent 60%)",
    },
    rose: {
      name: "Crimson Slate",
      bg: "#100a0e",
      surface: "#1b1117",
      surface2: "#271822",
      border: "rgba(244, 63, 94, 0.2)",
      text: "#fff1f2",
      muted: "#bfa3b0",
      accent: "#f43f5e",
      accent2: "#fb7185",
      accentSoft: "rgba(244, 63, 94, 0.14)",
      badgeText: "#fda4af",
      heroGlow: "radial-gradient(650px circle at 15% 0%, rgba(244,63,94,0.16), transparent 60%)",
    },
    light: {
      name: "Minimal Light",
      bg: "#f8fafc",
      surface: "#ffffff",
      surface2: "#f1f5f9",
      border: "rgba(15, 23, 42, 0.12)",
      text: "#0f172a",
      muted: "#475569",
      accent: "#2563eb",
      accent2: "#0891b2",
      accentSoft: "rgba(37, 99, 235, 0.08)",
      badgeText: "#1d4ed8",
      heroGlow: "radial-gradient(650px circle at 10% 0%, rgba(37,99,235,0.07), transparent 60%)",
    },
  };

  const FONTS = {
    sans: {
      name: "Modern Sans",
      body: "'Inter', system-ui, -apple-system, sans-serif",
      display: "'Inter', system-ui, -apple-system, sans-serif",
      mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
    },
    serif: {
      name: "Editorial Serif",
      body: "'Inter', system-ui, -apple-system, sans-serif",
      display: "'Playfair Display', Georgia, 'Times New Roman', serif",
      mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
    },
    mono: {
      name: "Tech Mono",
      body: "'Inter', system-ui, -apple-system, sans-serif",
      display: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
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

  function sanitizeImageSrc(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(s)) {
      return s;
    }
    const lower = s.toLowerCase();
    if (lower.startsWith("https://") || lower.startsWith("http://")) {
      return s;
    }
    return "";
  }

  function initials(name) {
    const parts = String(name || "FC").trim().split(/\s+/).filter(Boolean);
    return ((parts[0] || "F")[0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
  }

  function shapeRadius(shape) {
    if (shape === "circle") return "50%";
    if (shape === "square") return "8px";
    return "24px";
  }

  function renderAvatarHtml(data, extraClass) {
    const imgSrc = sanitizeImageSrc(data.photo);
    const radius = shapeRadius(data.photoShape || "rounded");
    const cls = "pf-photo-box" + (extraClass ? " " + extraClass : "");
    if (imgSrc) {
      return `<div class="${cls}" style="border-radius:${radius};">
        <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(data.name || "Profile photo")}" style="border-radius:${radius};" />
      </div>`;
    }
    return `<div class="${cls} pf-photo-fallback" style="border-radius:${radius};">
      <span>${escapeHtml(initials(data.name))}</span>
    </div>`;
  }

  function getPortfolioCss(themeKey, fontKey, layoutKey, scopePrefix) {
    const t = THEMES[themeKey] || THEMES.obsidian;
    const f = FONTS[fontKey] || FONTS.sans;
    const s = scopePrefix ? scopePrefix + " " : "";
    const rootSel = scopePrefix || ":root";
    const isBento = layoutKey === "bento";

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
  --pf-font: ${f.body};
  --pf-display: ${f.display};
  --pf-mono: ${f.mono};
  display: block;
  background: var(--pf-bg);
  color: var(--pf-text);
  font-family: var(--pf-font);
  line-height: 1.6;
}
${s}* { box-sizing: border-box; }
${s}.pf-shell {
  min-height: 100%;
  color: var(--pf-text);
  background: ${t.heroGlow}, ${isBento ? "linear-gradient(var(--pf-border) 1px, transparent 1px), linear-gradient(90deg, var(--pf-border) 1px, transparent 1px)," : ""} var(--pf-bg);
  ${isBento ? "background-size: auto, 42px 42px, 42px 42px, auto;" : ""}
  padding-bottom: 56px;
}
${s}.pf-nav {
  position: sticky;
  top: 0;
  z-index: 12;
  backdrop-filter: blur(12px);
  background: color-mix(in srgb, var(--pf-bg) 82%, transparent);
  border-bottom: 1px solid var(--pf-border);
}
${s}.pf-nav-inner {
  max-width: 1060px;
  margin: 0 auto;
  padding: 13px 24px;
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
  font-size: 0.96rem;
  color: var(--pf-text);
  text-decoration: none;
}
${s}.pf-avatar-dot {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: linear-gradient(135deg, var(--pf-accent), var(--pf-accent-2));
  color: #fff;
  font-size: 0.78rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
}
${s}.pf-avatar-dot img { width: 100%; height: 100%; object-fit: cover; }
${s}.pf-nav-links { display: flex; gap: 16px; flex-wrap: wrap; }
${s}.pf-nav-links a {
  color: var(--pf-muted);
  text-decoration: none;
  font-size: 0.85rem;
  font-weight: 500;
  transition: color 0.15s ease;
}
${s}.pf-nav-links a:hover { color: var(--pf-text); }
${s}.pf-container { max-width: 1060px; margin: 0 auto; padding: 0 24px; }

/* Photo Box */
${s}.pf-photo-box {
  width: 220px;
  height: 220px;
  padding: 5px;
  background: linear-gradient(135deg, var(--pf-accent), var(--pf-accent-2));
  box-shadow: 0 20px 50px color-mix(in srgb, var(--pf-accent) 28%, transparent);
  flex-shrink: 0;
}
${s}.pf-photo-box img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  background: var(--pf-surface);
}
${s}.pf-photo-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-family: var(--pf-display);
  font-size: 3.4rem;
  font-weight: 800;
  letter-spacing: -0.04em;
}
${s}.pf-photo-sm { width: 140px; height: 140px; }
${s}.pf-photo-sm.pf-photo-fallback { font-size: 2.3rem; }
${s}.pf-photo-lg { width: 240px; height: 240px; }

/* Common Typography & Elements */
${s}.pf-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.77rem;
  font-family: var(--pf-mono);
  color: var(--pf-badge-text);
  background: var(--pf-accent-soft);
  border: 1px solid var(--pf-border);
  border-radius: 999px;
  padding: 5px 12px;
  margin-bottom: 16px;
}
${s}.pf-status-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--pf-accent-2); }
${s}.pf-name {
  margin: 0 0 8px;
  font-family: var(--pf-display);
  font-size: clamp(2rem, 4.4vw, 3.2rem);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.08;
}
${s}.pf-role {
  margin: 0 0 16px;
  font-size: clamp(1.02rem, 2vw, 1.3rem);
  font-weight: 600;
  color: var(--pf-accent-2);
}
${s}.pf-summary { margin: 0 0 22px; color: var(--pf-muted); font-size: 1rem; max-width: 640px; }
${s}.pf-meta-row { display: flex; flex-wrap: wrap; gap: 9px; margin-bottom: 22px; font-size: 0.85rem; }
${s}.pf-meta-chip {
  display: inline-flex; align-items: center; gap: 6px; padding: 6px 11px; border-radius: 9px;
  background: var(--pf-surface); border: 1px solid var(--pf-border); color: var(--pf-muted); text-decoration: none;
}
${s}.pf-meta-chip:hover { color: var(--pf-text); border-color: var(--pf-accent); }
${s}.pf-actions { display: flex; flex-wrap: wrap; gap: 11px; }
${s}.pf-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 42px; padding: 0 18px; border-radius: 10px; font-size: 0.9rem; font-weight: 600;
  text-decoration: none; border: 1px solid var(--pf-border); transition: transform 0.14s ease, border-color 0.14s ease;
}
${s}.pf-btn:hover { transform: translateY(-1px); }
${s}.pf-btn-primary { background: var(--pf-accent); color: #fff; border-color: transparent; }
${s}.pf-btn-ghost { background: var(--pf-surface); color: var(--pf-text); }
${s}.pf-btn-ghost:hover { border-color: var(--pf-accent); }

/* Stats Strip */
${s}.pf-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 26px;
}
${s}.pf-stat {
  background: var(--pf-surface);
  border: 1px solid var(--pf-border);
  border-radius: 12px;
  padding: 14px 16px;
  text-align: center;
}
${s}.pf-stat strong { display: block; font-size: 1.45rem; font-family: var(--pf-display); color: var(--pf-text); line-height: 1.15; }
${s}.pf-stat span { font-size: 0.78rem; color: var(--pf-muted); }

/* Sections & Cards */
${s}.pf-section { padding: 34px 0 6px; }
${s}.pf-section-title {
  margin: 0 0 16px;
  font-family: var(--pf-display);
  font-size: 1.28rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  display: flex;
  align-items: center;
  gap: 10px;
}
${s}.pf-section-title::after { content: ""; flex: 1; height: 1px; background: var(--pf-border); }
${s}.pf-skills { display: flex; flex-wrap: wrap; gap: 9px; }
${s}.pf-skill {
  padding: 6px 13px;
  border-radius: ${isBento ? "6px" : "999px"};
  ${isBento ? "font-family: var(--pf-mono); font-size: 0.8rem;" : "font-size: 0.85rem;"}
  background: var(--pf-surface);
  border: 1px solid var(--pf-border);
  color: var(--pf-text);
  font-weight: 500;
}
${s}.pf-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(255px, 1fr)); gap: 15px; }
${s}.pf-card {
  background: var(--pf-surface);
  border: 1px solid var(--pf-border);
  border-radius: ${isBento ? "10px" : "14px"};
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: border-color 0.16s ease, transform 0.16s ease;
}
${s}.pf-card:hover { border-color: var(--pf-accent); transform: translateY(-2px); }
${s}.pf-card-title { margin: 0; font-size: 1.04rem; font-weight: 700; color: var(--pf-text); }
${s}.pf-card-sub { color: var(--pf-accent-2); font-size: 0.8rem; font-family: var(--pf-mono); }
${s}.pf-card-desc { margin: 0; color: var(--pf-muted); font-size: 0.91rem; }
${s}.pf-link-out { margin-top: auto; color: var(--pf-badge-text); font-size: 0.85rem; font-weight: 600; text-decoration: none; }
${s}.pf-link-out:hover { text-decoration: underline; }
${s}.pf-timeline { display: flex; flex-direction: column; gap: 14px; }
${s}.pf-exp-card {
  background: var(--pf-surface);
  border: 1px solid var(--pf-border);
  border-left: 3px solid var(--pf-accent);
  border-radius: ${isBento ? "8px" : "12px"};
  padding: 18px 20px;
}
${s}.pf-exp-top { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px; margin-bottom: 6px; }
${s}.pf-exp-role { margin: 0; font-size: 1.02rem; font-weight: 700; }
${s}.pf-exp-company { color: var(--pf-accent-2); font-weight: 600; font-size: 0.9rem; }
${s}.pf-exp-period {
  font-family: var(--pf-mono); font-size: 0.76rem; color: var(--pf-muted);
  background: var(--pf-surface-2); padding: 3px 9px; border-radius: 999px;
}
${s}.pf-bullets { margin: 9px 0 0; padding-left: 18px; color: var(--pf-muted); font-size: 0.91rem; }
${s}.pf-bullets li { margin-bottom: 5px; }
${s}.pf-cert-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 11px; }
${s}.pf-cert { background: var(--pf-surface); border: 1px solid var(--pf-border); border-radius: 11px; padding: 13px 16px; font-size: 0.89rem; }
${s}.pf-contact-box {
  margin-top: 38px;
  background: var(--pf-surface);
  border: 1px solid var(--pf-border);
  border-radius: 16px;
  padding: 28px 24px;
  text-align: center;
}
${s}.pf-contact-box h3 { margin: 0 0 8px; font-family: var(--pf-display); font-size: 1.35rem; }
${s}.pf-contact-box p { margin: 0 0 20px; color: var(--pf-muted); }
${s}.pf-footer { text-align: center; color: var(--pf-muted); font-size: 0.8rem; margin-top: 28px; }

/* LAYOUT 1: Modern Split */
${s}.pf-hero-split {
  padding: 52px 0 24px;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 36px;
  align-items: center;
}

/* LAYOUT 2: Sidebar Studio */
${s}.pf-sidebar-layout {
  max-width: 1120px;
  margin: 0 auto;
  padding: 28px 24px 0;
  display: grid;
  grid-template-columns: 310px 1fr;
  gap: 30px;
  align-items: start;
}
${s}.pf-sidebar-card {
  position: sticky;
  top: 24px;
  background: var(--pf-surface);
  border: 1px solid var(--pf-border);
  border-radius: 20px;
  padding: 26px 22px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
${s}.pf-sidebar-card .pf-name { font-size: 1.65rem; margin: 4px 0 0; }
${s}.pf-sidebar-card .pf-role { font-size: 0.96rem; margin: 0; }
${s}.pf-sidebar-card .pf-summary { font-size: 0.88rem; margin: 0; text-align: center; }
${s}.pf-sidebar-card .pf-meta-row { justify-content: center; margin: 4px 0; }
${s}.pf-sidebar-card .pf-actions { justify-content: center; width: 100%; }
${s}.pf-sidebar-card .pf-btn { width: 100%; }
${s}.pf-sidebar-main .pf-section:first-child { padding-top: 0; }

/* LAYOUT 3: Centered Spotlight */
${s}.pf-hero-centered {
  padding: 52px 0 24px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
}
${s}.pf-hero-centered .pf-summary { margin-left: auto; margin-right: auto; }
${s}.pf-hero-centered .pf-meta-row,
${s}.pf-hero-centered .pf-actions { justify-content: center; }
${s}.pf-hero-centered .pf-photo-box { margin-bottom: 24px; }

/* LAYOUT 4: Developer Grid (Bento) */
${s}.pf-bento-hero {
  padding: 36px 0 10px;
  display: grid;
  grid-template-columns: 1fr 290px;
  gap: 16px;
}
${s}.pf-bento-panel {
  background: color-mix(in srgb, var(--pf-surface) 92%, transparent);
  border: 1px solid var(--pf-border);
  border-radius: 14px;
  padding: 26px;
}
${s}.pf-bento-profile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 14px;
}

@media (max-width: 820px) {
  ${s}.pf-hero-split,
  ${s}.pf-sidebar-layout,
  ${s}.pf-bento-hero {
    grid-template-columns: 1fr;
    text-align: center;
  }
  ${s}.pf-hero-split .pf-photo-box { margin: 0 auto; order: -1; }
  ${s}.pf-hero-split .pf-meta-row,
  ${s}.pf-hero-split .pf-actions { justify-content: center; }
  ${s}.pf-hero-split .pf-summary { margin-left: auto; margin-right: auto; }
  ${s}.pf-sidebar-card { position: static; }
  ${s}.pf-nav-links { display: none; }
  ${s}.pf-container, ${s}.pf-sidebar-layout { padding-left: 16px; padding-right: 16px; }
  ${s}.pf-stats { grid-template-columns: repeat(3, 1fr); gap: 8px; }
  ${s}.pf-stat strong { font-size: 1.2rem; }
}
`;
  }

  function renderSections(data) {
    const d = data || {};
    const skills = Array.isArray(d.skills) ? d.skills.filter(Boolean) : [];
    const experience = Array.isArray(d.experience) ? d.experience.filter((e) => e && (e.role || e.company)) : [];
    const projects = Array.isArray(d.projects) ? d.projects.filter((p) => p && p.name) : [];
    const education = Array.isArray(d.education) ? d.education.filter((e) => e && (e.degree || e.school)) : [];
    const certifications = Array.isArray(d.certifications) ? d.certifications.filter(Boolean) : [];

    const skillsHtml = skills.length
      ? `<section class="pf-section" id="pf-skills">
          <h2 class="pf-section-title">Skills &amp; Tools</h2>
          <div class="pf-skills">${skills.map((sk) => `<span class="pf-skill">${escapeHtml(sk)}</span>`).join("")}</div>
        </section>`
      : "";

    const expHtml = experience.length
      ? `<section class="pf-section" id="pf-experience">
          <h2 class="pf-section-title">Experience</h2>
          <div class="pf-timeline">${experience
            .map((exp) => {
              const b = Array.isArray(exp.highlights) ? exp.highlights.filter(Boolean) : [];
              return `<article class="pf-exp-card">
                <div class="pf-exp-top">
                  <div>
                    <h3 class="pf-exp-role">${escapeHtml(exp.role || "")}</h3>
                    ${exp.company ? `<div class="pf-exp-company">${escapeHtml(exp.company)}</div>` : ""}
                  </div>
                  ${exp.period ? `<span class="pf-exp-period">${escapeHtml(exp.period)}</span>` : ""}
                </div>
                ${b.length ? `<ul class="pf-bullets">${b.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>` : ""}
              </article>`;
            })
            .join("")}</div>
        </section>`
      : "";

    const projHtml = projects.length
      ? `<section class="pf-section" id="pf-projects">
          <h2 class="pf-section-title">Featured Projects</h2>
          <div class="pf-grid">${projects
            .map((proj) => {
              const link = sanitizeUrl(proj.link);
              return `<article class="pf-card">
                <h3 class="pf-card-title">${escapeHtml(proj.name || "")}</h3>
                ${proj.tech ? `<div class="pf-card-sub">${escapeHtml(proj.tech)}</div>` : ""}
                ${proj.description ? `<p class="pf-card-desc">${escapeHtml(proj.description)}</p>` : ""}
                ${link ? `<a class="pf-link-out" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">View Project &rarr;</a>` : ""}
              </article>`;
            })
            .join("")}</div>
        </section>`
      : "";

    const eduHtml = education.length
      ? `<section class="pf-section" id="pf-education">
          <h2 class="pf-section-title">Education</h2>
          <div class="pf-timeline">${education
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
            .join("")}</div>
        </section>`
      : "";

    const certHtml = certifications.length
      ? `<section class="pf-section" id="pf-certs">
          <h2 class="pf-section-title">Certifications &amp; Achievements</h2>
          <div class="pf-cert-list">${certifications.map((c) => `<div class="pf-cert">${escapeHtml(c)}</div>`).join("")}</div>
        </section>`
      : "";

    return skillsHtml + expHtml + projHtml + eduHtml + certHtml;
  }

  function renderPortfolioInner(data) {
    const d = data || {};
    const layout = LAYOUTS[d.layout] ? d.layout : "split";
    const name = escapeHtml(d.name || "Your Name");
    const role = escapeHtml(d.role || "Developer & Creator");
    const summary = escapeHtml(d.summary || "");
    const email = String(d.email || "").trim();
    const phone = String(d.phone || "").trim();
    const location = String(d.location || "").trim();
    const github = sanitizeUrl(d.github);
    const linkedin = sanitizeUrl(d.linkedin);
    const website = sanitizeUrl(d.website);
    const imgSrc = sanitizeImageSrc(d.photo);

    const skillsCount = (d.skills || []).filter(Boolean).length;
    const projCount = (d.projects || []).filter((p) => p && p.name).length;
    const expCount = (d.experience || []).filter((e) => e && (e.role || e.company)).length;

    const navLinks = [];
    if (skillsCount) navLinks.push('<a href="#pf-skills">Skills</a>');
    if (expCount) navLinks.push('<a href="#pf-experience">Experience</a>');
    if (projCount) navLinks.push('<a href="#pf-projects">Projects</a>');
    if ((d.education || []).length) navLinks.push('<a href="#pf-education">Education</a>');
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

    const navBrandDot = imgSrc
      ? `<span class="pf-avatar-dot"><img src="${escapeHtml(imgSrc)}" alt="" /></span>`
      : `<span class="pf-avatar-dot">${escapeHtml(initials(d.name))}</span>`;

    const statsHtml = `<div class="pf-stats">
      <div class="pf-stat"><strong>${projCount}</strong><span>Projects</span></div>
      <div class="pf-stat"><strong>${skillsCount}</strong><span>Skills</span></div>
      <div class="pf-stat"><strong>${expCount}</strong><span>Roles</span></div>
    </div>`;

    const contactBox = `<section class="pf-contact-box" id="pf-contact">
      <h3>Let&apos;s build something together</h3>
      <p>Open to internships, full-time roles, freelance projects, and collaborations.</p>
      <div class="pf-actions" style="justify-content:center;">${ctaButtons.join("")}</div>
    </section>
    <footer class="pf-footer">&copy; ${new Date().getFullYear()} ${name}</footer>`;

    const sectionsHtml = renderSections(d);

    const topNav = `<nav class="pf-nav">
      <div class="pf-nav-inner">
        <a class="pf-brand" href="#pf-top">${navBrandDot}<span>${name}</span></a>
        <div class="pf-nav-links">${navLinks.join("")}</div>
      </div>
    </nav>`;

    if (layout === "sidebar") {
      return `<div class="pf-shell" id="pf-top">
        <div class="pf-sidebar-layout">
          <aside class="pf-sidebar-card">
            ${renderAvatarHtml(d, "pf-photo-sm")}
            <h1 class="pf-name">${name}</h1>
            <p class="pf-role">${role}</p>
            ${summary ? `<p class="pf-summary">${summary}</p>` : ""}
            ${metaChips.length ? `<div class="pf-meta-row">${metaChips.join("")}</div>` : ""}
            ${statsHtml}
            ${ctaButtons.length ? `<div class="pf-actions">${ctaButtons.join("")}</div>` : ""}
          </aside>
          <main class="pf-sidebar-main">
            ${sectionsHtml}
            ${contactBox}
          </main>
        </div>
      </div>`;
    }

    if (layout === "centered") {
      return `<div class="pf-shell">
        ${topNav}
        <main class="pf-container" id="pf-top">
          <header class="pf-hero-centered">
            ${renderAvatarHtml(d, "pf-photo-sm")}
            <div class="pf-eyebrow"><span class="pf-status-dot"></span>Available for opportunities</div>
            <h1 class="pf-name">${name}</h1>
            <p class="pf-role">${role}</p>
            ${summary ? `<p class="pf-summary">${summary}</p>` : ""}
            ${metaChips.length ? `<div class="pf-meta-row">${metaChips.join("")}</div>` : ""}
            ${ctaButtons.length ? `<div class="pf-actions">${ctaButtons.join("")}</div>` : ""}
            ${statsHtml}
          </header>
          ${sectionsHtml}
          ${contactBox}
        </main>
      </div>`;
    }

    if (layout === "bento") {
      return `<div class="pf-shell">
        ${topNav}
        <main class="pf-container" id="pf-top">
          <header class="pf-bento-hero">
            <div class="pf-bento-panel">
              <div class="pf-eyebrow"><span class="pf-status-dot"></span>~/portfolio/ready</div>
              <h1 class="pf-name">${name}</h1>
              <p class="pf-role">${role}</p>
              ${summary ? `<p class="pf-summary">${summary}</p>` : ""}
              ${ctaButtons.length ? `<div class="pf-actions">${ctaButtons.join("")}</div>` : ""}
            </div>
            <div class="pf-bento-panel pf-bento-profile">
              ${renderAvatarHtml(d, "pf-photo-sm")}
              ${location ? `<span class="pf-meta-chip">${escapeHtml(location)}</span>` : ""}
              ${statsHtml}
            </div>
          </header>
          ${sectionsHtml}
          ${contactBox}
        </main>
      </div>`;
    }

    // Default: Modern Split
    return `<div class="pf-shell">
      ${topNav}
      <main class="pf-container" id="pf-top">
        <header class="pf-hero-split">
          <div>
            <div class="pf-eyebrow"><span class="pf-status-dot"></span>Available for opportunities</div>
            <h1 class="pf-name">${name}</h1>
            <p class="pf-role">${role}</p>
            ${summary ? `<p class="pf-summary">${summary}</p>` : ""}
            ${metaChips.length ? `<div class="pf-meta-row">${metaChips.join("")}</div>` : ""}
            ${ctaButtons.length ? `<div class="pf-actions">${ctaButtons.join("")}</div>` : ""}
            ${statsHtml}
          </div>
          ${renderAvatarHtml(d, "pf-photo-lg")}
        </header>
        ${sectionsHtml}
        ${contactBox}
      </main>
    </div>`;
  }

  function buildStandaloneHtml(data) {
    const themeKey = THEMES[data && data.theme] ? data.theme : "obsidian";
    const fontKey = FONTS[data && data.font] ? data.font : "sans";
    const layoutKey = LAYOUTS[data && data.layout] ? data.layout : "split";
    const title = escapeHtml(data && data.name ? data.name + " — Portfolio" : "Portfolio");
    const desc = escapeHtml((data && data.role) || "Personal Developer Portfolio");
    const css = getPortfolioCss(themeKey, fontKey, layoutKey, "");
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
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;700&family=Playfair+Display:wght@700;800&display=swap" rel="stylesheet" />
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
    LAYOUTS,
    THEMES,
    FONTS,
    escapeHtml,
    sanitizeUrl,
    sanitizeImageSrc,
    getPortfolioCss,
    renderPortfolioInner,
    buildStandaloneHtml,
  };
})(window);
