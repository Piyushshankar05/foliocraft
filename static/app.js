/* FolioCraft — 288 Templates Gallery, Drag & Drop Section Builder, Direct Inline Editing, Photo Compression & Share Links. */
(function () {
  "use strict";

  const THEME_KEY = "fc-theme-v1";
  const DRAFT_KEY = "fc-draft-v3";
  const SHARE_PREFIX = "#p=";

  const SECTION_LABELS = {
    skills: "Skills",
    experience: "Experience",
    projects: "Projects",
    education: "Education",
    certifications: "Certifications",
  };

  const state = {
    source: "",
    rawText: "",
    portfolio: null,
    analysis: null,
    selectedFile: null,
    shareUrl: "",
    publishedSlug: "",
    publishedHasPin: false,
    publishedFingerprint: "",
    publishingPromise: null,
    activeTab: "upload",
    editMode: true,
    galleryLayout: "all",
    galleryTone: "all",
    gallerySearch: "",
    dragSectionKey: null,
    toastTimer: null,
  };

  const $ = (id) => document.getElementById(id);
  const R = window.FolioRenderer;
  const esc = R.escapeHtml;

  function ensureDefaults(p) {
    const out = Object.assign(
      {
        layout: "split",
        theme: "obsidian",
        font: "sans",
        cardStyle: "elevated",
        bgPattern: "glow",
        spacing: "balanced",
        customAccent: "",
        photo: "",
        photoShape: "rounded",
        sectionOrder: R.DEFAULT_ORDER.slice(),
        hiddenSections: [],
        sectionTitles: {},
      },
      p || {}
    );
    out.sectionOrder = R.normalizeOrder(out.sectionOrder);
    out.hiddenSections = Array.isArray(out.hiddenSections) ? out.hiddenSections : [];
    out.sectionTitles = out.sectionTitles && typeof out.sectionTitles === "object" ? out.sectionTitles : {};
    return out;
  }

  /* ---------- App Theme ---------- */
  function applyTheme(theme) {
    const t = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem(THEME_KEY, t); } catch (_e) {}
    $("themeIconSun").classList.toggle("hidden", t !== "dark");
    $("themeIconMoon").classList.toggle("hidden", t !== "light");
  }
  function initTheme() {
    let saved = "dark";
    try { saved = localStorage.getItem(THEME_KEY) || "dark"; } catch (_e) {}
    applyTheme(saved);
  }

  /* ---------- Toast ---------- */
  function showToast(msg, kind) {
    const el = $("statusToast");
    el.textContent = msg;
    el.className = "toast" + (kind ? " " + kind : "");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => el.classList.add("hidden"), 3400);
  }

  /* ---------- Tabs ---------- */
  function switchTab(tabName) {
    if (tabName !== "upload" && !state.portfolio) {
      showToast("Upload a CV or try the Sample CV first.", "error");
      return;
    }
    state.activeTab = tabName;
    document.querySelectorAll(".nav-btn, .mb-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === "tab-" + tabName));
    if (tabName === "portfolio") renderPortfolioPreview();
    if (tabName === "share") {
      if (state.publishedSlug) refreshViewsCount(state.publishedSlug);
      updateShareLink(false);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function enableWorkspaceTabs(en) {
    document.querySelectorAll("[data-requires-cv='true']").forEach((b) => { b.disabled = !en; });
    $("newCvBtn").classList.toggle("hidden", !en);
  }
  function updateAtsNavBadge() {
    const hasScore = state.analysis && typeof state.analysis.score === "number";
    $("atsNavBtn").textContent = hasScore ? `ATS (${state.analysis.score})` : "ATS Analyzer";
    const mb = $("mbAtsBtn");
    if (mb) {
      const span = mb.querySelector("span");
      if (span) span.textContent = hasScore ? `ATS ${state.analysis.score}` : "ATS";
    }
  }

  /* ---------- Template Gallery (288 Designs!) ---------- */
  function updateCurrentTemplateLabel() {
    const p = state.portfolio;
    if (!p) return;
    const match = R.TEMPLATES.find((t) => t.layout === p.layout && t.theme === p.theme && t.font === p.font);
    const lbl = $("currentTemplateLabel");
    if (lbl) lbl.textContent = match ? `#${match.number} ${match.name} (${match.subtitle})` : `${p.layout} · ${p.theme} · ${p.font} (Custom)`;
  }

  function renderGalleryGrid() {
    const q = state.gallerySearch.trim().toLowerCase();
    const filtered = R.TEMPLATES.filter((t) => {
      if (state.galleryLayout !== "all" && t.layout !== state.galleryLayout) return false;
      if (state.galleryTone !== "all" && t.tone !== state.galleryTone) return false;
      if (q && !(`${t.name} ${t.subtitle} ${t.layout} ${t.theme} ${t.font} ${t.cardStyle}`.toLowerCase().includes(q))) return false;
      return true;
    });
    $("galleryCount").textContent = filtered.length;
    const curId = state.portfolio ? `${state.portfolio.layout}-${state.portfolio.theme}-${state.portfolio.font}` : "";

    $("templateGalleryGrid").innerHTML = filtered.map((tpl) => {
      const th = R.THEMES[tpl.theme];
      const active = tpl.id === curId ? " active" : "";
      const isSide = tpl.layout === "sidebar";
      const isCent = tpl.layout === "centered";
      const dotRadius = tpl.layout === "centered" ? "50%" : "6px";
      const thumbInner = isSide
        ? `<div class="tpl-thumb-row" style="align-items:stretch;">
             <div style="width:30%;border-radius:5px;background:${th.surface};padding:5px;display:flex;flex-direction:column;align-items:center;gap:4px;">
               <div class="tpl-dot" style="background:linear-gradient(135deg,${th.accent},${th.accent2});border-radius:50%;width:16px;height:16px;"></div>
               <div class="tpl-bar-sub" style="background:${th.muted};width:80%;"></div>
             </div>
             <div style="flex:1;display:flex;flex-direction:column;gap:5px;justify-content:center;">
               <div class="tpl-bar" style="background:${th.accent};width:75%;"></div>
               <div class="tpl-mini-cards"><div class="tpl-mini-card" style="background:${th.surface};"></div><div class="tpl-mini-card" style="background:${th.surface};"></div></div>
             </div>
           </div>`
        : isCent
        ? `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;flex:1;">
             <div class="tpl-dot" style="background:linear-gradient(135deg,${th.accent},${th.accent2});border-radius:50%;"></div>
             <div class="tpl-bar" style="background:${th.accent};width:55%;"></div>
             <div class="tpl-bar-sub" style="background:${th.muted};width:72%;"></div>
           </div>`
        : `<div class="tpl-thumb-row" style="justify-content:space-between;">
             <div style="flex:1;display:flex;flex-direction:column;gap:5px;">
               <div class="tpl-bar" style="background:${th.accent};"></div>
               <div class="tpl-bar-sub" style="background:${th.muted};"></div>
             </div>
             <div class="tpl-dot" style="background:linear-gradient(135deg,${th.accent},${th.accent2});border-radius:${dotRadius};"></div>
           </div>
           <div class="tpl-mini-cards">
             <div class="tpl-mini-card" style="background:${th.surface};border:1px solid ${th.border};"></div>
             <div class="tpl-mini-card" style="background:${th.surface};border:1px solid ${th.border};"></div>
           </div>`;

      return `<button type="button" class="tpl-card${active}" data-tpl-id="${tpl.id}">
        <div class="tpl-thumb" style="background:${th.bg};border-color:${th.border};">${thumbInner}</div>
        <div class="tpl-meta"><span class="tpl-name">${esc(tpl.name)}</span><span class="tpl-num">#${tpl.number}</span></div>
        <div class="tpl-sub">${esc(tpl.subtitle)}</div>
      </button>`;
    }).join("");
  }

  function applyTemplate(tpl) {
    if (!state.portfolio || !tpl) return;
    state.portfolio.layout = tpl.layout;
    state.portfolio.theme = tpl.theme;
    state.portfolio.font = tpl.font;
    state.portfolio.cardStyle = tpl.cardStyle;
    state.portfolio.bgPattern = tpl.bgPattern;
    state.portfolio.customAccent = "";
    syncDesignChips();
    renderPortfolioPreview();
    saveDraft();
    showToast(`Applied #${tpl.number} ${tpl.name}!`, "success");
  }

  function openGallery() {
    renderGalleryGrid();
    $("templateGalleryModal").classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }
  function closeGallery() {
    $("templateGalleryModal").classList.add("hidden");
    document.body.style.overflow = "";
  }

  function syncDesignChips() {
    const p = state.portfolio;
    if (!p) return;
    document.querySelectorAll(".layout-card").forEach((c) => c.classList.toggle("active", c.dataset.layout === p.layout));
    document.querySelectorAll(".swatch-btn").forEach((c) => c.classList.toggle("active", c.dataset.pfTheme === p.theme && !p.customAccent));
    document.querySelectorAll(".font-btn").forEach((c) => c.classList.toggle("active", c.dataset.font === p.font));
    document.querySelectorAll("[data-card-style]").forEach((c) => c.classList.toggle("active", c.dataset.cardStyle === p.cardStyle));
    document.querySelectorAll("[data-bg-pattern]").forEach((c) => c.classList.toggle("active", c.dataset.bgPattern === p.bgPattern));
    document.querySelectorAll("[data-spacing]").forEach((c) => c.classList.toggle("active", c.dataset.spacing === p.spacing));
    const th = R.THEMES[p.theme] || R.THEMES.obsidian;
    $("customAccentInput").value = p.customAccent || th.accent;
    updateCurrentTemplateLabel();
  }

  /* ---------- Drag & Drop Section Reordering ---------- */
  function moveSection(key, targetKeyOrDir) {
    const order = state.portfolio.sectionOrder.slice();
    const from = order.indexOf(key);
    if (from === -1) return;
    let to = from;
    if (targetKeyOrDir === "up") to = Math.max(0, from - 1);
    else if (targetKeyOrDir === "down") to = Math.min(order.length - 1, from + 1);
    else to = order.indexOf(targetKeyOrDir);
    if (to === -1 || to === from) return;
    const [moved] = order.splice(from, 1);
    order.splice(to, 0, moved);
    state.portfolio.sectionOrder = order;
    renderSectionOrderManager();
    renderPortfolioPreview();
    saveDraft();
  }

  function toggleHideSection(key) {
    const list = state.portfolio.hiddenSections;
    const idx = list.indexOf(key);
    if (idx >= 0) list.splice(idx, 1);
    else list.push(key);
    renderSectionOrderManager();
    renderPortfolioPreview();
    saveDraft();
  }

  function renderSectionOrderManager() {
    const p = state.portfolio;
    if (!p) return;
    const hiddenSet = new Set(p.hiddenSections);
    $("sectionOrderList").innerHTML = p.sectionOrder.map((key, idx) => {
      const isHidden = hiddenSet.has(key);
      const label = (p.sectionTitles && p.sectionTitles[key]) || SECTION_LABELS[key] || key;
      return `<div class="order-item${isHidden ? " is-hidden-sec" : ""}" draggable="true" data-order-key="${key}">
        <div class="order-left"><span class="order-grip">⋮⋮</span><span>${esc(label)}</span></div>
        <div class="order-actions">
          <button type="button" class="ord-btn" data-ord-move="up" data-ord-key="${key}" ${idx === 0 ? "disabled" : ""} title="Move up">&uarr;</button>
          <button type="button" class="ord-btn" data-ord-move="down" data-ord-key="${key}" ${idx === p.sectionOrder.length - 1 ? "disabled" : ""} title="Move down">&darr;</button>
          <button type="button" class="ord-btn" data-ord-hide="${key}">${isHidden ? "Show" : "Hide"}</button>
        </div>
      </div>`;
    }).join("");
  }

  function attachPreviewDragEvents() {
    const root = $("portfolioPreview");
    root.querySelectorAll(".pf-draggable-section").forEach((sec) => {
      sec.addEventListener("dragstart", (e) => {
        if (e.target && e.target.getAttribute && e.target.getAttribute("contenteditable") === "true") {
          e.preventDefault();
          return;
        }
        state.dragSectionKey = sec.dataset.sectionKey;
        sec.classList.add("pf-dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", state.dragSectionKey);
      });
      sec.addEventListener("dragover", (e) => {
        e.preventDefault();
        if (state.dragSectionKey && sec.dataset.sectionKey !== state.dragSectionKey) {
          sec.classList.add("pf-drop-target");
        }
      });
      sec.addEventListener("dragleave", () => sec.classList.remove("pf-drop-target"));
      sec.addEventListener("drop", (e) => {
        e.preventDefault();
        sec.classList.remove("pf-drop-target");
        const fromKey = state.dragSectionKey || e.dataTransfer.getData("text/plain");
        const toKey = sec.dataset.sectionKey;
        if (fromKey && toKey && fromKey !== toKey) {
          moveSection(fromKey, toKey);
          showToast("Section moved!", "success");
        }
      });
      sec.addEventListener("dragend", () => {
        state.dragSectionKey = null;
        root.querySelectorAll(".pf-draggable-section").forEach((s) => s.classList.remove("pf-dragging", "pf-drop-target"));
      });
    });

    // Inline direct editing inside preview
    root.querySelectorAll("[data-inline-field]").forEach((el) => {
      el.addEventListener("blur", () => {
        const field = el.dataset.inlineField;
        const val = el.innerText.trim();
        state.portfolio[field] = val;
        if (field === "name") $("edName").value = val;
        if (field === "role") $("edRole").value = val;
        if (field === "summary") $("edSummary").value = val;
        saveDraft();
      });
    });
    root.querySelectorAll("[data-inline-title]").forEach((el) => {
      el.addEventListener("blur", () => {
        const key = el.dataset.inlineTitle;
        const val = el.innerText.trim();
        if (val) {
          state.portfolio.sectionTitles[key] = val;
          renderSectionOrderManager();
          saveDraft();
        }
      });
    });
    root.querySelectorAll("[data-sec-move]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        moveSection(btn.dataset.secKey, btn.dataset.secMove);
      });
    });
    root.querySelectorAll("[data-sec-hide]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleHideSection(btn.dataset.secHide);
        showToast("Section hidden (restore from left sidebar).", "success");
      });
    });
  }

  /* ---------- Photo Compression ---------- */
  function compressImageFile(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onerror = () => rej(new Error("Could not read image."));
      fr.onload = () => {
        const img = new Image();
        img.onerror = () => rej(new Error("Invalid image file."));
        img.onload = () => {
          const side = Math.min(img.width, img.height);
          const sx = (img.width - side) / 2;
          const sy = (img.height - side) / 2;
          const t = Math.min(180, side);
          const c = document.createElement("canvas");
          c.width = t; c.height = t;
          c.getContext("2d").drawImage(img, sx, sy, side, side, 0, 0, t, t);
          let url = c.toDataURL("image/jpeg", 0.72);
          if (url.length > 18000) url = c.toDataURL("image/jpeg", 0.56);
          res(url);
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  function updateEditorPhotoThumb() {
    const p = state.portfolio;
    if (!p) return;
    const th = $("editorPhotoPreview");
    const sh = p.photoShape || "rounded";
    th.style.borderRadius = sh === "circle" ? "50%" : sh === "square" ? "6px" : "16px";
    const src = R.sanitizeImageSrc(p.photo);
    if (src) {
      th.innerHTML = `<img src="${esc(src)}" alt="Preview" />`;
      $("removePhotoBtn").classList.remove("hidden");
      $("photoSizeNote").textContent = src.startsWith("data:") ? `Photo ready (${(src.length / 1024).toFixed(1)} KB embedded)` : "Using external photo URL";
    } else {
      const pt = String(p.name || "FC").trim().split(/\s+/).filter(Boolean);
      th.textContent = ((pt[0] || "F")[0] + (pt[1] ? pt[1][0] : "")).toUpperCase();
      $("removePhotoBtn").classList.add("hidden");
      $("photoSizeNote").textContent = "Auto-resized for crisp look & fast sharing";
    }
    document.querySelectorAll(".shape-btn").forEach((b) => b.classList.toggle("active", b.dataset.shape === sh));
  }

  /* ---------- Full-Screen Preview Modal ---------- */
  function openFullPreviewModal() {
    if (!state.portfolio) return;
    $("modalPortfolioStyle").textContent = R.getPortfolioCss(state.portfolio, "#modalPortfolioMount");
    $("modalPortfolioMount").innerHTML = R.renderPortfolioInner(state.portfolio, { interactive: false });
    $("fullPreviewModal").classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }
  function closeFullPreviewModal() {
    $("fullPreviewModal").classList.add("hidden");
    document.body.style.overflow = "";
  }

  /* ---------- Share Link Encoding ---------- */
  function bytesToBase64Url(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function base64UrlToBytes(str) {
    let b64 = str.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const bin = atob(b64), out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function cleanPortfolioForShare(p) {
    return {
      layout: p.layout || "split",
      theme: p.theme || "obsidian",
      font: p.font || "sans",
      cardStyle: p.cardStyle || "elevated",
      bgPattern: p.bgPattern || "glow",
      spacing: p.spacing || "balanced",
      customAccent: p.customAccent || "",
      photo: p.photo || "",
      photoShape: p.photoShape || "rounded",
      sectionOrder: R.normalizeOrder(p.sectionOrder),
      hiddenSections: Array.isArray(p.hiddenSections) ? p.hiddenSections : [],
      sectionTitles: p.sectionTitles || {},
      name: p.name || "", role: p.role || "", summary: p.summary || "",
      email: p.email || "", phone: p.phone || "", location: p.location || "",
      github: p.github || "", linkedin: p.linkedin || "", website: p.website || "",
      skills: (p.skills || []).filter(Boolean),
      experience: (p.experience || []).filter((e) => e && (e.role || e.company)),
      projects: (p.projects || []).filter((x) => x && x.name),
      education: (p.education || []).filter((e) => e && (e.degree || e.school)),
      certifications: (p.certifications || []).filter(Boolean),
    };
  }
  async function encodePortfolioHash(p) {
    const raw = new TextEncoder().encode(JSON.stringify(cleanPortfolioForShare(p)));
    if (typeof CompressionStream !== "undefined") {
      const cs = new CompressionStream("gzip"), w = cs.writable.getWriter();
      w.write(raw); w.close();
      return { token: "gz." + bytesToBase64Url(new Uint8Array(await new Response(cs.readable).arrayBuffer())), mode: "gzip compressed" };
    }
    return { token: "raw." + bytesToBase64Url(raw), mode: "base64 encoded" };
  }
  async function decodePortfolioHash(token) {
    const clean = String(token || "").trim().replace(/[.,;:!?)\]}]+$/g, "");
    if (clean.startsWith("gz.")) {
      if (typeof DecompressionStream === "undefined") throw new Error("Browser cannot decode compressed links.");
      const ds = new DecompressionStream("gzip"), w = ds.writable.getWriter();
      w.write(base64UrlToBytes(clean.slice(3))); w.close();
      return JSON.parse(await new Response(ds.readable).text());
    }
    return JSON.parse(new TextDecoder().decode(base64UrlToBytes(clean.startsWith("raw.") ? clean.slice(4) : clean)));
  }

  /* ---------- Draft Persistence ---------- */
  function saveDraft() {
    if (!state.portfolio) return;
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ source: state.source, rawText: state.rawText, portfolio: state.portfolio, analysis: state.analysis, publishedSlug: state.publishedSlug, publishedHasPin: state.publishedHasPin, shareUrl: state.shareUrl })); } catch (_e) {}
  }
  function checkDraftBanner() {
    try { $("resumeDraftBanner").classList.toggle("hidden", !localStorage.getItem(DRAFT_KEY)); } catch (_e) {}
  }
  function buildTextFromPortfolio(p) {
    const l = [p.name, p.role, p.location, p.email, p.phone, p.github, p.linkedin, p.website];
    if (p.summary) l.push("\nSummary\n" + p.summary);
    if ((p.skills || []).length) l.push("\nSkills\n" + p.skills.join(", "));
    if ((p.experience || []).length) { l.push("\nExperience"); p.experience.forEach((e) => { l.push(`${e.role} | ${e.company} | ${e.period}`); (e.highlights || []).forEach((h) => l.push("- " + h)); }); }
    if ((p.projects || []).length) { l.push("\nProjects"); p.projects.forEach((pr) => { l.push(`${pr.name} | ${pr.tech} | ${pr.link}`); if (pr.description) l.push("- " + pr.description); }); }
    if ((p.education || []).length) { l.push("\nEducation"); p.education.forEach((ed) => { l.push(`${ed.degree} | ${ed.school} | ${ed.period}`); if (ed.details) l.push("- " + ed.details); }); }
    if ((p.certifications || []).length) { l.push("\nCertifications"); p.certifications.forEach((c) => l.push("- " + c)); }
    return l.filter(Boolean).join("\n");
  }

  /* ---------- Public Route (#p=...) ---------- */
  async function checkPublicRoute() {
    const h = window.location.hash || "";
    if (!h.startsWith(SHARE_PREFIX)) {
      if (h.startsWith("#pf-") && !$("publicPortfolioView").classList.contains("hidden")) {
        return true;
      }
      $("appChrome").classList.remove("hidden");
      $("publicPortfolioView").classList.add("hidden");
      return false;
    }
    try {
      const data = ensureDefaults(await decodePortfolioHash(h.slice(SHARE_PREFIX.length)));
      $("dynamicPortfolioStyle").textContent = R.getPortfolioCss(data, "#publicPortfolioMount");
      $("publicPortfolioMount").innerHTML = R.renderPortfolioInner(data, { interactive: false });
      document.title = (data.name || "Portfolio") + (data.role ? " — " + data.role : "");
      $("appChrome").classList.add("hidden");
      $("publicPortfolioView").classList.remove("hidden");
      const bob = $("buildOwnBtn");
      if (bob) {
        bob.onclick = (e) => {
          e.preventDefault();
          window.history.replaceState(null, "", window.location.pathname);
          $("publicPortfolioView").classList.add("hidden");
          $("appChrome").classList.remove("hidden");
          document.title = "FolioCraft — CV to Portfolio & ATS Analyzer";
          switchTab("upload");
        };
      }
      return true;
    } catch (err) {
      showToast("Invalid portfolio link: " + err.message, "error");
      window.history.replaceState(null, "", window.location.pathname);
      $("appChrome").classList.remove("hidden"); $("publicPortfolioView").classList.add("hidden");
      return false;
    }
  }

  /* ---------- API Calls ---------- */
  async function loadSample() {
    const b = $("sampleBtn"); b.disabled = true; b.textContent = "Building...";
    try {
      const r = await fetch("/api/sample"), d = await r.json();
      if (!r.ok) throw new Error(d.error || "Could not load sample.");
      applyParsedData(d);
      showToast("Portfolio ready! Try 'Browse 288 Templates' or drag sections to reorder.", "success");
    } catch (e) { showToast(e.message, "error"); }
    finally { b.disabled = false; b.textContent = "Try Sample CV"; }
  }
  async function parseUploadedOrPasted() {
    const b = $("parseBtn"), file = state.selectedFile, text = $("cvTextInput").value.trim(), jd = $("initialJdInput").value.trim();
    if (!file && text.length < 20) { showToast("Upload a CV file or paste at least 20 characters.", "error"); return; }
    b.disabled = true; b.textContent = "Building Portfolio...";
    try {
      let r;
      if (file) { const fd = new FormData(); fd.append("file", file); fd.append("job_description", jd); r = await fetch("/api/parse", { method: "POST", body: fd }); }
      else { r = await fetch("/api/parse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, job_description: jd, filename: "pasted_cv.txt" }) }); }
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Parsing failed.");
      if (jd) $("jdInput").value = jd;
      applyParsedData(d);
      showToast("Portfolio built! Browse 288 templates & drag sections to customize.", "success");
    } catch (e) { showToast(e.message, "error"); }
    finally { b.disabled = false; b.textContent = "Build My Portfolio →"; }
  }
  async function reanalyzeWithJd(useEdited) {
    const jd = $("jdInput").value.trim(), rawText = useEdited ? buildTextFromPortfolio(state.portfolio) : state.rawText;
    try {
      const r = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: rawText, job_description: jd, portfolio: useEdited ? state.portfolio : undefined }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Analysis failed.");
      state.analysis = d.analysis; renderAnalysis(); updateAtsNavBadge(); saveDraft();
      if (useEdited) { switchTab("analyzer"); showToast("Updated ATS score!", "success"); }
      else showToast("Keyword match updated!", "success");
    } catch (e) { showToast(e.message, "error"); }
  }
  function applyParsedData(d) {
    state.source = d.source || "resume"; state.rawText = d.raw_text || "";
    state.portfolio = ensureDefaults(d.portfolio); state.analysis = d.analysis;
    enableWorkspaceTabs(true); updateAtsNavBadge(); renderAnalysis(); populateEditor(); saveDraft();
    switchTab("portfolio");
  }

  /* ---------- Render ATS Analyzer ---------- */
  function renderAnalysis() {
    const a = state.analysis; if (!a) return;
    $("analysisSourceLabel").textContent = state.source || "your CV";
    $("atsScoreValue").textContent = a.score; $("atsGradeBadge").textContent = a.grade;
    $("wordCountStat").textContent = `${a.word_count} words`; $("metricsCountStat").textContent = `${a.metrics_count} metrics`;
    const circ = 2 * Math.PI * 52, arc = $("scoreRingArc");
    arc.style.strokeDashoffset = circ * (1 - a.score / 100);
    arc.style.stroke = a.score >= 80 ? "#10b981" : a.score >= 60 ? "#3b82f6" : a.score >= 45 ? "#f59e0b" : "#ef4444";
    $("breakdownList").innerHTML = (a.breakdown || []).map((i) => `<div><div class="breakdown-row-top"><span>${esc(i.label)}</span><strong>${i.score} / ${i.max}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${i.max ? Math.round((i.score / i.max) * 100) : 0}%"></div></div></div>`).join("");
    $("contactChecks").innerHTML = (a.contact_checks || []).map((c) => `<div class="check-item"><span>${esc(c.label)}</span><span class="${c.ok ? "badge-ok" : "badge-miss"}">${c.ok ? "Found" : "Missing"}</span></div>`).join("");
    $("sectionChecks").innerHTML = (a.section_checks || []).map((c) => `<div class="check-item"><span>${esc(c.label)}</span><span class="${c.ok ? "badge-ok" : "badge-miss"}">${c.ok ? "Found" : "Missing"}</span></div>`).join("");
    $("tipsList").innerHTML = (a.tips || []).map((t) => `<div class="tip-item ${esc(t.priority)}"><div class="tip-title">${esc(t.title)}</div><div class="tip-detail">${esc(t.detail)}</div></div>`).join("");
    const jb = $("jdResults");
    if (a.jd_match) {
      const m = a.jd_match; jb.classList.remove("hidden");
      jb.innerHTML = `<div class="jd-score-line"><strong>Keyword Match Score: ${m.match_score}%</strong><span class="muted">${m.matched_keywords.length} of ${m.total_keywords} keywords matched</span></div><div class="bar-track" style="margin-bottom:10px;"><div class="bar-fill" style="width:${m.match_score}%"></div></div><div class="kw-group-label">Matched (${m.matched_keywords.length})</div><div class="kw-wrap">${m.matched_keywords.map((k) => `<span class="kw-chip kw-matched">${esc(k)}</span>`).join("") || '<span class="muted small">None yet</span>'}</div><div class="kw-group-label">Missing (${m.missing_keywords.length})</div><div class="kw-wrap">${m.missing_keywords.map((k) => `<span class="kw-chip kw-missing">${esc(k)}</span>`).join("") || '<span class="muted small">All present!</span>'}</div>`;
    } else { jb.classList.add("hidden"); jb.innerHTML = ""; }

    // Smart Bullet Rewriter
    const rwCard = $("rewriteCard");
    const rwList = $("rewriteList");
    const suggestions = a.rewrite_suggestions || [];
    if (rwCard && rwList) {
      if (suggestions.length) {
        rwCard.classList.remove("hidden");
        rwList.innerHTML = suggestions.map((s, i) => `
          <div class="rewrite-item">
            <div class="rw-old">${esc(s.original)}</div>
            <div class="rw-new">&rarr; ${esc(s.suggested)}</div>
            <div class="rw-actions">
              <button type="button" class="btn btn-ghost btn-xs" data-rw-copy="${i}">Copy Better Line</button>
              <button type="button" class="btn btn-primary btn-xs" data-rw-apply="${i}">Apply to Portfolio</button>
            </div>
          </div>`).join("");
      } else {
        rwCard.classList.add("hidden");
        rwList.innerHTML = "";
      }
    }
  }

  /* ---------- Editor Population ---------- */
  function populateEditor() {
    const p = state.portfolio; if (!p) return;
    $("edName").value = p.name || ""; $("edRole").value = p.role || ""; $("edSummary").value = p.summary || "";
    $("edEmail").value = p.email || ""; $("edPhone").value = p.phone || ""; $("edLocation").value = p.location || "";
    $("edWebsite").value = p.website || ""; $("edGithub").value = p.github || ""; $("edLinkedin").value = p.linkedin || "";
    $("edPhotoUrl").value = p.photo && !p.photo.startsWith("data:") ? p.photo : "";
    $("edSkills").value = (p.skills || []).join(", "); $("edCerts").value = (p.certifications || []).join("\n");
    syncDesignChips(); updateEditorPhotoThumb(); renderSectionOrderManager();
    renderExperienceEditor(); renderProjectsEditor(); renderEducationEditor(); renderPortfolioPreview();
  }
  function renderExperienceEditor() {
    $("edExperienceList").innerHTML = (state.portfolio.experience || []).map((exp, i) => `<div class="repeat-item" data-idx="${i}"><div class="repeat-item-head"><span>Experience #${i + 1}</span><button type="button" class="btn-del" data-del-exp="${i}">Remove</button></div><div class="field-grid"><label class="field"><span>Role</span><input class="input" data-exp-field="role" data-idx="${i}" value="${esc(exp.role || "")}"/></label><label class="field"><span>Company</span><input class="input" data-exp-field="company" data-idx="${i}" value="${esc(exp.company || "")}"/></label></div><label class="field"><span>Period</span><input class="input" data-exp-field="period" data-idx="${i}" value="${esc(exp.period || "")}"/></label><label class="field"><span>Highlights (one per line)</span><textarea class="textarea" rows="3" data-exp-field="highlights" data-idx="${i}">${esc((exp.highlights || []).join("\n"))}</textarea></label></div>`).join("");
  }
  function renderProjectsEditor() {
    $("edProjectsList").innerHTML = (state.portfolio.projects || []).map((pr, i) => `<div class="repeat-item" data-idx="${i}"><div class="repeat-item-head"><span>Project #${i + 1}</span><button type="button" class="btn-del" data-del-proj="${i}">Remove</button></div><div class="field-grid"><label class="field"><span>Project Name</span><input class="input" data-proj-field="name" data-idx="${i}" value="${esc(pr.name || "")}"/></label><label class="field"><span>Tech Stack</span><input class="input" data-proj-field="tech" data-idx="${i}" value="${esc(pr.tech || "")}"/></label></div><div class="field-grid"><label class="field"><span>GitHub / Code URL</span><input class="input" data-proj-field="link" data-idx="${i}" value="${esc(pr.link || "")}" placeholder="https://github.com/..."/></label><label class="field"><span>Live Demo URL</span><input class="input" data-proj-field="demo" data-idx="${i}" value="${esc(pr.demo || "")}" placeholder="https://...vercel.app"/></label></div><label class="field"><span>Thumbnail Image URL (optional)</span><input class="input" data-proj-field="image" data-idx="${i}" value="${esc(pr.image || "")}" placeholder="https://.../screenshot.png"/></label><label class="field"><span>Description</span><textarea class="textarea" rows="2" data-proj-field="description" data-idx="${i}">${esc(pr.description || "")}</textarea></label></div>`).join("");
  }
  function renderEducationEditor() {
    $("edEducationList").innerHTML = (state.portfolio.education || []).map((ed, i) => `<div class="repeat-item" data-idx="${i}"><div class="repeat-item-head"><span>Education #${i + 1}</span><button type="button" class="btn-del" data-del-edu="${i}">Remove</button></div><label class="field"><span>Degree</span><input class="input" data-edu-field="degree" data-idx="${i}" value="${esc(ed.degree || "")}"/></label><div class="field-grid"><label class="field"><span>School / University</span><input class="input" data-edu-field="school" data-idx="${i}" value="${esc(ed.school || "")}"/></label><label class="field"><span>Year / Period</span><input class="input" data-edu-field="period" data-idx="${i}" value="${esc(ed.period || "")}"/></label></div><label class="field"><span>Details</span><input class="input" data-edu-field="details" data-idx="${i}" value="${esc(ed.details || "")}"/></label></div>`).join("");
  }

  function renderPortfolioPreview() {
    if (!state.portfolio) return;
    const p = state.portfolio;
    $("dynamicPortfolioStyle").textContent = R.getPortfolioCss(p, "#portfolioPreview");
    $("portfolioPreview").innerHTML = R.renderPortfolioInner(p, { interactive: state.editMode });
    if (state.editMode) attachPreviewDragEvents();
    const slug = (p.name || "portfolio").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "portfolio";
    $("previewUrlBar").textContent = `${window.location.host || "foliocraft-ten.vercel.app"}/#p=${slug}...`;
  }

  function onProfileInput() {
    if (!state.portfolio) return;
    const p = state.portfolio;
    p.name = $("edName").value; p.role = $("edRole").value; p.summary = $("edSummary").value;
    p.email = $("edEmail").value; p.phone = $("edPhone").value; p.location = $("edLocation").value;
    p.website = $("edWebsite").value; p.github = $("edGithub").value; p.linkedin = $("edLinkedin").value;
    p.skills = $("edSkills").value.split(",").map((s) => s.trim()).filter(Boolean);
    p.certifications = $("edCerts").value.split("\n").map((s) => s.trim()).filter(Boolean);
    updateEditorPhotoThumb(); renderPortfolioPreview(); saveDraft();
  }

  /* ---------- Share, Custom Slug, PIN, QR, Views & Inbox ---------- */
  function updateQrCode(url) {
    const img = $("qrCodeImg");
    const dl = $("downloadQrBtn");
    if (!img || !dl) return;
    if (url && url.startsWith("http") && url.length < 300) {
      const qr = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(url)}`;
      img.src = qr; img.classList.remove("hidden");
      dl.href = qr; dl.classList.remove("hidden");
    } else {
      img.classList.add("hidden"); dl.classList.add("hidden");
    }
  }
  async function refreshViewsCount(slug) {
    const target = slug || state.publishedSlug;
    if (!target) return;
    try {
      const res = await fetch(`/api/views/${encodeURIComponent(target)}`);
      const d = await res.json();
      if (res.ok && typeof d.views === "number") {
        $("viewCountText").textContent = `${d.views} ${d.views === 1 ? "view" : "views"}`;
      }
    } catch (_e) {}
  }
  function setShareUi(url, tagText, sizeText, warningText) {
    state.shareUrl = url;
    $("shareLinkInput").value = url;
    $("shareLinkSize").textContent = sizeText;
    $("shareCompressionTag").textContent = tagText;
    const ne = $("photoLinkWarning");
    if (warningText) { ne.textContent = warningText; ne.classList.remove("hidden"); }
    else ne.classList.add("hidden");
    const msg = encodeURIComponent(`Check out my portfolio (${state.portfolio.name || "Portfolio"}): ${url}`);
    $("whatsappShareBtn").href = `https://wa.me/?text=${msg}`;
    $("linkedinShareBtn").href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
    updateQrCode(url);
  }
  async function checkCustomSlugAvailability() {
    const raw = $("customSlugInput").value.trim();
    const st = $("slugStatusText");
    if (!raw) { st.className = "muted tiny-label"; st.textContent = "Enter a username like piyushshankar to check."; return; }
    st.className = "muted tiny-label"; st.textContent = "Checking availability...";
    try {
      const r = await fetch(`/api/check-slug?slug=${encodeURIComponent(raw)}`);
      const d = await r.json();
      if (d.slug) $("customSlugInput").value = d.slug;
      st.className = d.available ? "tiny-label slug-ok" : "tiny-label slug-bad";
      st.textContent = d.available ? `/p/${d.slug} is available!` : d.reason;
    } catch (e) { st.className = "tiny-label slug-bad"; st.textContent = "Could not check availability."; }
  }
  async function updateShareLink(forceCustomPublish) {
    if (!state.portfolio) return;
    const cleaned = cleanPortfolioForShare(state.portfolio);
    const fingerprint = JSON.stringify(cleaned);
    const desiredSlug = $("customSlugInput") ? $("customSlugInput").value.trim() : "";
    const pin = $("editPinInput") ? $("editPinInput").value.trim() : "";

    if (!forceCustomPublish && state.publishedFingerprint === fingerprint && state.shareUrl && state.shareUrl.includes("/p/")) {
      return state.shareUrl;
    }
    if (!forceCustomPublish && state.publishingPromise) return state.publishingPromise;

    $("shareLinkInput").value = "Publishing short portfolio link...";
    $("shareLinkSize").textContent = "Publishing...";
    $("shareCompressionTag").textContent = "saving";
    $("photoLinkWarning").classList.add("hidden");

    const isUpdatingSame = Boolean(forceCustomPublish && state.publishedSlug && (!desiredSlug || desiredSlug === state.publishedSlug) && pin && state.publishedHasPin);
    const payload = { portfolio: cleaned };
    if (pin) payload.edit_pin = pin;
    if (isUpdatingSame) payload.update_slug = state.publishedSlug;
    else if (forceCustomPublish && desiredSlug) payload.custom_slug = desiredSlug;

    state.publishingPromise = (async () => {
      try {
        const res = await fetch("/api/publish", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || !data.url) throw new Error(data.error || "Could not create short link.");
        state.publishedSlug = data.id;
        state.publishedHasPin = Boolean(data.has_pin);
        state.publishedFingerprint = fingerprint;
        if ($("customSlugInput")) $("customSlugInput").value = data.id;
        const statusMsg = data.updated ? `Updated same live link /p/${data.id}!` : (data.has_pin ? `Saved /p/${data.id} with Edit PIN!` : `Created /p/${data.id}!`);
        if ($("slugStatusText")) { $("slugStatusText").className = "tiny-label slug-ok"; $("slugStatusText").textContent = statusMsg; }
        setShareUi(
          data.url,
          data.has_pin ? "PIN-protected short link" : "permanent short link",
          `Short link: ${data.url.length} chars (WhatsApp ready)`,
          ""
        );
        saveDraft();
        refreshViewsCount(data.id);
        if (forceCustomPublish) showToast(statusMsg, "success");
        return data.url;
      } catch (err) {
        if (forceCustomPublish) {
          showToast(err.message, "error");
          if ($("slugStatusText")) { $("slugStatusText").className = "tiny-label slug-bad"; $("slugStatusText").textContent = err.message; }
          if (state.shareUrl) $("shareLinkInput").value = state.shareUrl;
          return state.shareUrl;
        }
        const { token, mode } = await encodePortfolioHash(state.portfolio);
        const fallbackUrl = `${window.location.origin}${window.location.pathname}${SHARE_PREFIX}${token}`;
        setShareUi(
          fallbackUrl,
          mode + " (fallback)",
          `Link size: ${(fallbackUrl.length / 1024).toFixed(2)} KB (${fallbackUrl.length} chars)`,
          `Short link server unavailable (${err.message}). Using backup long link — download .html if chat apps cut it.`
        );
        return fallbackUrl;
      } finally {
        state.publishingPromise = null;
      }
    })();
    return state.publishingPromise;
  }
  async function loadInboxMessages() {
    const slug = ($("customSlugInput").value.trim() || state.publishedSlug || "").toLowerCase();
    const pin = $("editPinInput").value.trim();
    const list = $("inboxList");
    if (!slug || !pin) { showToast("Enter your link username and Edit PIN first.", "error"); return; }
    list.innerHTML = '<p class="muted small" style="margin:0;">Loading messages...</p>';
    try {
      const r = await fetch(`/api/messages/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ edit_pin: pin }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Could not load messages.");
      const msgs = d.messages || [];
      if (!msgs.length) { list.innerHTML = '<p class="muted small" style="margin:0;">No visitor messages yet on /p/' + esc(slug) + '.</p>'; return; }
      list.innerHTML = msgs.map((m) => `<div class="inbox-item">
        <div class="inbox-head"><strong>${esc(m.name)}</strong><a href="mailto:${esc(m.email)}" class="link-accent">${esc(m.email)}</a></div>
        <p class="inbox-msg">${esc(m.message)}</p>
      </div>`).join("");
    } catch (e) { list.innerHTML = `<p class="slug-bad small" style="margin:0;">${esc(e.message)}</p>`; }
  }

  function downloadFile(c, f, m) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([c], { type: m })); a.download = f;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 100);
  }
  function setSelectedFile(f) {
    state.selectedFile = f;
    const c = $("selectedFileLabel");
    c.textContent = `${f.name} (${(f.size / 1024).toFixed(1)} KB)`;
    c.classList.remove("hidden");
  }

  /* ---------- Bind Events ---------- */
  function bindEvents() {
    $("themeToggle").addEventListener("click", () => applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark"));
    $("brandLink").addEventListener("click", (e) => { e.preventDefault(); switchTab("upload"); });
    $("newCvBtn").addEventListener("click", () => { state.selectedFile = null; $("selectedFileLabel").classList.add("hidden"); $("cvFileInput").value = ""; switchTab("upload"); });
    document.querySelectorAll(".nav-btn, .mb-btn").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));

    // Mobile Studio Mode Switcher (Preview | Design | Edit)
    document.querySelectorAll(".m-studio-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pane = btn.dataset.mPane;
        $("tab-portfolio").setAttribute("data-mobile-pane", pane);
        document.querySelectorAll(".m-studio-btn").forEach((b) => b.classList.toggle("active", b === btn));
        if (pane === "preview") renderPortfolioPreview();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    const dz = $("dropzone"), fi = $("cvFileInput");
    dz.addEventListener("click", () => fi.click());
    dz.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fi.click(); } });
    dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("dragover"); });
    dz.addEventListener("dragleave", () => dz.classList.remove("dragover"));
    dz.addEventListener("drop", (e) => { e.preventDefault(); dz.classList.remove("dragover"); if (e.dataTransfer.files && e.dataTransfer.files[0]) setSelectedFile(e.dataTransfer.files[0]); });
    fi.addEventListener("change", () => { if (fi.files && fi.files[0]) setSelectedFile(fi.files[0]); });

    $("parseBtn").addEventListener("click", parseUploadedOrPasted);
    $("sampleBtn").addEventListener("click", loadSample);
    $("restoreDraftBtn").addEventListener("click", () => {
      try {
        const sv = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
        if (sv && sv.portfolio) {
          state.source = sv.source || "Saved Draft"; state.rawText = sv.rawText || buildTextFromPortfolio(sv.portfolio);
          state.portfolio = ensureDefaults(sv.portfolio); state.analysis = sv.analysis;
          state.publishedSlug = sv.publishedSlug || ""; state.publishedHasPin = Boolean(sv.publishedHasPin); state.shareUrl = sv.shareUrl || "";
          if (state.publishedSlug && $("customSlugInput")) $("customSlugInput").value = state.publishedSlug;
          enableWorkspaceTabs(true); updateAtsNavBadge(); if (state.analysis) renderAnalysis(); populateEditor(); switchTab("portfolio");
          showToast("Draft restored!", "success");
        }
      } catch (_e) { showToast("Could not restore draft.", "error"); }
    });

    // 288 Templates Gallery
    $("openGalleryBtn").addEventListener("click", openGallery);
    $("closeGalleryBtn").addEventListener("click", closeGallery);
    $("randomDesignBtn").addEventListener("click", () => {
      const tpl = R.TEMPLATES[Math.floor(Math.random() * R.TEMPLATES.length)];
      applyTemplate(tpl);
    });
    $("gallerySearch").addEventListener("input", (e) => { state.gallerySearch = e.target.value; renderGalleryGrid(); });
    $("galleryToneFilter").addEventListener("change", (e) => { state.galleryTone = e.target.value; renderGalleryGrid(); });
    $("galleryLayoutFilters").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-g-layout]"); if (!btn) return;
      state.galleryLayout = btn.dataset.gLayout;
      $("galleryLayoutFilters").querySelectorAll(".mini-chip").forEach((c) => c.classList.toggle("active", c === btn));
      renderGalleryGrid();
    });
    $("templateGalleryGrid").addEventListener("click", (e) => {
      const card = e.target.closest("[data-tpl-id]"); if (!card) return;
      const tpl = R.TEMPLATES.find((t) => t.id === card.dataset.tplId);
      if (tpl) {
      applyTemplate(tpl);
      closeGallery();
      if (window.innerWidth <= 768) {
        $("tab-portfolio").setAttribute("data-mobile-pane", "preview");
        document.querySelectorAll(".m-studio-btn").forEach((b) => b.classList.toggle("active", b.dataset.mPane === "preview"));
      }
    }
    });

    // Drag & Edit Toggle
    $("toggleEditModeBtn").addEventListener("click", () => {
      state.editMode = !state.editMode;
      const b = $("toggleEditModeBtn");
      b.textContent = state.editMode ? "Drag & Edit: ON" : "Drag & Edit: OFF";
      b.classList.toggle("active-pill", state.editMode);
      renderPortfolioPreview();
    });

    // Quick Layout, Theme, Font, Style Tweaks
    document.querySelectorAll(".layout-card").forEach((c) => c.addEventListener("click", () => {
      if (!state.portfolio) return;
      state.portfolio.layout = c.dataset.layout; syncDesignChips(); renderPortfolioPreview(); saveDraft();
    }));
    document.querySelectorAll(".swatch-btn").forEach((b) => b.addEventListener("click", () => {
      if (!state.portfolio) return;
      state.portfolio.theme = b.dataset.pfTheme; state.portfolio.customAccent = ""; syncDesignChips(); renderPortfolioPreview(); saveDraft();
    }));
    document.querySelectorAll(".font-btn").forEach((b) => b.addEventListener("click", () => {
      if (!state.portfolio) return;
      state.portfolio.font = b.dataset.font; syncDesignChips(); renderPortfolioPreview(); saveDraft();
    }));
    document.querySelectorAll("[data-card-style]").forEach((b) => b.addEventListener("click", () => {
      if (!state.portfolio) return;
      state.portfolio.cardStyle = b.dataset.cardStyle; syncDesignChips(); renderPortfolioPreview(); saveDraft();
    }));
    document.querySelectorAll("[data-bg-pattern]").forEach((b) => b.addEventListener("click", () => {
      if (!state.portfolio) return;
      state.portfolio.bgPattern = b.dataset.bgPattern; syncDesignChips(); renderPortfolioPreview(); saveDraft();
    }));
    document.querySelectorAll("[data-spacing]").forEach((b) => b.addEventListener("click", () => {
      if (!state.portfolio) return;
      state.portfolio.spacing = b.dataset.spacing; syncDesignChips(); renderPortfolioPreview(); saveDraft();
    }));
    $("customAccentInput").addEventListener("input", (e) => {
      if (!state.portfolio) return;
      state.portfolio.customAccent = e.target.value; syncDesignChips(); renderPortfolioPreview(); saveDraft();
    });
    $("resetAccentBtn").addEventListener("click", () => {
      if (!state.portfolio) return;
      state.portfolio.customAccent = ""; syncDesignChips(); renderPortfolioPreview(); saveDraft();
    });

    // Sidebar Drag & Drop Section Order List
    const ol = $("sectionOrderList");
    ol.addEventListener("dragstart", (e) => {
      const item = e.target.closest(".order-item"); if (!item) return;
      state.dragSectionKey = item.dataset.orderKey; item.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
    });
    ol.addEventListener("dragover", (e) => {
      e.preventDefault();
      const item = e.target.closest(".order-item");
      if (item && item.dataset.orderKey !== state.dragSectionKey) item.classList.add("drag-over");
    });
    ol.addEventListener("dragleave", (e) => {
      const item = e.target.closest(".order-item"); if (item) item.classList.remove("drag-over");
    });
    ol.addEventListener("drop", (e) => {
      e.preventDefault();
      const item = e.target.closest(".order-item");
      if (item) {
        item.classList.remove("drag-over");
        if (state.dragSectionKey && item.dataset.orderKey !== state.dragSectionKey) moveSection(state.dragSectionKey, item.dataset.orderKey);
      }
    });
    ol.addEventListener("dragend", () => {
      state.dragSectionKey = null;
      ol.querySelectorAll(".order-item").forEach((el) => el.classList.remove("dragging", "drag-over"));
    });
    ol.addEventListener("click", (e) => {
      const mv = e.target.closest("[data-ord-move]");
      if (mv) { moveSection(mv.dataset.ordKey, mv.dataset.ordMove); return; }
      const hd = e.target.closest("[data-ord-hide]");
      if (hd) toggleHideSection(hd.dataset.ordHide);
    });

    // Photo Uploader
    $("uploadPhotoBtn").addEventListener("click", () => $("photoFileInput").click());
    $("photoFileInput").addEventListener("change", async () => {
      const f = $("photoFileInput").files && $("photoFileInput").files[0]; if (!f) return;
      try {
        $("uploadPhotoBtn").textContent = "Processing...";
        state.portfolio.photo = await compressImageFile(f); $("edPhotoUrl").value = "";
        updateEditorPhotoThumb(); renderPortfolioPreview(); saveDraft(); showToast("Profile photo added!", "success");
      } catch (e) { showToast(e.message, "error"); }
      finally { $("uploadPhotoBtn").textContent = "Upload Photo"; $("photoFileInput").value = ""; }
    });
    $("removePhotoBtn").addEventListener("click", () => { if (!state.portfolio) return; state.portfolio.photo = ""; $("edPhotoUrl").value = ""; updateEditorPhotoThumb(); renderPortfolioPreview(); saveDraft(); });
    $("edPhotoUrl").addEventListener("input", () => { if (!state.portfolio) return; state.portfolio.photo = $("edPhotoUrl").value.trim(); updateEditorPhotoThumb(); renderPortfolioPreview(); saveDraft(); });
    document.querySelectorAll(".shape-btn").forEach((b) => b.addEventListener("click", () => { if (!state.portfolio) return; state.portfolio.photoShape = b.dataset.shape; updateEditorPhotoThumb(); renderPortfolioPreview(); saveDraft(); }));

    // Preview & Full-Screen Modal
    document.querySelectorAll(".preview-btn").forEach((b) => b.addEventListener("click", () => { document.querySelectorAll(".preview-btn").forEach((x) => x.classList.toggle("active", x === b)); $("previewWrapper").className = "preview-wrapper " + b.dataset.preview; }));
    $("openFullPreviewBtn").addEventListener("click", openFullPreviewModal);
    $("openFullModalBtn").addEventListener("click", openFullPreviewModal);
    $("sharePreviewFirstBtn").addEventListener("click", openFullPreviewModal);
    $("closeModalBtn").addEventListener("click", closeFullPreviewModal);
    $("modalShareBtn").addEventListener("click", () => { closeFullPreviewModal(); switchTab("share"); });

    $("printReportBtn").addEventListener("click", () => window.print());
    $("goPortfolioBtn").addEventListener("click", () => switchTab("portfolio"));
    $("goShareBtn").addEventListener("click", () => switchTab("share"));
    $("matchJdBtn").addEventListener("click", () => reanalyzeWithJd(false));
    $("reanalyzeBtn").addEventListener("click", () => reanalyzeWithJd(true));

    ["edName", "edRole", "edSummary", "edEmail", "edPhone", "edLocation", "edWebsite", "edGithub", "edLinkedin", "edSkills", "edCerts"].forEach((id) => $(id).addEventListener("input", onProfileInput));

    $("addExpBtn").addEventListener("click", () => { state.portfolio.experience = state.portfolio.experience || []; state.portfolio.experience.unshift({ role: "New Role", company: "Company", period: "2026 - Present", highlights: ["Describe your impact with a metric."] }); renderExperienceEditor(); renderPortfolioPreview(); saveDraft(); });
    $("addProjBtn").addEventListener("click", () => { state.portfolio.projects = state.portfolio.projects || []; state.portfolio.projects.unshift({ name: "New Project", tech: "Python, React", link: "", description: "What it does and why it matters." }); renderProjectsEditor(); renderPortfolioPreview(); saveDraft(); });
    $("addEduBtn").addEventListener("click", () => { state.portfolio.education = state.portfolio.education || []; state.portfolio.education.unshift({ degree: "Degree Name", school: "University", period: "2022 - 2026", details: "" }); renderEducationEditor(); renderPortfolioPreview(); saveDraft(); });

    $("tab-portfolio").addEventListener("input", (e) => {
      const t = e.target, idx = Number(t.dataset.idx);
      if (t.dataset.expField) state.portfolio.experience[idx][t.dataset.expField] = t.dataset.expField === "highlights" ? t.value.split("\n").filter(Boolean) : t.value;
      else if (t.dataset.projField) state.portfolio.projects[idx][t.dataset.projField] = t.value;
      else if (t.dataset.eduField) state.portfolio.education[idx][t.dataset.eduField] = t.value;
      else return;
      renderPortfolioPreview(); saveDraft();
    });
    $("tab-portfolio").addEventListener("click", (e) => {
      const t = e.target;
      if (t.dataset.delExp !== undefined) { state.portfolio.experience.splice(Number(t.dataset.delExp), 1); renderExperienceEditor(); renderPortfolioPreview(); saveDraft(); }
      else if (t.dataset.delProj !== undefined) { state.portfolio.projects.splice(Number(t.dataset.delProj), 1); renderProjectsEditor(); renderPortfolioPreview(); saveDraft(); }
      else if (t.dataset.delEdu !== undefined) { state.portfolio.education.splice(Number(t.dataset.delEdu), 1); renderEducationEditor(); renderPortfolioPreview(); saveDraft(); }
    });

    $("copyLinkBtn").addEventListener("click", async () => {
      const url = await updateShareLink(false);
      if (!url) return;
      try { await navigator.clipboard.writeText(url); showToast("Short portfolio link copied!", "success"); }
      catch (_e) { $("shareLinkInput").select(); document.execCommand("copy"); showToast("Short portfolio link copied!", "success"); }
    });
    $("checkSlugBtn").addEventListener("click", checkCustomSlugAvailability);
    $("publishCustomBtn").addEventListener("click", () => updateShareLink(true));
    $("refreshViewsBtn").addEventListener("click", () => refreshViewsCount());
    $("loadInboxBtn").addEventListener("click", loadInboxMessages);
    if ($("rewriteList")) {
      $("rewriteList").addEventListener("click", async (e) => {
        const suggestions = (state.analysis && state.analysis.rewrite_suggestions) || [];
        const cp = e.target.closest("[data-rw-copy]");
        if (cp) {
          const item = suggestions[Number(cp.dataset.rwCopy)];
          if (item) {
            try { await navigator.clipboard.writeText(item.suggested); showToast("Rewritten bullet copied!", "success"); }
            catch (_e) { showToast("Copy manually from card.", "error"); }
          }
          return;
        }
        const ap = e.target.closest("[data-rw-apply]");
        if (ap && state.portfolio) {
          const item = suggestions[Number(ap.dataset.rwApply)];
          if (!item) return;
          let replaced = false;
          (state.portfolio.experience || []).forEach((exp) => {
            if (!Array.isArray(exp.highlights)) return;
            exp.highlights = exp.highlights.map((h) => {
              if (!replaced && h.trim() === item.original.trim()) { replaced = true; return item.suggested; }
              return h;
            });
          });
          if (replaced) {
            renderExperienceEditor(); renderPortfolioPreview(); saveDraft();
            showToast("Bullet upgraded in your portfolio!", "success");
          } else {
            showToast("Open Portfolio > Edit to paste this bullet.", "success");
          }
        }
      });
    }
    $("openShareTabBtn").addEventListener("click", async () => {
      const url = await updateShareLink(false);
      if (url) window.open(url, "_blank", "noopener,noreferrer");
    });
    $("downloadHtmlBtn").addEventListener("click", () => {
      const slug = (state.portfolio.name || "portfolio").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "portfolio";
      downloadFile(R.buildStandaloneHtml(state.portfolio), `${slug}-portfolio.html`, "text/html;charset=utf-8");
      showToast("Standalone portfolio HTML downloaded!", "success");
    });
    $("downloadJsonBtn").addEventListener("click", () => {
      const slug = (state.portfolio.name || "portfolio").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "portfolio";
      downloadFile(JSON.stringify(cleanPortfolioForShare(state.portfolio), null, 2), `${slug}-portfolio.json`, "application/json");
      showToast("Portfolio JSON downloaded!", "success");
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!$("templateGalleryModal").classList.contains("hidden")) closeGallery();
        else if (!$("fullPreviewModal").classList.contains("hidden")) closeFullPreviewModal();
      }
    });
    // Keep shared #p=... hash intact & smoothly scroll inside portfolio previews/public view
    document.addEventListener("click", (e) => {
      const link = e.target.closest('a[href^="#pf-"]');
      if (!link) return;
      const mount = link.closest("#publicPortfolioMount, #modalPortfolioMount, #portfolioPreview");
      if (!mount) return;
      const targetId = link.getAttribute("href").slice(1);
      const target = targetId ? mount.querySelector('[id="' + targetId.replace(/"/g, "") + '"]') : null;
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
    window.addEventListener("hashchange", checkPublicRoute);
  }

  initTheme(); bindEvents(); checkDraftBanner(); checkPublicRoute();
})();
