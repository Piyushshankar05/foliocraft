/* FolioCraft — Frontend controller, photo compression, 4-layout design studio, full-screen preview, and gzip share links. */
(function () {
  "use strict";

  const THEME_KEY = "fc-theme-v1";
  const DRAFT_KEY = "fc-draft-v2";
  const SHARE_PREFIX = "#p=";

  const state = {
    source: "",
    rawText: "",
    portfolio: null,
    analysis: null,
    selectedFile: null,
    shareUrl: "",
    activeTab: "upload",
    toastTimer: null,
  };

  const $ = (id) => document.getElementById(id);
  const esc = window.FolioRenderer.escapeHtml;

  /* ---------- App Theme ---------- */
  function applyTheme(theme) {
    const t = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", t);
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch (_e) {}
    $("themeIconSun").classList.toggle("hidden", t !== "dark");
    $("themeIconMoon").classList.toggle("hidden", t !== "light");
  }

  function initTheme() {
    let saved = "dark";
    try {
      saved = localStorage.getItem(THEME_KEY) || "dark";
    } catch (_e) {}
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
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === "tab-" + tabName);
    });
    if (tabName === "portfolio") renderPortfolioPreview();
    if (tabName === "share") updateShareLink();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function enableWorkspaceTabs(enabled) {
    document.querySelectorAll("[data-requires-cv='true']").forEach((btn) => {
      btn.disabled = !enabled;
    });
    $("newCvBtn").classList.toggle("hidden", !enabled);
  }

  function updateAtsNavBadge() {
    const btn = $("atsNavBtn");
    if (state.analysis && typeof state.analysis.score === "number") {
      btn.textContent = `ATS (${state.analysis.score})`;
    } else {
      btn.textContent = "ATS Analyzer";
    }
  }

  /* ---------- Client-side Photo Compression (HTML5 Canvas) ---------- */
  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read image file."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Invalid image file."));
        img.onload = () => {
          const maxSize = 180;
          const side = Math.min(img.width, img.height);
          const sx = (img.width - side) / 2;
          const sy = (img.height - side) / 2;
          const target = Math.min(maxSize, side);
          const canvas = document.createElement("canvas");
          canvas.width = target;
          canvas.height = target;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, sx, sy, side, side, 0, 0, target, target);
          let dataUrl = canvas.toDataURL("image/jpeg", 0.72);
          if (dataUrl.length > 18000) {
            dataUrl = canvas.toDataURL("image/jpeg", 0.56);
          }
          resolve(dataUrl);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function updateEditorPhotoThumb() {
    const p = state.portfolio;
    if (!p) return;
    const thumb = $("editorPhotoPreview");
    const shape = p.photoShape || "rounded";
    const radius = shape === "circle" ? "50%" : shape === "square" ? "6px" : "16px";
    thumb.style.borderRadius = radius;
    const src = window.FolioRenderer.sanitizeImageSrc(p.photo);
    if (src) {
      thumb.innerHTML = `<img src="${esc(src)}" alt="Preview" />`;
      $("removePhotoBtn").classList.remove("hidden");
      const kb = (src.length / 1024).toFixed(1);
      $("photoSizeNote").textContent = src.startsWith("data:")
        ? `Photo ready (${kb} KB embedded — works offline & in links)`
        : "Using external photo URL (keeps share link super short)";
    } else {
      const parts = String(p.name || "FC").trim().split(/\s+/).filter(Boolean);
      thumb.textContent = ((parts[0] || "F")[0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
      $("removePhotoBtn").classList.add("hidden");
      $("photoSizeNote").textContent = "Auto-resized for crisp look & fast sharing";
    }
    document.querySelectorAll(".shape-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.shape === shape);
    });
  }

  /* ---------- Full-Screen Preview Modal ---------- */
  function openFullPreviewModal() {
    if (!state.portfolio) return;
    const p = state.portfolio;
    $("modalPortfolioStyle").textContent = window.FolioRenderer.getPortfolioCss(
      p.theme || "obsidian",
      p.font || "sans",
      p.layout || "split",
      "#modalPortfolioMount"
    );
    $("modalPortfolioMount").innerHTML = window.FolioRenderer.renderPortfolioInner(p);
    $("fullPreviewModal").classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  function closeFullPreviewModal() {
    $("fullPreviewModal").classList.add("hidden");
    document.body.style.overflow = "";
  }

  /* ---------- Base64URL + Gzip Share Link ---------- */
  function bytesToBase64Url(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function base64UrlToBytes(str) {
    let b64 = str.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function cleanPortfolioForShare(p) {
    return {
      layout: p.layout || "split",
      theme: p.theme || "obsidian",
      font: p.font || "sans",
      photo: p.photo || "",
      photoShape: p.photoShape || "rounded",
      name: p.name || "",
      role: p.role || "",
      summary: p.summary || "",
      email: p.email || "",
      phone: p.phone || "",
      location: p.location || "",
      github: p.github || "",
      linkedin: p.linkedin || "",
      website: p.website || "",
      skills: (p.skills || []).filter(Boolean),
      experience: (p.experience || []).filter((e) => e && (e.role || e.company)),
      projects: (p.projects || []).filter((x) => x && x.name),
      education: (p.education || []).filter((e) => e && (e.degree || e.school)),
      certifications: (p.certifications || []).filter(Boolean),
    };
  }

  async function encodePortfolioHash(portfolio) {
    const raw = new TextEncoder().encode(JSON.stringify(cleanPortfolioForShare(portfolio)));
    if (typeof CompressionStream !== "undefined") {
      const cs = new CompressionStream("gzip");
      const w = cs.writable.getWriter();
      w.write(raw);
      w.close();
      const comp = new Uint8Array(await new Response(cs.readable).arrayBuffer());
      return { token: "gz." + bytesToBase64Url(comp), mode: "gzip compressed" };
    }
    return { token: "raw." + bytesToBase64Url(raw), mode: "base64 encoded" };
  }

  async function decodePortfolioHash(token) {
    if (token.startsWith("gz.")) {
      if (typeof DecompressionStream === "undefined") {
        throw new Error("Your browser cannot decode compressed portfolio links.");
      }
      const ds = new DecompressionStream("gzip");
      const w = ds.writable.getWriter();
      w.write(base64UrlToBytes(token.slice(3)));
      w.close();
      return JSON.parse(await new Response(ds.readable).text());
    }
    const raw = token.startsWith("raw.") ? token.slice(4) : token;
    return JSON.parse(new TextDecoder().decode(base64UrlToBytes(raw)));
  }

  /* ---------- Draft Persistence ---------- */
  function saveDraft() {
    if (!state.portfolio) return;
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          source: state.source,
          rawText: state.rawText,
          portfolio: state.portfolio,
          analysis: state.analysis,
        })
      );
    } catch (_e) {}
  }

  function checkDraftBanner() {
    try {
      $("resumeDraftBanner").classList.toggle("hidden", !localStorage.getItem(DRAFT_KEY));
    } catch (_e) {}
  }

  function buildTextFromPortfolio(p) {
    const lines = [p.name, p.role, p.location, p.email, p.phone, p.github, p.linkedin, p.website];
    if (p.summary) lines.push("\nSummary\n" + p.summary);
    if ((p.skills || []).length) lines.push("\nSkills\n" + p.skills.join(", "));
    if ((p.experience || []).length) {
      lines.push("\nExperience");
      p.experience.forEach((e) => {
        lines.push(`${e.role} | ${e.company} | ${e.period}`);
        (e.highlights || []).forEach((h) => lines.push("- " + h));
      });
    }
    if ((p.projects || []).length) {
      lines.push("\nProjects");
      p.projects.forEach((pr) => {
        lines.push(`${pr.name} | ${pr.tech} | ${pr.link}`);
        if (pr.description) lines.push("- " + pr.description);
      });
    }
    if ((p.education || []).length) {
      lines.push("\nEducation");
      p.education.forEach((ed) => {
        lines.push(`${ed.degree} | ${ed.school} | ${ed.period}`);
        if (ed.details) lines.push("- " + ed.details);
      });
    }
    if ((p.certifications || []).length) {
      lines.push("\nCertifications");
      p.certifications.forEach((c) => lines.push("- " + c));
    }
    return lines.filter(Boolean).join("\n");
  }

  /* ---------- Public Full-Screen Portfolio Mode ---------- */
  async function checkPublicRoute() {
    const hash = window.location.hash || "";
    if (!hash.startsWith(SHARE_PREFIX)) {
      $("appChrome").classList.remove("hidden");
      $("publicPortfolioView").classList.add("hidden");
      return false;
    }
    try {
      const data = await decodePortfolioHash(hash.slice(SHARE_PREFIX.length));
      $("dynamicPortfolioStyle").textContent = window.FolioRenderer.getPortfolioCss(
        data.theme || "obsidian",
        data.font || "sans",
        data.layout || "split",
        "#publicPortfolioMount"
      );
      $("publicPortfolioMount").innerHTML = window.FolioRenderer.renderPortfolioInner(data);
      document.title = (data.name || "Portfolio") + " — FolioCraft";
      $("appChrome").classList.add("hidden");
      $("publicPortfolioView").classList.remove("hidden");

      $("forkPublicBtn").onclick = () => {
        state.portfolio = data;
        state.source = (data.name || "shared") + " (Shared Copy)";
        state.rawText = buildTextFromPortfolio(data);
        state.analysis = null;
        window.history.replaceState(null, "", window.location.pathname);
        $("publicPortfolioView").classList.add("hidden");
        $("appChrome").classList.remove("hidden");
        document.title = "FolioCraft — CV to Portfolio & ATS Analyzer";
        enableWorkspaceTabs(true);
        updateAtsNavBadge();
        populateEditor();
        switchTab("portfolio");
        showToast("Loaded into editor! Customize and create your own link.", "success");
      };
      $("buildOwnBtn").onclick = (e) => {
        e.preventDefault();
        window.history.replaceState(null, "", window.location.pathname);
        $("publicPortfolioView").classList.add("hidden");
        $("appChrome").classList.remove("hidden");
        document.title = "FolioCraft — CV to Portfolio & ATS Analyzer";
        switchTab("upload");
      };
      return true;
    } catch (err) {
      showToast("Invalid or corrupted portfolio link: " + err.message, "error");
      window.history.replaceState(null, "", window.location.pathname);
      $("appChrome").classList.remove("hidden");
      $("publicPortfolioView").classList.add("hidden");
      return false;
    }
  }

  /* ---------- API Calls ---------- */
  async function loadSample() {
    const btn = $("sampleBtn");
    btn.disabled = true;
    btn.textContent = "Building...";
    try {
      const res = await fetch("/api/sample");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load sample CV.");
      applyParsedData(data);
      showToast("Portfolio ready! Upload your photo, pick a layout, and preview it.", "success");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Try Sample CV";
    }
  }

  async function parseUploadedOrPasted() {
    const btn = $("parseBtn");
    const file = state.selectedFile;
    const text = $("cvTextInput").value.trim();
    const jd = $("initialJdInput").value.trim();
    if (!file && text.length < 20) {
      showToast("Please upload a CV file or paste at least 20 characters of text.", "error");
      return;
    }
    btn.disabled = true;
    btn.textContent = "Building Portfolio...";
    try {
      let res;
      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("job_description", jd);
        res = await fetch("/api/parse", { method: "POST", body: fd });
      } else {
        res = await fetch("/api/parse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, job_description: jd, filename: "pasted_cv.txt" }),
        });
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Parsing failed.");
      if (jd) $("jdInput").value = jd;
      applyParsedData(data);
      showToast("Portfolio built! Customize design & add your photo before sharing.", "success");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Build My Portfolio →";
    }
  }

  async function reanalyzeWithJd(useEdited) {
    const jd = $("jdInput").value.trim();
    const rawText = useEdited ? buildTextFromPortfolio(state.portfolio) : state.rawText;
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: rawText,
          job_description: jd,
          portfolio: useEdited ? state.portfolio : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis failed.");
      state.analysis = data.analysis;
      renderAnalysis();
      updateAtsNavBadge();
      saveDraft();
      if (useEdited) {
        switchTab("analyzer");
        showToast("Updated ATS score from your edited portfolio!", "success");
      } else {
        showToast("Keyword match updated!", "success");
      }
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function applyParsedData(data) {
    state.source = data.source || "resume";
    state.rawText = data.raw_text || "";
    state.portfolio = Object.assign(
      { layout: "split", theme: "obsidian", font: "sans", photo: "", photoShape: "rounded" },
      data.portfolio || {}
    );
    state.analysis = data.analysis;
    enableWorkspaceTabs(true);
    updateAtsNavBadge();
    renderAnalysis();
    populateEditor();
    saveDraft();
    // Show the actual portfolio FIRST so user can design & preview before sharing!
    switchTab("portfolio");
  }

  /* ---------- Render ATS Analyzer ---------- */
  function renderAnalysis() {
    const a = state.analysis;
    if (!a) return;
    $("analysisSourceLabel").textContent = state.source || "your CV";
    $("atsScoreValue").textContent = a.score;
    $("atsGradeBadge").textContent = a.grade;
    $("wordCountStat").textContent = `${a.word_count} words`;
    $("metricsCountStat").textContent = `${a.metrics_count} metrics`;

    const circ = 2 * Math.PI * 52;
    const arc = $("scoreRingArc");
    arc.style.strokeDashoffset = circ * (1 - a.score / 100);
    arc.style.stroke = a.score >= 80 ? "#10b981" : a.score >= 60 ? "#3b82f6" : a.score >= 45 ? "#f59e0b" : "#ef4444";

    $("breakdownList").innerHTML = (a.breakdown || [])
      .map((i) => `<div><div class="breakdown-row-top"><span>${esc(i.label)}</span><strong>${i.score} / ${i.max}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${i.max ? Math.round((i.score / i.max) * 100) : 0}%"></div></div></div>`)
      .join("");
    $("contactChecks").innerHTML = (a.contact_checks || [])
      .map((c) => `<div class="check-item"><span>${esc(c.label)}</span><span class="${c.ok ? "badge-ok" : "badge-miss"}">${c.ok ? "Found" : "Missing"}</span></div>`)
      .join("");
    $("sectionChecks").innerHTML = (a.section_checks || [])
      .map((c) => `<div class="check-item"><span>${esc(c.label)}</span><span class="${c.ok ? "badge-ok" : "badge-miss"}">${c.ok ? "Found" : "Missing"}</span></div>`)
      .join("");
    $("tipsList").innerHTML = (a.tips || [])
      .map((t) => `<div class="tip-item ${esc(t.priority)}"><div class="tip-title">${esc(t.title)}</div><div class="tip-detail">${esc(t.detail)}</div></div>`)
      .join("");

    const jdBox = $("jdResults");
    if (a.jd_match) {
      const m = a.jd_match;
      jdBox.classList.remove("hidden");
      jdBox.innerHTML = `<div class="jd-score-line"><strong>Keyword Match Score: ${m.match_score}%</strong><span class="muted">${m.matched_keywords.length} of ${m.total_keywords} keywords matched</span></div>
        <div class="bar-track" style="margin-bottom:10px;"><div class="bar-fill" style="width:${m.match_score}%"></div></div>
        <div class="kw-group-label">Matched Keywords (${m.matched_keywords.length})</div>
        <div class="kw-wrap">${m.matched_keywords.length ? m.matched_keywords.map((k) => `<span class="kw-chip kw-matched">${esc(k)}</span>`).join("") : '<span class="muted small">None matched yet</span>'}</div>
        <div class="kw-group-label">Missing Keywords (${m.missing_keywords.length})</div>
        <div class="kw-wrap">${m.missing_keywords.length ? m.missing_keywords.map((k) => `<span class="kw-chip kw-missing">${esc(k)}</span>`).join("") : '<span class="muted small">Great! All top keywords are present.</span>'}</div>`;
    } else {
      jdBox.classList.add("hidden");
      jdBox.innerHTML = "";
    }
  }

  /* ---------- Editor Population ---------- */
  function populateEditor() {
    const p = state.portfolio;
    if (!p) return;
    $("edName").value = p.name || "";
    $("edRole").value = p.role || "";
    $("edSummary").value = p.summary || "";
    $("edEmail").value = p.email || "";
    $("edPhone").value = p.phone || "";
    $("edLocation").value = p.location || "";
    $("edWebsite").value = p.website || "";
    $("edGithub").value = p.github || "";
    $("edLinkedin").value = p.linkedin || "";
    $("edPhotoUrl").value = p.photo && !p.photo.startsWith("data:") ? p.photo : "";
    $("edSkills").value = (p.skills || []).join(", ");
    $("edCerts").value = (p.certifications || []).join("\n");

    document.querySelectorAll(".layout-card").forEach((c) => c.classList.toggle("active", c.dataset.layout === (p.layout || "split")));
    document.querySelectorAll(".swatch-btn").forEach((c) => c.classList.toggle("active", c.dataset.pfTheme === (p.theme || "obsidian")));
    document.querySelectorAll(".font-btn").forEach((c) => c.classList.toggle("active", c.dataset.font === (p.font || "sans")));

    updateEditorPhotoThumb();
    renderExperienceEditor();
    renderProjectsEditor();
    renderEducationEditor();
    renderPortfolioPreview();
  }

  function renderExperienceEditor() {
    $("edExperienceList").innerHTML = (state.portfolio.experience || [])
      .map((exp, i) => `<div class="repeat-item" data-idx="${i}">
        <div class="repeat-item-head"><span>Experience #${i + 1}</span><button type="button" class="btn-del" data-del-exp="${i}">Remove</button></div>
        <div class="field-grid">
          <label class="field"><span>Role</span><input class="input" data-exp-field="role" data-idx="${i}" value="${esc(exp.role || "")}" /></label>
          <label class="field"><span>Company</span><input class="input" data-exp-field="company" data-idx="${i}" value="${esc(exp.company || "")}" /></label>
        </div>
        <label class="field"><span>Period</span><input class="input" data-exp-field="period" data-idx="${i}" value="${esc(exp.period || "")}" /></label>
        <label class="field"><span>Highlights (one per line)</span><textarea class="textarea" rows="3" data-exp-field="highlights" data-idx="${i}">${esc((exp.highlights || []).join("\n"))}</textarea></label>
      </div>`)
      .join("");
  }

  function renderProjectsEditor() {
    $("edProjectsList").innerHTML = (state.portfolio.projects || [])
      .map((pr, i) => `<div class="repeat-item" data-idx="${i}">
        <div class="repeat-item-head"><span>Project #${i + 1}</span><button type="button" class="btn-del" data-del-proj="${i}">Remove</button></div>
        <div class="field-grid">
          <label class="field"><span>Project Name</span><input class="input" data-proj-field="name" data-idx="${i}" value="${esc(pr.name || "")}" /></label>
          <label class="field"><span>Tech Stack</span><input class="input" data-proj-field="tech" data-idx="${i}" value="${esc(pr.tech || "")}" /></label>
        </div>
        <label class="field"><span>Link</span><input class="input" data-proj-field="link" data-idx="${i}" value="${esc(pr.link || "")}" placeholder="https://github.com/..." /></label>
        <label class="field"><span>Description</span><textarea class="textarea" rows="2" data-proj-field="description" data-idx="${i}">${esc(pr.description || "")}</textarea></label>
      </div>`)
      .join("");
  }

  function renderEducationEditor() {
    $("edEducationList").innerHTML = (state.portfolio.education || [])
      .map((ed, i) => `<div class="repeat-item" data-idx="${i}">
        <div class="repeat-item-head"><span>Education #${i + 1}</span><button type="button" class="btn-del" data-del-edu="${i}">Remove</button></div>
        <label class="field"><span>Degree</span><input class="input" data-edu-field="degree" data-idx="${i}" value="${esc(ed.degree || "")}" /></label>
        <div class="field-grid">
          <label class="field"><span>School / University</span><input class="input" data-edu-field="school" data-idx="${i}" value="${esc(ed.school || "")}" /></label>
          <label class="field"><span>Year / Period</span><input class="input" data-edu-field="period" data-idx="${i}" value="${esc(ed.period || "")}" /></label>
        </div>
        <label class="field"><span>Details</span><input class="input" data-edu-field="details" data-idx="${i}" value="${esc(ed.details || "")}" /></label>
      </div>`)
      .join("");
  }

  function renderPortfolioPreview() {
    if (!state.portfolio) return;
    const p = state.portfolio;
    $("dynamicPortfolioStyle").textContent = window.FolioRenderer.getPortfolioCss(
      p.theme || "obsidian",
      p.font || "sans",
      p.layout || "split",
      "#portfolioPreview"
    );
    $("portfolioPreview").innerHTML = window.FolioRenderer.renderPortfolioInner(p);
    const slug = (p.name || "portfolio").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "portfolio";
    $("previewUrlBar").textContent = `${window.location.host || "foliocraft-ten.vercel.app"}/#p=${slug}...`;
  }

  function onProfileInput() {
    if (!state.portfolio) return;
    const p = state.portfolio;
    p.name = $("edName").value;
    p.role = $("edRole").value;
    p.summary = $("edSummary").value;
    p.email = $("edEmail").value;
    p.phone = $("edPhone").value;
    p.location = $("edLocation").value;
    p.website = $("edWebsite").value;
    p.github = $("edGithub").value;
    p.linkedin = $("edLinkedin").value;
    p.skills = $("edSkills").value.split(",").map((s) => s.trim()).filter(Boolean);
    p.certifications = $("edCerts").value.split("\n").map((s) => s.trim()).filter(Boolean);
    updateEditorPhotoThumb();
    renderPortfolioPreview();
    saveDraft();
  }

  /* ---------- Share & Export ---------- */
  async function updateShareLink() {
    if (!state.portfolio) return;
    const { token, mode } = await encodePortfolioHash(state.portfolio);
    const url = `${window.location.origin}${window.location.pathname}${SHARE_PREFIX}${token}`;
    state.shareUrl = url;
    $("shareLinkInput").value = url;
    $("shareLinkSize").textContent = `Link size: ${(url.length / 1024).toFixed(2)} KB (${url.length} chars)`;
    $("shareCompressionTag").textContent = mode;

    const noteEl = $("photoLinkWarning");
    if (state.portfolio.photo && state.portfolio.photo.startsWith("data:") && url.length > 10000) {
      noteEl.textContent = "Note: Your uploaded photo is embedded inside the link, making it longer. For a super short link, paste an Image URL or download the standalone .html file.";
      noteEl.classList.remove("hidden");
    } else {
      noteEl.classList.add("hidden");
    }

    const msg = encodeURIComponent(`Check out my portfolio (${state.portfolio.name || "Portfolio"}): ${url}`);
    $("whatsappShareBtn").href = `https://wa.me/?text=${msg}`;
    $("linkedinShareBtn").href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
  }

  function downloadFile(content, filename, mime) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], { type: mime }));
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 100);
  }

  function setSelectedFile(file) {
    state.selectedFile = file;
    const chip = $("selectedFileLabel");
    chip.textContent = `${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
    chip.classList.remove("hidden");
  }

  /* ---------- Events ---------- */
  function bindEvents() {
    $("themeToggle").addEventListener("click", () => {
      applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
    });
    $("brandLink").addEventListener("click", (e) => {
      e.preventDefault();
      switchTab("upload");
    });
    $("newCvBtn").addEventListener("click", () => {
      state.selectedFile = null;
      $("selectedFileLabel").classList.add("hidden");
      $("cvFileInput").value = "";
      switchTab("upload");
    });
    document.querySelectorAll(".nav-btn").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));

    // Dropzone
    const dz = $("dropzone");
    const fi = $("cvFileInput");
    dz.addEventListener("click", () => fi.click());
    dz.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fi.click();
      }
    });
    dz.addEventListener("dragover", (e) => {
      e.preventDefault();
      dz.classList.add("dragover");
    });
    dz.addEventListener("dragleave", () => dz.classList.remove("dragover"));
    dz.addEventListener("drop", (e) => {
      e.preventDefault();
      dz.classList.remove("dragover");
      if (e.dataTransfer.files && e.dataTransfer.files[0]) setSelectedFile(e.dataTransfer.files[0]);
    });
    fi.addEventListener("change", () => {
      if (fi.files && fi.files[0]) setSelectedFile(fi.files[0]);
    });

    $("parseBtn").addEventListener("click", parseUploadedOrPasted);
    $("sampleBtn").addEventListener("click", loadSample);
    $("restoreDraftBtn").addEventListener("click", () => {
      try {
        const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
        if (saved && saved.portfolio) {
          state.source = saved.source || "Saved Draft";
          state.rawText = saved.rawText || buildTextFromPortfolio(saved.portfolio);
          state.portfolio = Object.assign(
            { layout: "split", theme: "obsidian", font: "sans", photo: "", photoShape: "rounded" },
            saved.portfolio
          );
          state.analysis = saved.analysis;
          enableWorkspaceTabs(true);
          updateAtsNavBadge();
          if (state.analysis) renderAnalysis();
          populateEditor();
          switchTab("portfolio");
          showToast("Draft restored!", "success");
        }
      } catch (_e) {
        showToast("Could not restore draft.", "error");
      }
    });

    // Layout, Theme, Font Pickers
    document.querySelectorAll(".layout-card").forEach((card) => {
      card.addEventListener("click", () => {
        if (!state.portfolio) return;
        state.portfolio.layout = card.dataset.layout;
        document.querySelectorAll(".layout-card").forEach((c) => c.classList.toggle("active", c === card));
        renderPortfolioPreview();
        saveDraft();
      });
    });

    document.querySelectorAll(".swatch-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!state.portfolio) return;
        state.portfolio.theme = btn.dataset.pfTheme;
        document.querySelectorAll(".swatch-btn").forEach((c) => c.classList.toggle("active", c === btn));
        renderPortfolioPreview();
        saveDraft();
      });
    });

    document.querySelectorAll(".font-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!state.portfolio) return;
        state.portfolio.font = btn.dataset.font;
        document.querySelectorAll(".font-btn").forEach((c) => c.classList.toggle("active", c === btn));
        renderPortfolioPreview();
        saveDraft();
      });
    });

    // Photo Uploader
    $("uploadPhotoBtn").addEventListener("click", () => $("photoFileInput").click());
    $("photoFileInput").addEventListener("change", async () => {
      const f = $("photoFileInput").files && $("photoFileInput").files[0];
      if (!f) return;
      try {
        $("uploadPhotoBtn").textContent = "Processing...";
        const dataUrl = await compressImageFile(f);
        state.portfolio.photo = dataUrl;
        $("edPhotoUrl").value = "";
        updateEditorPhotoThumb();
        renderPortfolioPreview();
        saveDraft();
        showToast("Profile photo added!", "success");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        $("uploadPhotoBtn").textContent = "Upload Photo";
        $("photoFileInput").value = "";
      }
    });
    $("removePhotoBtn").addEventListener("click", () => {
      if (!state.portfolio) return;
      state.portfolio.photo = "";
      $("edPhotoUrl").value = "";
      updateEditorPhotoThumb();
      renderPortfolioPreview();
      saveDraft();
    });
    $("edPhotoUrl").addEventListener("input", () => {
      if (!state.portfolio) return;
      state.portfolio.photo = $("edPhotoUrl").value.trim();
      updateEditorPhotoThumb();
      renderPortfolioPreview();
      saveDraft();
    });
    document.querySelectorAll(".shape-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!state.portfolio) return;
        state.portfolio.photoShape = btn.dataset.shape;
        updateEditorPhotoThumb();
        renderPortfolioPreview();
        saveDraft();
      });
    });

    // Preview Controls & Full-Screen Modal
    document.querySelectorAll(".preview-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".preview-btn").forEach((b) => b.classList.toggle("active", b === btn));
        $("previewWrapper").className = "preview-wrapper " + btn.dataset.preview;
      });
    });
    $("openFullPreviewBtn").addEventListener("click", openFullPreviewModal);
    $("openFullModalBtn").addEventListener("click", openFullPreviewModal);
    $("sharePreviewFirstBtn").addEventListener("click", openFullPreviewModal);
    $("closeModalBtn").addEventListener("click", closeFullPreviewModal);
    $("modalShareBtn").addEventListener("click", () => {
      closeFullPreviewModal();
      switchTab("share");
    });

    // Navigation buttons
    $("printReportBtn").addEventListener("click", () => window.print());
    $("goPortfolioBtn").addEventListener("click", () => switchTab("portfolio"));
    $("goShareBtn").addEventListener("click", () => switchTab("share"));
    $("matchJdBtn").addEventListener("click", () => reanalyzeWithJd(false));
    $("reanalyzeBtn").addEventListener("click", () => reanalyzeWithJd(true));

    // Profile inputs
    ["edName", "edRole", "edSummary", "edEmail", "edPhone", "edLocation", "edWebsite", "edGithub", "edLinkedin", "edSkills", "edCerts"].forEach((id) => {
      $(id).addEventListener("input", onProfileInput);
    });

    // Repeatable section adds
    $("addExpBtn").addEventListener("click", () => {
      state.portfolio.experience = state.portfolio.experience || [];
      state.portfolio.experience.unshift({ role: "New Role", company: "Company", period: "2026 - Present", highlights: ["Describe your impact with a metric."] });
      renderExperienceEditor();
      renderPortfolioPreview();
      saveDraft();
    });
    $("addProjBtn").addEventListener("click", () => {
      state.portfolio.projects = state.portfolio.projects || [];
      state.portfolio.projects.unshift({ name: "New Project", tech: "Python, React", link: "", description: "What it does and why it matters." });
      renderProjectsEditor();
      renderPortfolioPreview();
      saveDraft();
    });
    $("addEduBtn").addEventListener("click", () => {
      state.portfolio.education = state.portfolio.education || [];
      state.portfolio.education.unshift({ degree: "Degree Name", school: "University", period: "2022 - 2026", details: "" });
      renderEducationEditor();
      renderPortfolioPreview();
      saveDraft();
    });

    $("tab-portfolio").addEventListener("input", (e) => {
      const t = e.target;
      const idx = Number(t.dataset.idx);
      if (t.dataset.expField) {
        state.portfolio.experience[idx][t.dataset.expField] = t.dataset.expField === "highlights" ? t.value.split("\n").filter(Boolean) : t.value;
      } else if (t.dataset.projField) {
        state.portfolio.projects[idx][t.dataset.projField] = t.value;
      } else if (t.dataset.eduField) {
        state.portfolio.education[idx][t.dataset.eduField] = t.value;
      } else {
        return;
      }
      renderPortfolioPreview();
      saveDraft();
    });

    $("tab-portfolio").addEventListener("click", (e) => {
      const t = e.target;
      if (t.dataset.delExp !== undefined) {
        state.portfolio.experience.splice(Number(t.dataset.delExp), 1);
        renderExperienceEditor();
        renderPortfolioPreview();
        saveDraft();
      } else if (t.dataset.delProj !== undefined) {
        state.portfolio.projects.splice(Number(t.dataset.delProj), 1);
        renderProjectsEditor();
        renderPortfolioPreview();
        saveDraft();
      } else if (t.dataset.delEdu !== undefined) {
        state.portfolio.education.splice(Number(t.dataset.delEdu), 1);
        renderEducationEditor();
        renderPortfolioPreview();
        saveDraft();
      }
    });

    // Share & Export
    $("copyLinkBtn").addEventListener("click", async () => {
      if (!state.shareUrl) await updateShareLink();
      try {
        await navigator.clipboard.writeText(state.shareUrl);
        showToast("Shareable portfolio link copied!", "success");
      } catch (_e) {
        $("shareLinkInput").select();
        document.execCommand("copy");
        showToast("Shareable portfolio link copied!", "success");
      }
    });
    $("openShareTabBtn").addEventListener("click", async () => {
      await updateShareLink();
      if (state.shareUrl) window.open(state.shareUrl, "_blank", "noopener,noreferrer");
    });
    $("downloadHtmlBtn").addEventListener("click", () => {
      const slug = (state.portfolio.name || "portfolio").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "portfolio";
      downloadFile(window.FolioRenderer.buildStandaloneHtml(state.portfolio), `${slug}-portfolio.html`, "text/html;charset=utf-8");
      showToast("Standalone portfolio HTML downloaded!", "success");
    });
    $("downloadJsonBtn").addEventListener("click", () => {
      const slug = (state.portfolio.name || "portfolio").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "portfolio";
      downloadFile(JSON.stringify(cleanPortfolioForShare(state.portfolio), null, 2), `${slug}-portfolio.json`, "application/json");
      showToast("Portfolio JSON downloaded!", "success");
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !$("fullPreviewModal").classList.contains("hidden")) {
        closeFullPreviewModal();
      }
    });
    window.addEventListener("hashchange", checkPublicRoute);
  }

  initTheme();
  bindEvents();
  checkDraftBanner();
  checkPublicRoute();
})();
