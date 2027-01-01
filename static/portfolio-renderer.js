/* FolioCraft Portfolio Renderer — 288 Ready-Made Templates (6 Layouts x 12 Themes x 4 Fonts)
   + Card Styles, Background Patterns, Custom Accent Color, Drag-and-Drop Section Ordering, Hide/Show, and Inline Editing. */
(function (global) {
  "use strict";

  const DEFAULT_ORDER = ["skills", "experience", "projects", "education", "certifications"];

  const DEFAULT_TITLES = {
    skills: "Skills & Tools",
    experience: "Experience",
    projects: "Featured Projects",
    education: "Education",
    certifications: "Certifications & Achievements",
  };

  const LAYOUTS = {
    split: { name: "Modern Split", short: "Split", tag: "Hero + right photo" },
    sidebar: { name: "Sidebar Studio", short: "Sidebar", tag: "Sticky profile sidebar" },
    centered: { name: "Centered Spotlight", short: "Centered", tag: "Minimal centered hero" },
    bento: { name: "Developer Grid", short: "Grid", tag: "Tech bento hero" },
    magazine: { name: "Editorial Banner", short: "Editorial", tag: "Bold top banner" },
    compact: { name: "Executive Card", short: "Executive", tag: "Framed profile header" },
  };

  const THEMES = {
    obsidian: { name: "Obsidian Blue", tone: "dark", bg: "#090d16", surface: "#111827", surface2: "#172136", border: "rgba(148,163,184,0.16)", text: "#f1f5f9", muted: "#94a3b8", accent: "#3b82f6", accent2: "#06b6d4" },
    violet: { name: "Violet Nebula", tone: "dark", bg: "#0c0816", surface: "#151026", surface2: "#1f1738", border: "rgba(167,139,250,0.2)", text: "#f5f3ff", muted: "#a89ec9", accent: "#8b5cf6", accent2: "#ec4899" },
    emerald: { name: "Emerald Cyber", tone: "dark", bg: "#06100c", surface: "#0b1a14", surface2: "#122920", border: "rgba(16,185,129,0.22)", text: "#ecfdf5", muted: "#94b5a7", accent: "#10b981", accent2: "#34d399" },
    amber: { name: "Warm Amber", tone: "dark", bg: "#120f0d", surface: "#1c1714", surface2: "#28211c", border: "rgba(245,158,11,0.22)", text: "#fafaf9", muted: "#b5aba2", accent: "#f59e0b", accent2: "#fb923c" },
    rose: { name: "Crimson Slate", tone: "dark", bg: "#100a0e", surface: "#1b1117", surface2: "#291924", border: "rgba(244,63,94,0.22)", text: "#fff1f2", muted: "#bfa3b0", accent: "#f43f5e", accent2: "#fb7185" },
    cyan: { name: "Arctic Cyan", tone: "dark", bg: "#071014", surface: "#0e1d24", surface2: "#142a34", border: "rgba(34,211,238,0.2)", text: "#ecfeff", muted: "#93b7c2", accent: "#06b6d4", accent2: "#38bdf8" },
    indigo: { name: "Royal Indigo", tone: "dark", bg: "#0a0c1c", surface: "#121530", surface2: "#1a1f45", border: "rgba(129,140,248,0.22)", text: "#eef2ff", muted: "#a5b4fc", accent: "#6366f1", accent2: "#a855f7" },
    slate: { name: "Nordic Charcoal", tone: "dark", bg: "#111317", surface: "#191c22", surface2: "#232730", border: "rgba(226,232,240,0.14)", text: "#f8fafc", muted: "#9ca3af", accent: "#e2e8f0", accent2: "#60a5fa" },
    forest: { name: "Sage Forest", tone: "dark", bg: "#0b110d", surface: "#131e17", surface2: "#1c2c22", border: "rgba(134,239,172,0.18)", text: "#f0fdf4", muted: "#9cb5a4", accent: "#22c55e", accent2: "#a3e635" },
    sunset: { name: "Coral Sunset", tone: "dark", bg: "#140b0e", surface: "#211218", surface2: "#301922", border: "rgba(251,113,133,0.22)", text: "#fff1f2", muted: "#c7a3ac", accent: "#fb7185", accent2: "#f97316" },
    light: { name: "Minimal Light", tone: "light", bg: "#f8fafc", surface: "#ffffff", surface2: "#f1f5f9", border: "rgba(15,23,42,0.12)", text: "#0f172a", muted: "#475569", accent: "#2563eb", accent2: "#0891b2" },
    paper: { name: "Cream Editorial", tone: "light", bg: "#f9f6f0", surface: "#fffdf9", surface2: "#f1ece1", border: "rgba(68,64,60,0.14)", text: "#1c1917", muted: "#57534e", accent: "#b45309", accent2: "#d97706" },
  };

  const FONTS = {
    sans: { name: "Modern Sans", body: "'Inter',system-ui,-apple-system,sans-serif", display: "'Inter',system-ui,-apple-system,sans-serif", mono: "'JetBrains Mono',ui-monospace,SFMono-Regular,monospace" },
    serif: { name: "Editorial Serif", body: "'Inter',system-ui,-apple-system,sans-serif", display: "'Playfair Display',Georgia,'Times New Roman',serif", mono: "'JetBrains Mono',ui-monospace,SFMono-Regular,monospace" },
    display: { name: "Space Grotesk", body: "'Inter',system-ui,-apple-system,sans-serif", display: "'Space Grotesk','Inter',system-ui,sans-serif", mono: "'JetBrains Mono',ui-monospace,SFMono-Regular,monospace" },
    mono: { name: "Tech Mono", body: "'Inter',system-ui,-apple-system,sans-serif", display: "'JetBrains Mono',ui-monospace,SFMono-Regular,monospace", mono: "'JetBrains Mono',ui-monospace,SFMono-Regular,monospace" },
  };

  const TEMPLATE_PREFIXES = [
    "Nova", "Aura", "Pulse", "Vertex", "Lumen", "Drift", "Slate", "Prism",
    "Echo", "Flux", "Zenith", "Orbit", "Craft", "Forge", "Verve", "Apex",
    "Vibe", "Core", "Metro", "Signal", "Linear", "Canvas", "Atlas", "Kinetix",
  ];

  // Build 6 * 12 * 4 = 288 unique, curated templates!
  function buildTemplateCatalog() {
    const list = [];
    let i = 0;
    Object.keys(LAYOUTS).forEach((layoutKey) => {
      Object.keys(THEMES).forEach((themeKey) => {
        Object.keys(FONTS).forEach((fontKey) => {
          const lay = LAYOUTS[layoutKey];
          const th = THEMES[themeKey];
          const fn = FONTS[fontKey];
          const prefix = TEMPLATE_PREFIXES[i % TEMPLATE_PREFIXES.length];
          const cardStyles = ["elevated", "glass", "outline", "sharp"];
          const bgPatterns = ["glow", "grid", "dots", "clean"];
          list.push({
            id: `${layoutKey}-${themeKey}-${fontKey}`,
            number: i + 1,
            name: `${prefix} ${lay.short}`,
            subtitle: `${th.name} · ${fn.name}`,
            layout: layoutKey,
            theme: themeKey,
            font: fontKey,
            tone: th.tone,
            cardStyle: cardStyles[i % 4],
            bgPattern: layoutKey === "bento" ? "grid" : bgPatterns[i % 4],
          });
          i++;
        });
      });
    });
    return list;
  }

  const TEMPLATES = buildTemplateCatalog();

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
    const l = s.toLowerCase();
    if (l.startsWith("http://") || l.startsWith("https://") || l.startsWith("mailto:") || l.startsWith("tel:")) return s;
    if (s.includes(".") && !s.includes(" ") && !l.startsWith("javascript:")) return "https://" + s;
    return "";
  }

  function sanitizeImageSrc(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(s)) return s;
    const l = s.toLowerCase();
    return l.startsWith("https://") || l.startsWith("http://") ? s : "";
  }

  function sanitizeHex(raw) {
    const s = String(raw || "").trim();
    return /^#[0-9a-fA-F]{6}$/.test(s) ? s : "";
  }

  function initials(name) {
    const p = String(name || "FC").trim().split(/\s+/).filter(Boolean);
    return ((p[0] || "F")[0] + (p[1] ? p[1][0] : "")).toUpperCase();
  }

  function shapeRadius(shape) {
    return shape === "circle" ? "50%" : shape === "square" ? "8px" : "24px";
  }

  function normalizeOrder(order) {
    const seen = new Set();
    const out = [];
    if (Array.isArray(order)) {
      order.forEach((k) => {
        if (DEFAULT_ORDER.includes(k) && !seen.has(k)) {
          seen.add(k);
          out.push(k);
        }
      });
    }
    DEFAULT_ORDER.forEach((k) => {
      if (!seen.has(k)) out.push(k);
    });
    return out;
  }

  function renderAvatarHtml(data, extraClass) {
    const src = sanitizeImageSrc(data.photo);
    const radius = shapeRadius(data.photoShape || "rounded");
    const cls = "pf-photo-box" + (extraClass ? " " + extraClass : "");
    if (src) {
      return `<div class="${cls}" style="border-radius:${radius};"><img src="${escapeHtml(src)}" alt="${escapeHtml(data.name || "Profile photo")}" style="border-radius:${radius};" /></div>`;
    }
    return `<div class="${cls} pf-photo-fallback" style="border-radius:${radius};"><span>${escapeHtml(initials(data.name))}</span></div>`;
  }

  function getPortfolioCss(dataOrTheme, scopePrefix, opts) {
    const cfg = typeof dataOrTheme === "string"
      ? { theme: dataOrTheme, font: (opts && opts.font) || "sans", layout: (opts && opts.layout) || "split" }
      : (dataOrTheme || {});

    const t = THEMES[cfg.theme] || THEMES.obsidian;
    const f = FONTS[cfg.font] || FONTS.sans;
    const layoutKey = LAYOUTS[cfg.layout] ? cfg.layout : "split";
    const cardStyle = cfg.cardStyle || "elevated";
    const bgPattern = cfg.bgPattern || (layoutKey === "bento" ? "grid" : "glow");
    const spacing = cfg.spacing || "balanced";
    const customAccent = sanitizeHex(cfg.customAccent);
    const accent = customAccent || t.accent;
    const accent2 = customAccent ? customAccent : t.accent2;
    const isLight = t.tone === "light";
    const accentSoft = `color-mix(in srgb, ${accent} 14%, transparent)`;
    const badgeText = isLight ? accent : `color-mix(in srgb, ${accent} 65%, #ffffff)`;

    const s = scopePrefix ? scopePrefix + " " : "";
    const rootSel = scopePrefix || ":root";

    const secPad = spacing === "compact" ? "20px" : spacing === "spacious" ? "48px" : "32px";
    const heroPad = spacing === "compact" ? "28px" : spacing === "spacious" ? "66px" : "46px";
    const cardRadius = cardStyle === "sharp" ? "4px" : "14px";
    const cardBg =
      cardStyle === "glass"
        ? `color-mix(in srgb, ${t.surface} 66%, transparent)`
        : cardStyle === "outline"
        ? "transparent"
        : t.surface;
    const cardExtra =
      cardStyle === "glass"
        ? "backdrop-filter: blur(12px);"
        : cardStyle === "elevated"
        ? (isLight ? "box-shadow: 0 8px 24px rgba(15,23,42,0.06);" : "box-shadow: 0 10px 30px rgba(0,0,0,0.28);")
        : "";
    const cardBorder = cardStyle === "outline" ? `color-mix(in srgb, ${accent} 38%, ${t.border})` : t.border;

    let bgStack = t.bg;
    let bgSize = "auto";
    if (bgPattern === "glow") {
      bgStack = `radial-gradient(650px circle at 15% 0%, color-mix(in srgb, ${accent} 22%, transparent), transparent 60%), radial-gradient(520px circle at 88% 10%, color-mix(in srgb, ${accent2} 14%, transparent), transparent 55%), ${t.bg}`;
    } else if (bgPattern === "grid") {
      bgStack = `radial-gradient(600px circle at 20% 0%, color-mix(in srgb, ${accent} 16%, transparent), transparent 55%), linear-gradient(${t.border} 1px, transparent 1px), linear-gradient(90deg, ${t.border} 1px, transparent 1px), ${t.bg}`;
      bgSize = "auto, 40px 40px, 40px 40px, auto";
    } else if (bgPattern === "dots") {
      bgStack = `radial-gradient(${t.border} 1.4px, transparent 1.4px), ${t.bg}`;
      bgSize = "22px 22px, auto";
    }

    return `
${rootSel} {
  --pf-bg: ${t.bg};
  --pf-surface: ${t.surface};
  --pf-surface-2: ${t.surface2};
  --pf-border: ${cardBorder};
  --pf-text: ${t.text};
  --pf-muted: ${t.muted};
  --pf-accent: ${accent};
  --pf-accent-2: ${accent2};
  --pf-accent-soft: ${accentSoft};
  --pf-badge-text: ${badgeText};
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
  background: ${bgStack};
  background-size: ${bgSize};
  padding-bottom: 56px;
}
${s}.pf-nav {
  position: sticky; top: 0; z-index: 12;
  backdrop-filter: blur(12px);
  background: color-mix(in srgb, var(--pf-bg) 82%, transparent);
  border-bottom: 1px solid var(--pf-border);
}
${s}.pf-nav-inner { max-width: 1060px; margin: 0 auto; padding: 13px 24px; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
${s}.pf-brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 0.96rem; color: var(--pf-text); text-decoration: none; }
${s}.pf-avatar-dot { width: 30px; height: 30px; border-radius: 9px; background: linear-gradient(135deg, var(--pf-accent), var(--pf-accent-2)); color: #fff; font-size: 0.78rem; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; overflow: hidden; flex-shrink: 0; }
${s}.pf-avatar-dot img { width: 100%; height: 100%; object-fit: cover; }
${s}.pf-nav-links { display: flex; gap: 16px; flex-wrap: wrap; }
${s}.pf-nav-links a { color: var(--pf-muted); text-decoration: none; font-size: 0.85rem; font-weight: 500; }
${s}.pf-nav-links a:hover { color: var(--pf-text); }
${s}.pf-container { max-width: 1060px; margin: 0 auto; padding: 0 24px; }

${s}.pf-photo-box { width: 220px; height: 220px; padding: 5px; background: linear-gradient(135deg, var(--pf-accent), var(--pf-accent-2)); box-shadow: 0 20px 50px color-mix(in srgb, var(--pf-accent) 28%, transparent); flex-shrink: 0; }
${s}.pf-photo-box img { width: 100%; height: 100%; object-fit: cover; display: block; background: var(--pf-surface); }
${s}.pf-photo-fallback { display: flex; align-items: center; justify-content: center; color: #fff; font-family: var(--pf-display); font-size: 3.4rem; font-weight: 800; letter-spacing: -0.04em; }
${s}.pf-photo-sm { width: 136px; height: 136px; }
${s}.pf-photo-sm.pf-photo-fallback { font-size: 2.2rem; }
${s}.pf-photo-lg { width: 236px; height: 236px; }

${s}.pf-eyebrow { display: inline-flex; align-items: center; gap: 8px; font-size: 0.77rem; font-family: var(--pf-mono); color: var(--pf-badge-text); background: var(--pf-accent-soft); border: 1px solid var(--pf-border); border-radius: 999px; padding: 5px 12px; margin-bottom: 16px; }
${s}.pf-status-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--pf-accent-2); }
${s}.pf-name { margin: 0 0 8px; font-family: var(--pf-display); font-size: clamp(2rem, 4.4vw, 3.2rem); font-weight: 800; letter-spacing: -0.03em; line-height: 1.08; }
${s}.pf-role { margin: 0 0 16px; font-size: clamp(1.02rem, 2vw, 1.3rem); font-weight: 600; color: var(--pf-accent-2); }
${s}.pf-summary { margin: 0 0 22px; color: var(--pf-muted); font-size: 1rem; max-width: 640px; }
${s}.pf-meta-row { display: flex; flex-wrap: wrap; gap: 9px; margin-bottom: 22px; font-size: 0.85rem; }
${s}.pf-meta-chip { display: inline-flex; align-items: center; gap: 6px; padding: 6px 11px; border-radius: ${cardStyle === "sharp" ? "4px" : "9px"}; background: ${cardBg}; border: 1px solid var(--pf-border); color: var(--pf-muted); text-decoration: none; ${cardExtra} }
${s}.pf-meta-chip:hover { color: var(--pf-text); border-color: var(--pf-accent); }
${s}.pf-actions { display: flex; flex-wrap: wrap; gap: 11px; }
${s}.pf-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 42px; padding: 0 18px; border-radius: ${cardStyle === "sharp" ? "4px" : "10px"}; font-size: 0.9rem; font-weight: 600; text-decoration: none; border: 1px solid var(--pf-border); transition: transform 0.14s ease; }
${s}.pf-btn:hover { transform: translateY(-1px); }
${s}.pf-btn-primary { background: var(--pf-accent); color: ${isLight || t.accent !== "#e2e8f0" ? "#ffffff" : "#090d16"}; border-color: transparent; }
${s}.pf-btn-ghost { background: ${cardBg}; color: var(--pf-text); ${cardExtra} }
${s}.pf-btn-ghost:hover { border-color: var(--pf-accent); }

${s}.pf-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 24px; }
${s}.pf-stat { background: ${cardBg}; border: 1px solid var(--pf-border); border-radius: ${cardRadius}; padding: 14px 16px; text-align: center; ${cardExtra} }
${s}.pf-stat strong { display: block; font-size: 1.4rem; font-family: var(--pf-display); color: var(--pf-text); line-height: 1.15; }
${s}.pf-stat span { font-size: 0.78rem; color: var(--pf-muted); }

${s}.pf-section { padding: ${secPad} 0 6px; position: relative; }
${s}.pf-section-title { margin: 0 0 16px; font-family: var(--pf-display); font-size: 1.28rem; font-weight: 700; letter-spacing: -0.02em; display: flex; align-items: center; gap: 10px; }
${s}.pf-section-title::after { content: ""; flex: 1; height: 1px; background: var(--pf-border); }
${s}.pf-skills { display: flex; flex-wrap: wrap; gap: 9px; }
${s}.pf-skill-groups { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
${s}.pf-skill-group { background: ${cardBg}; border: 1px solid var(--pf-border); border-radius: ${cardRadius}; padding: 14px 16px; ${cardExtra} }
${s}.pf-skill-group-title { font-family: var(--pf-mono); font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--pf-accent-2); margin: 0 0 10px; }
${s}.pf-skill { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: ${cardStyle === "sharp" || layoutKey === "bento" ? "5px" : "999px"}; background: var(--pf-surface-2); border: 1px solid var(--pf-border); color: var(--pf-text); font-size: 0.83rem; font-weight: 500; }
${s}.pf-skill::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--pf-accent); flex-shrink: 0; }
${s}.pf-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(265px, 1fr)); gap: 16px; }
${s}.pf-card { background: ${cardBg}; border: 1px solid var(--pf-border); border-radius: ${cardRadius}; padding: 18px; display: flex; flex-direction: column; gap: 10px; transition: border-color 0.16s ease, transform 0.16s ease; overflow: hidden; ${cardExtra} }
${s}.pf-card:hover { border-color: var(--pf-accent); transform: translateY(-2px); }
${s}.pf-proj-thumb { width: calc(100% + 36px); margin: -18px -18px 6px; aspect-ratio: 16 / 9; object-fit: cover; display: block; border-bottom: 1px solid var(--pf-border); background: var(--pf-surface-2); }
${s}.pf-card-title { margin: 0; font-size: 1.04rem; font-weight: 700; color: var(--pf-text); }
${s}.pf-card-sub { color: var(--pf-accent-2); font-size: 0.8rem; font-family: var(--pf-mono); }
${s}.pf-card-desc { margin: 0; color: var(--pf-muted); font-size: 0.91rem; }
${s}.pf-proj-links { margin-top: auto; display: flex; flex-wrap: wrap; gap: 10px; padding-top: 6px; }
${s}.pf-link-out { color: var(--pf-badge-text); font-size: 0.84rem; font-weight: 600; text-decoration: none; display: inline-flex; align-items: center; gap: 4px; }
${s}.pf-link-out:hover { text-decoration: underline; }
${s}.pf-link-demo { color: #10b981; }
${s}.pf-timeline { display: flex; flex-direction: column; gap: 14px; }
${s}.pf-exp-card { background: ${cardBg}; border: 1px solid var(--pf-border); border-left: 3px solid var(--pf-accent); border-radius: ${cardRadius}; padding: 18px 20px; ${cardExtra} }
${s}.pf-exp-top { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px; margin-bottom: 6px; }
${s}.pf-exp-role { margin: 0; font-size: 1.02rem; font-weight: 700; }
${s}.pf-exp-company { color: var(--pf-accent-2); font-weight: 600; font-size: 0.9rem; }
${s}.pf-exp-period { font-family: var(--pf-mono); font-size: 0.76rem; color: var(--pf-muted); background: var(--pf-surface-2); padding: 3px 9px; border-radius: 999px; }
${s}.pf-bullets { margin: 9px 0 0; padding-left: 18px; color: var(--pf-muted); font-size: 0.91rem; }
${s}.pf-bullets li { margin-bottom: 5px; }
${s}.pf-cert-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 11px; }
${s}.pf-cert { background: ${cardBg}; border: 1px solid var(--pf-border); border-radius: ${cardRadius}; padding: 13px 16px; font-size: 0.89rem; ${cardExtra} }
${s}.pf-contact-box { margin-top: 38px; background: ${cardBg}; border: 1px solid var(--pf-border); border-radius: ${cardRadius}; padding: 28px 24px; text-align: center; ${cardExtra} }
${s}.pf-contact-box h3 { margin: 0 0 8px; font-family: var(--pf-display); font-size: 1.35rem; }
${s}.pf-contact-box p { margin: 0 0 20px; color: var(--pf-muted); }
${s}.pf-footer { text-align: center; color: var(--pf-muted); font-size: 0.8rem; margin-top: 28px; }

/* 6 Distinct Layouts */
${s}.pf-hero-split { padding: ${heroPad} 0 20px; display: grid; grid-template-columns: 1fr auto; gap: 36px; align-items: center; }
${s}.pf-sidebar-layout { max-width: 1120px; margin: 0 auto; padding: 28px 24px 0; display: grid; grid-template-columns: 310px 1fr; gap: 30px; align-items: start; }
${s}.pf-sidebar-card { position: sticky; top: 24px; background: ${cardBg}; border: 1px solid var(--pf-border); border-radius: ${cardRadius}; padding: 26px 22px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 12px; ${cardExtra} }
${s}.pf-sidebar-card .pf-name { font-size: 1.65rem; margin: 4px 0 0; }
${s}.pf-sidebar-card .pf-role { font-size: 0.96rem; margin: 0; }
${s}.pf-sidebar-card .pf-summary { font-size: 0.88rem; margin: 0; text-align: center; }
${s}.pf-sidebar-card .pf-meta-row { justify-content: center; margin: 4px 0; }
${s}.pf-sidebar-card .pf-actions { justify-content: center; width: 100%; }
${s}.pf-sidebar-card .pf-btn { width: 100%; }
${s}.pf-sidebar-main .pf-section:first-child { padding-top: 0; }

${s}.pf-hero-centered { padding: ${heroPad} 0 20px; text-align: center; display: flex; flex-direction: column; align-items: center; }
${s}.pf-hero-centered .pf-summary { margin-left: auto; margin-right: auto; }
${s}.pf-hero-centered .pf-meta-row, ${s}.pf-hero-centered .pf-actions { justify-content: center; }
${s}.pf-hero-centered .pf-photo-box { margin-bottom: 22px; }

${s}.pf-bento-hero { padding: 34px 0 10px; display: grid; grid-template-columns: 1fr 290px; gap: 16px; }
${s}.pf-bento-panel { background: ${cardBg}; border: 1px solid var(--pf-border); border-radius: ${cardRadius}; padding: 26px; ${cardExtra} }
${s}.pf-bento-profile { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 14px; }

${s}.pf-mag-banner { background: linear-gradient(125deg, color-mix(in srgb, var(--pf-accent) 28%, var(--pf-surface)), color-mix(in srgb, var(--pf-accent-2) 18%, var(--pf-bg))); border-bottom: 1px solid var(--pf-border); padding: ${heroPad} 24px 36px; }
${s}.pf-mag-inner { max-width: 1060px; margin: 0 auto; display: flex; align-items: flex-end; gap: 28px; flex-wrap: wrap; }
${s}.pf-mag-inner .pf-name { font-size: clamp(2.2rem, 5vw, 3.8rem); }

${s}.pf-exec-card { margin-top: 28px; background: ${cardBg}; border: 1px solid var(--pf-border); border-top: 4px solid var(--pf-accent); border-radius: ${cardRadius}; padding: 28px; display: grid; grid-template-columns: auto 1fr; gap: 26px; align-items: center; ${cardExtra} }

/* Interactive Drag-and-Drop & Inline Edit Mode (Preview ONLY) */
${s}.pf-draggable-section {
  border: 1.5px dashed transparent;
  border-radius: 14px;
  padding: 12px 14px 16px;
  margin: 10px -14px 0;
  transition: border-color 0.15s ease, background 0.15s ease;
}
${s}.pf-draggable-section:hover {
  border-color: color-mix(in srgb, var(--pf-accent) 55%, transparent);
  background: color-mix(in srgb, var(--pf-accent) 5%, transparent);
}
${s}.pf-draggable-section.pf-dragging { opacity: 0.45; }
${s}.pf-draggable-section.pf-drop-target {
  border-color: var(--pf-accent);
  background: color-mix(in srgb, var(--pf-accent) 12%, transparent);
}
${s}.pf-sec-toolbar {
  display: flex; align-items: center; justify-content: flex-end; gap: 6px;
  margin-bottom: 6px; opacity: 0.88;
}
${s}.pf-drag-handle, ${s}.pf-sec-act {
  background: var(--pf-surface);
  color: var(--pf-text);
  border: 1px solid var(--pf-border);
  border-radius: 7px;
  font-family: var(--pf-font);
  font-size: 0.72rem;
  font-weight: 700;
  padding: 3px 8px;
  cursor: pointer;
  user-select: none;
}
${s}.pf-drag-handle { cursor: grab; color: var(--pf-badge-text); border-color: color-mix(in srgb, var(--pf-accent) 45%, transparent); }
${s}.pf-drag-handle:active { cursor: grabbing; }
${s}.pf-sec-act:hover { border-color: var(--pf-accent); }
${s}[contenteditable="true"] {
  outline: none;
  border-radius: 6px;
  transition: box-shadow 0.15s ease;
  cursor: text;
}
${s}[contenteditable="true"]:hover { box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--pf-accent) 45%, transparent); }
${s}[contenteditable="true"]:focus { box-shadow: 0 0 0 2px var(--pf-accent); }

@media (max-width: 820px) {
  ${s}.pf-hero-split, ${s}.pf-sidebar-layout, ${s}.pf-bento-hero, ${s}.pf-exec-card { grid-template-columns: 1fr; text-align: center; }
  ${s}.pf-hero-split .pf-photo-box { margin: 0 auto; order: -1; }
  ${s}.pf-exec-card .pf-photo-box { margin: 0 auto; }
  ${s}.pf-mag-inner { justify-content: center; text-align: center; }
  ${s}.pf-hero-split .pf-meta-row, ${s}.pf-hero-split .pf-actions,
  ${s}.pf-exec-card .pf-meta-row, ${s}.pf-exec-card .pf-actions,
  ${s}.pf-mag-inner .pf-actions { justify-content: center; }
  ${s}.pf-hero-split .pf-summary, ${s}.pf-exec-card .pf-summary { margin-left: auto; margin-right: auto; }
  ${s}.pf-sidebar-card { position: static; }
  ${s}.pf-nav-links { display: none; }
  ${s}.pf-container, ${s}.pf-sidebar-layout { padding-left: 16px; padding-right: 16px; }
  ${s}.pf-stats { grid-template-columns: repeat(3, 1fr); gap: 8px; }
  ${s}.pf-stat strong { font-size: 1.2rem; }
}
`;
  }

  function renderSectionBlock(key, d, interactive) {
    const titles = Object.assign({}, DEFAULT_TITLES, d.sectionTitles || {});
    const title = escapeHtml(titles[key] || DEFAULT_TITLES[key] || key);
    const editAttr = interactive ? ` contenteditable="true" data-inline-title="${key}" title="Click to rename section"` : "";

    let body = "";
    if (key === "skills") {
      const skills = (d.skills || []).filter(Boolean);
      if (!skills.length) return "";
      const cats = [
        { name: "Frontend & UI", re: /\b(html|css|sass|tailwind|bootstrap|react|next\.?js|vue|angular|svelte|javascript|typescript|ui|ux|figma|redux|vite|jquery)\b/i },
        { name: "Backend & APIs", re: /\b(python|node\.?js|express|fastapi|django|flask|starlette|java|spring|go|golang|rust|php|laravel|c#|dotnet|graphql|rest|api|sql|postgres|postgresql|mysql|mongodb|redis|sqlite|prisma)\b/i },
        { name: "AI / Data Science", re: /\b(ml|ai|machine learning|deep learning|data|pandas|numpy|scikit|sklearn|pytorch|tensorflow|nlp|llm|opencv|power bi|tableau|excel|spark|statistics|matplotlib|seaborn|keras)\b/i },
        { name: "Cloud & Tools", re: /\b(git|github|gitlab|docker|kubernetes|aws|azure|gcp|google cloud|vercel|netlify|linux|bash|ci\/cd|jenkins|terraform|jira|postman|firebase|supabase)\b/i },
      ];
      const buckets = {};
      skills.forEach((sk) => {
        const hit = cats.find((c) => c.re.test(sk));
        const g = hit ? hit.name : "Core Skills";
        if (!buckets[g]) buckets[g] = [];
        buckets[g].push(sk);
      });
      const groupKeys = Object.keys(buckets);
      if (groupKeys.length >= 2) {
        body = `<div class="pf-skill-groups">${groupKeys.map((gk) => `<div class="pf-skill-group"><div class="pf-skill-group-title">${escapeHtml(gk)}</div><div class="pf-skills">${buckets[gk].map((sk) => `<span class="pf-skill">${escapeHtml(sk)}</span>`).join("")}</div></div>`).join("")}</div>`;
      } else {
        body = `<div class="pf-skills">${skills.map((sk) => `<span class="pf-skill">${escapeHtml(sk)}</span>`).join("")}</div>`;
      }
    } else if (key === "experience") {
      const exp = (d.experience || []).filter((e) => e && (e.role || e.company));
      if (!exp.length) return "";
      body = `<div class="pf-timeline">${exp.map((e) => {
        const b = Array.isArray(e.highlights) ? e.highlights.filter(Boolean) : [];
        return `<article class="pf-exp-card">
          <div class="pf-exp-top">
            <div><h3 class="pf-exp-role">${escapeHtml(e.role || "")}</h3>${e.company ? `<div class="pf-exp-company">${escapeHtml(e.company)}</div>` : ""}</div>
            ${e.period ? `<span class="pf-exp-period">${escapeHtml(e.period)}</span>` : ""}
          </div>
          ${b.length ? `<ul class="pf-bullets">${b.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>` : ""}
        </article>`;
      }).join("")}</div>`;
    } else if (key === "projects") {
      const proj = (d.projects || []).filter((p) => p && p.name);
      if (!proj.length) return "";
      body = `<div class="pf-grid">${proj.map((p) => {
        const link = sanitizeUrl(p.link);
        const demo = sanitizeUrl(p.demo);
        const thumb = sanitizeImageSrc(p.image);
        const links = [];
        if (demo) links.push(`<a class="pf-link-out pf-link-demo" href="${escapeHtml(demo)}" target="_blank" rel="noopener noreferrer">Live Demo &#8599;</a>`);
        if (link) links.push(`<a class="pf-link-out" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">${demo ? "GitHub" : "View Project"} &#8599;</a>`);
        return `<article class="pf-card">
          ${thumb ? `<img class="pf-proj-thumb" src="${escapeHtml(thumb)}" alt="${escapeHtml(p.name || "Project")}" loading="lazy" />` : ""}
          <h3 class="pf-card-title">${escapeHtml(p.name || "")}</h3>
          ${p.tech ? `<div class="pf-card-sub">${escapeHtml(p.tech)}</div>` : ""}
          ${p.description ? `<p class="pf-card-desc">${escapeHtml(p.description)}</p>` : ""}
          ${links.length ? `<div class="pf-proj-links">${links.join("")}</div>` : ""}
        </article>`;
      }).join("")}</div>`;
    } else if (key === "education") {
      const edu = (d.education || []).filter((e) => e && (e.degree || e.school));
      if (!edu.length) return "";
      body = `<div class="pf-timeline">${edu.map((e) => `<article class="pf-exp-card">
        <div class="pf-exp-top">
          <div><h3 class="pf-exp-role">${escapeHtml(e.degree || "")}</h3>${e.school ? `<div class="pf-exp-company">${escapeHtml(e.school)}</div>` : ""}</div>
          ${e.period ? `<span class="pf-exp-period">${escapeHtml(e.period)}</span>` : ""}
        </div>
        ${e.details ? `<p class="pf-card-desc" style="margin-top:8px;">${escapeHtml(e.details)}</p>` : ""}
      </article>`).join("")}</div>`;
    } else if (key === "certifications") {
      const certs = (d.certifications || []).filter(Boolean);
      if (!certs.length) return "";
      body = `<div class="pf-cert-list">${certs.map((c) => `<div class="pf-cert">${escapeHtml(c)}</div>`).join("")}</div>`;
    } else {
      return "";
    }

    const toolbar = interactive
      ? `<div class="pf-sec-toolbar">
          <span class="pf-drag-handle" draggable="false" title="Drag section to reorder">⋮⋮ Drag</span>
          <button type="button" class="pf-sec-act" data-sec-move="up" data-sec-key="${key}" title="Move up">&uarr;</button>
          <button type="button" class="pf-sec-act" data-sec-move="down" data-sec-key="${key}" title="Move down">&darr;</button>
          <button type="button" class="pf-sec-act" data-sec-hide="${key}" title="Hide section">Hide</button>
        </div>`
      : "";

    return `<section class="pf-section${interactive ? " pf-draggable-section" : ""}" id="pf-${key}"${interactive ? ` draggable="true" data-section-key="${key}"` : ""}>
      ${toolbar}
      <h2 class="pf-section-title"${editAttr}>${title}</h2>
      ${body}
    </section>`;
  }

  function renderPortfolioInner(data, options) {
    const d = data || {};
    const interactive = Boolean(options && options.interactive);
    const layout = LAYOUTS[d.layout] ? d.layout : "split";
    const order = normalizeOrder(d.sectionOrder);
    const hidden = new Set(Array.isArray(d.hiddenSections) ? d.hiddenSections : []);

    const eName = interactive ? ' contenteditable="true" data-inline-field="name" title="Click to edit name"' : "";
    const eRole = interactive ? ' contenteditable="true" data-inline-field="role" title="Click to edit role"' : "";
    const eSum = interactive ? ' contenteditable="true" data-inline-field="summary" title="Click to edit bio"' : "";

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

    const sc = (d.skills || []).filter(Boolean).length;
    const pc = (d.projects || []).filter((p) => p && p.name).length;
    const ec = (d.experience || []).filter((e) => e && (e.role || e.company)).length;

    const navLinks = [];
    order.forEach((k) => {
      if (hidden.has(k)) return;
      if (k === "skills" && sc) navLinks.push('<a href="#pf-skills">Skills</a>');
      if (k === "experience" && ec) navLinks.push('<a href="#pf-experience">Experience</a>');
      if (k === "projects" && pc) navLinks.push('<a href="#pf-projects">Projects</a>');
      if (k === "education" && (d.education || []).length) navLinks.push('<a href="#pf-education">Education</a>');
    });
    navLinks.push('<a href="#pf-contact">Contact</a>');

    const metaChips = [];
    if (location) metaChips.push(`<span class="pf-meta-chip">${escapeHtml(location)}</span>`);
    if (email) metaChips.push(`<a class="pf-meta-chip" href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`);
    if (phone) metaChips.push(`<a class="pf-meta-chip" href="tel:${escapeHtml(phone.replace(/\s+/g, ""))}">${escapeHtml(phone)}</a>`);

    const cta = [];
    if (email) cta.push(`<a class="pf-btn pf-btn-primary" href="mailto:${escapeHtml(email)}">Contact Me</a>`);
    const waDigits = phone.replace(/\D+/g, "");
    if (waDigits.length >= 10) {
      const waMsg = encodeURIComponent(`Hi ${d.name || ""}, I saw your portfolio!`);
      cta.push(`<a class="pf-btn pf-btn-ghost" href="https://wa.me/${waDigits}?text=${waMsg}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`);
    }
    if (github) cta.push(`<a class="pf-btn pf-btn-ghost" href="${escapeHtml(github)}" target="_blank" rel="noopener noreferrer">GitHub</a>`);
    if (linkedin) cta.push(`<a class="pf-btn pf-btn-ghost" href="${escapeHtml(linkedin)}" target="_blank" rel="noopener noreferrer">LinkedIn</a>`);
    if (website) cta.push(`<a class="pf-btn pf-btn-ghost" href="${escapeHtml(website)}" target="_blank" rel="noopener noreferrer">Website</a>`);

    const navDot = imgSrc
      ? `<span class="pf-avatar-dot"><img src="${escapeHtml(imgSrc)}" alt="" /></span>`
      : `<span class="pf-avatar-dot">${escapeHtml(initials(d.name))}</span>`;

    const stats = `<div class="pf-stats">
      <div class="pf-stat"><strong>${pc}</strong><span>Projects</span></div>
      <div class="pf-stat"><strong>${sc}</strong><span>Skills</span></div>
      <div class="pf-stat"><strong>${ec}</strong><span>Roles</span></div>
    </div>`;

    const sectionsHtml = order
      .filter((k) => !hidden.has(k))
      .map((k) => renderSectionBlock(k, d, interactive))
      .join("");

    const contactBox = `<section class="pf-contact-box" id="pf-contact">
      <h3>Let&apos;s build something together</h3>
      <p>Open to internships, full-time roles, freelance projects, and collaborations.</p>
      <div class="pf-actions" style="justify-content:center;">${cta.join("")}</div>
    </section>
    <footer class="pf-footer">&copy; ${new Date().getFullYear()} ${name}</footer>`;

    const topNav = `<nav class="pf-nav">
      <div class="pf-nav-inner">
        <a class="pf-brand" href="#pf-top">${navDot}<span>${name}</span></a>
        <div class="pf-nav-links">${navLinks.join("")}</div>
      </div>
    </nav>`;

    if (layout === "sidebar") {
      return `<div class="pf-shell" id="pf-top">
        <div class="pf-sidebar-layout">
          <aside class="pf-sidebar-card">
            ${renderAvatarHtml(d, "pf-photo-sm")}
            <h1 class="pf-name"${eName}>${name}</h1>
            <p class="pf-role"${eRole}>${role}</p>
            ${summary ? `<p class="pf-summary"${eSum}>${summary}</p>` : ""}
            ${metaChips.length ? `<div class="pf-meta-row">${metaChips.join("")}</div>` : ""}
            ${stats}
            ${cta.length ? `<div class="pf-actions">${cta.join("")}</div>` : ""}
          </aside>
          <main class="pf-sidebar-main">${sectionsHtml}${contactBox}</main>
        </div>
      </div>`;
    }

    if (layout === "centered") {
      return `<div class="pf-shell">${topNav}<main class="pf-container" id="pf-top">
        <header class="pf-hero-centered">
          ${renderAvatarHtml(d, "pf-photo-sm")}
          <div class="pf-eyebrow"><span class="pf-status-dot"></span>Available for opportunities</div>
          <h1 class="pf-name"${eName}>${name}</h1>
          <p class="pf-role"${eRole}>${role}</p>
          ${summary ? `<p class="pf-summary"${eSum}>${summary}</p>` : ""}
          ${metaChips.length ? `<div class="pf-meta-row">${metaChips.join("")}</div>` : ""}
          ${cta.length ? `<div class="pf-actions">${cta.join("")}</div>` : ""}
          ${stats}
        </header>
        ${sectionsHtml}${contactBox}
      </main></div>`;
    }

    if (layout === "bento") {
      return `<div class="pf-shell">${topNav}<main class="pf-container" id="pf-top">
        <header class="pf-bento-hero">
          <div class="pf-bento-panel">
            <div class="pf-eyebrow"><span class="pf-status-dot"></span>~/portfolio/ready</div>
            <h1 class="pf-name"${eName}>${name}</h1>
            <p class="pf-role"${eRole}>${role}</p>
            ${summary ? `<p class="pf-summary"${eSum}>${summary}</p>` : ""}
            ${cta.length ? `<div class="pf-actions">${cta.join("")}</div>` : ""}
          </div>
          <div class="pf-bento-panel pf-bento-profile">
            ${renderAvatarHtml(d, "pf-photo-sm")}
            ${location ? `<span class="pf-meta-chip">${escapeHtml(location)}</span>` : ""}
            ${stats}
          </div>
        </header>
        ${sectionsHtml}${contactBox}
      </main></div>`;
    }

    if (layout === "magazine") {
      return `<div class="pf-shell">${topNav}
        <header class="pf-mag-banner" id="pf-top">
          <div class="pf-mag-inner">
            ${renderAvatarHtml(d, "pf-photo-sm")}
            <div style="flex:1;min-width:240px;">
              <div class="pf-eyebrow"><span class="pf-status-dot"></span>Featured Portfolio</div>
              <h1 class="pf-name"${eName}>${name}</h1>
              <p class="pf-role"${eRole}>${role}</p>
              ${summary ? `<p class="pf-summary"${eSum}>${summary}</p>` : ""}
              ${cta.length ? `<div class="pf-actions">${cta.join("")}</div>` : ""}
            </div>
          </div>
        </header>
        <main class="pf-container">${stats}${sectionsHtml}${contactBox}</main>
      </div>`;
    }

    if (layout === "compact") {
      return `<div class="pf-shell">${topNav}<main class="pf-container" id="pf-top">
        <header class="pf-exec-card">
          ${renderAvatarHtml(d, "pf-photo-sm")}
          <div>
            <h1 class="pf-name"${eName}>${name}</h1>
            <p class="pf-role"${eRole}>${role}</p>
            ${summary ? `<p class="pf-summary"${eSum}>${summary}</p>` : ""}
            ${metaChips.length ? `<div class="pf-meta-row">${metaChips.join("")}</div>` : ""}
            ${cta.length ? `<div class="pf-actions">${cta.join("")}</div>` : ""}
          </div>
        </header>
        ${stats}${sectionsHtml}${contactBox}
      </main></div>`;
    }

    // Default: Modern Split
    return `<div class="pf-shell">${topNav}<main class="pf-container" id="pf-top">
      <header class="pf-hero-split">
        <div>
          <div class="pf-eyebrow"><span class="pf-status-dot"></span>Available for opportunities</div>
          <h1 class="pf-name"${eName}>${name}</h1>
          <p class="pf-role"${eRole}>${role}</p>
          ${summary ? `<p class="pf-summary"${eSum}>${summary}</p>` : ""}
          ${metaChips.length ? `<div class="pf-meta-row">${metaChips.join("")}</div>` : ""}
          ${cta.length ? `<div class="pf-actions">${cta.join("")}</div>` : ""}
          ${stats}
        </div>
        ${renderAvatarHtml(d, "pf-photo-lg")}
      </header>
      ${sectionsHtml}${contactBox}
    </main></div>`;
  }

  function buildStandaloneHtml(data) {
    const title = escapeHtml(data && data.name ? data.name + " — Portfolio" : "Portfolio");
    const desc = escapeHtml((data && data.role) || "Personal Developer Portfolio");
    const css = getPortfolioCss(data, "");
    const body = renderPortfolioInner(data, { interactive: false });
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <meta name="description" content="${desc}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;700&family=Playfair+Display:wght@700;800&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet" />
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
    DEFAULT_ORDER,
    DEFAULT_TITLES,
    LAYOUTS,
    THEMES,
    FONTS,
    TEMPLATES,
    escapeHtml,
    sanitizeUrl,
    sanitizeImageSrc,
    normalizeOrder,
    getPortfolioCss,
    renderPortfolioInner,
    buildStandaloneHtml,
  };
})(window);
