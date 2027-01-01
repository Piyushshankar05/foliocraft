/* FolioCraft — Frontend controller, live editor, ATS analyzer, and gzip URL-hash share links. */
(function () {
  "use strict";

  const THEME_KEY = "fc-theme-v1";
  const DRAFT_KEY = "fc-draft-v1";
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

  /* ---------- Theme ---------- */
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

  /* ---------- Base64URL + Gzip Share Link Encoding ---------- */
  function bytesToBase64Url(bytes) {
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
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
    const out = {
      theme: p.theme || "obsidian",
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
    return out;
  }

  async function encodePortfolioHash(portfolio) {
    const json = JSON.stringify(cleanPortfolioForShare(portfolio));
    const rawBytes = new TextEncoder().encode(json);
    if (typeof CompressionStream !== "undefined") {
      const cs = new CompressionStream("gzip");
      const writer = cs.writable.getWriter();
      writer.write(rawBytes);
      writer.close();
      const compressed = new Uint8Array(await new Response(cs.readable).arrayBuffer());
      return { token: "gz." + bytesToBase64Url(compressed), mode: "gzip compressed" };
    }
    return { token: "raw." + bytesToBase64Url(rawBytes), mode: "base64 encoded" };
  }

  async function decodePortfolioHash(token) {
    if (token.startsWith("gz.")) {
      if (typeof DecompressionStream === "undefined") {
        throw new Error("Your browser cannot decode compressed portfolio links. Try Chrome, Edge, or Firefox.");
      }
      const bytes = base64UrlToBytes(token.slice(3));
      const ds = new DecompressionStream("gzip");
      const writer = ds.writable.getWriter();
      writer.write(bytes);
      writer.close();
      const text = await new Response(ds.readable).text();
      return JSON.parse(text);
    }
    if (token.startsWith("raw.")) {
      const bytes = base64UrlToBytes(token.slice(4));
      return JSON.parse(new TextDecoder().decode(bytes));
    }
    // Legacy fallback
    const bytes = base64UrlToBytes(token);
    return JSON.parse(new TextDecoder().decode(bytes));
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
      const saved = localStorage.getItem(DRAFT_KEY);
      $("resumeDraftBanner").classList.toggle("hidden", !saved);
    } catch (_e) {}
  }

  /* ---------- Public Full-Screen Portfolio Mode ---------- */
  async function checkPublicRoute() {
    const hash = window.location.hash || "";
    if (!hash.startsWith(SHARE_PREFIX)) {
      $("appChrome").classList.remove("hidden");
      $("publicPortfolioView").classList.add("hidden");
      return false;
    }
    const token = hash.slice(SHARE_PREFIX.length);
    try {
      const data = await decodePortfolioHash(token);
      const themeKey = data.theme || "obsidian";
      $("dynamicPortfolioStyle").textContent = window.FolioRenderer.getPortfolioCss(themeKey, "#publicPortfolioMount");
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
        populateEditor();
        switchTab("portfolio");
        showToast("Loaded into editor! Customize and generate your own link.", "success");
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

  /* ---------- API Calls ---------- */
  async function loadSample() {
    const btn = $("sampleBtn");
    btn.disabled = true;
    btn.textContent = "Loading...";
    try {
      const res = await fetch("/api/sample");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load sample CV.");
      applyParsedData(data);
      showToast("Sample CV loaded! Explore ATS score or edit the portfolio.", "success");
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
    btn.textContent = "Analyzing CV...";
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
      showToast("CV parsed & portfolio built!", "success");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Analyze & Build Portfolio";
    }
  }

  async function reanalyzeWithJd(useEditedPortfolio) {
    const jd = $("jdInput").value.trim();
    const rawText = useEditedPortfolio ? buildTextFromPortfolio(state.portfolio) : state.rawText;
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: rawText,
          job_description: jd,
          portfolio: useEditedPortfolio ? state.portfolio : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis failed.");
      state.analysis = data.analysis;
      renderAnalysis();
      saveDraft();
      if (useEditedPortfolio) {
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
    state.portfolio = data.portfolio;
    state.analysis = data.analysis;
    if (!state.portfolio.theme) state.portfolio.theme = "obsidian";
    enableWorkspaceTabs(true);
    renderAnalysis();
    populateEditor();
    saveDraft();
    switchTab("analyzer");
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
      .map((item) => {
        const pct = item.max ? Math.round((item.score / item.max) * 100) : 0;
        return `<div>
          <div class="breakdown-row-top">
            <span>${esc(item.label)}</span>
            <strong>${item.score} / ${item.max}</strong>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        </div>`;
      })
      .join("");

    $("contactChecks").innerHTML = (a.contact_checks || [])
      .map((c) => `<div class="check-item"><span>${esc(c.label)}</span><span class="${c.ok ? "badge-ok" : "badge-miss"}">${c.ok ? "Found" : "Missing"}</span></div>`)
      .join("");

    $("sectionChecks").innerHTML = (a.section_checks || [])
      .map((c) => `<div class="check-item"><span>${esc(c.label)}</span><span class="${c.ok ? "badge-ok" : "badge-miss"}">${c.ok ? "Found" : "Missing"}</span></div>`)
      .join("");

    $("tipsList").innerHTML = (a.tips || [])
      .map((t) => `<div class="tip-item ${esc(t.priority)}">
        <div class="tip-title">${esc(t.title)}</div>
        <div class="tip-detail">${esc(t.detail)}</div>
      </div>`)
      .join("");

    const jdBox = $("jdResults");
    if (a.jd_match) {
      const m = a.jd_match;
      jdBox.classList.remove("hidden");
      jdBox.innerHTML = `
        <div class="jd-score-line">
          <strong>Keyword Match Score: ${m.match_score}%</strong>
          <span class="muted">${m.matched_keywords.length} of ${m.total_keywords} keywords matched</span>
        </div>
        <div class="bar-track" style="margin-bottom:10px;"><div class="bar-fill" style="width:${m.match_score}%"></div></div>
        <div class="kw-group-label">Matched Keywords (${m.matched_keywords.length})</div>
        <div class="kw-wrap">${m.matched_keywords.length ? m.matched_keywords.map((k) => `<span class="kw-chip kw-matched">${esc(k)}</span>`).join("") : '<span class="muted small">None matched yet</span>'}</div>
        <div class="kw-group-label">Missing Keywords (${m.missing_keywords.length})</div>
        <div class="kw-wrap">${m.missing_keywords.length ? m.missing_keywords.map((k) => `<span class="kw-chip kw-missing">${esc(k)}</span>`).join("") : '<span class="muted small">Great! All top keywords are present.</span>'}</div>
      `;
    } else {
      jdBox.classList.add("hidden");
      jdBox.innerHTML = "";
    }
  }

  /* ---------- Portfolio Live Editor ---------- */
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
    $("edSkills").value = (p.skills || []).join(", ");
    $("edCerts").value = (p.certifications || []).join("\n");

    document.querySelectorAll(".theme-chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.pfTheme === (p.theme || "obsidian"));
    });

    renderExperienceEditor();
    renderProjectsEditor();
    renderEducationEditor();
    renderPortfolioPreview();
  }

  function renderExperienceEditor() {
    const list = state.portfolio.experience || [];
    $("edExperienceList").innerHTML = list
      .map(
        (exp, idx) => `<div class="repeat-item" data-idx="${idx}">
          <div class="repeat-item-head">
            <span>Experience #${idx + 1}</span>
            <button type="button" class="btn-del" data-del-exp="${idx}">Remove</button>
          </div>
          <div class="field-grid">
            <label class="field"><span>Role</span><input class="input" data-exp-field="role" data-idx="${idx}" value="${esc(exp.role || "")}" /></label>
            <label class="field"><span>Company</span><input class="input" data-exp-field="company" data-idx="${idx}" value="${esc(exp.company || "")}" /></label>
          </div>
          <label class="field"><span>Period</span><input class="input" data-exp-field="period" data-idx="${idx}" value="${esc(exp.period || "")}" /></label>
          <label class="field"><span>Highlights (one per line)</span><textarea class="textarea" rows="3" data-exp-field="highlights" data-idx="${idx}">${esc((exp.highlights || []).join("\n"))}</textarea></label>
        </div>`
      )
      .join("");
  }

  function renderProjectsEditor() {
    const list = state.portfolio.projects || [];
    $("edProjectsList").innerHTML = list
      .map(
        (proj, idx) => `<div class="repeat-item" data-idx="${idx}">
          <div class="repeat-item-head">
            <span>Project #${idx + 1}</span>
            <button type="button" class="btn-del" data-del-proj="${idx}">Remove</button>
          </div>
          <div class="field-grid">
            <label class="field"><span>Project Name</span><input class="input" data-proj-field="name" data-idx="${idx}" value="${esc(proj.name || "")}" /></label>
            <label class="field"><span>Tech Stack</span><input class="input" data-proj-field="tech" data-idx="${idx}" value="${esc(proj.tech || "")}" /></label>
          </div>
          <label class="field"><span>Link</span><input class="input" data-proj-field="link" data-idx="${idx}" value="${esc(proj.link || "")}" placeholder="https://github.com/..." /></label>
          <label class="field"><span>Description</span><textarea class="textarea" rows="2" data-proj-field="description" data-idx="${idx}">${esc(proj.description || "")}</textarea></label>
        </div>`
      )
      .join("");
  }

  function renderEducationEditor() {
    const list = state.portfolio.education || [];
    $("edEducationList").innerHTML = list
      .map(
        (edu, idx) => `<div class="repeat-item" data-idx="${idx}">
          <div class="repeat-item-head">
            <span>Education #${idx + 1}</span>
            <button type="button" class="btn-del" data-del-edu="${idx}">Remove</button>
          </div>
          <label class="field"><span>Degree</span><input class="input" data-edu-field="degree" data-idx="${idx}" value="${esc(edu.degree || "")}" /></label>
          <div class="field-grid">
            <label class="field"><span>School / University</span><input class="input" data-edu-field="school" data-idx="${idx}" value="${esc(edu.school || "")}" /></label>
            <label class="field"><span>Year / Period</span><input class="input" data-edu-field="period" data-idx="${idx}" value="${esc(edu.period || "")}" /></label>
          </div>
          <label class="field"><span>Details</span><input class="input" data-edu-field="details" data-idx="${idx}" value="${esc(edu.details || "")}" /></label>
        </div>`
      )
      .join("");
  }

  function renderPortfolioPreview() {
    if (!state.portfolio) return;
    const themeKey = state.portfolio.theme || "obsidian";
    $("dynamicPortfolioStyle").textContent = window.FolioRenderer.getPortfolioCss(themeKey, "#portfolioPreview");
    $("portfolioPreview").innerHTML = window.FolioRenderer.renderPortfolioInner(state.portfolio);
    const slug = (state.portfolio.name || "portfolio").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "portfolio";
    $("previewUrlBar").textContent = `${window.location.host || "foliocraft.vercel.app"}/#p=${slug}...`;
  }

  function onProfileInput() {
    if (!state.portfolio) return;
    state.portfolio.name = $("edName").value;
    state.portfolio.role = $("edRole").value;
    state.portfolio.summary = $("edSummary").value;
    state.portfolio.email = $("edEmail").value;
    state.portfolio.phone = $("edPhone").value;
    state.portfolio.location = $("edLocation").value;
    state.portfolio.website = $("edWebsite").value;
    state.portfolio.github = $("edGithub").value;
    state.portfolio.linkedin = $("edLinkedin").value;
    state.portfolio.skills = $("edSkills").value.split(",").map((s) => s.trim()).filter(Boolean);
    state.portfolio.certifications = $("edCerts").value.split("\n").map((s) => s.trim()).filter(Boolean);
    renderPortfolioPreview();
    saveDraft();
  }

  /* ---------- Share & Export ---------- */
  async function updateShareLink() {
    if (!state.portfolio) return;
    const { token, mode } = await encodePortfolioHash(state.portfolio);
    const base = window.location.origin + window.location.pathname;
    const url = `${base}${SHARE_PREFIX}${token}`;
    state.shareUrl = url;
    $("shareLinkInput").value = url;
    const kb = (url.length / 1024).toFixed(2);
    $("shareLinkSize").textContent = `Link size: ${kb} KB (${url.length} chars)`;
    $("shareCompressionTag").textContent = mode;

    const msg = encodeURIComponent(`Check out my portfolio (${state.portfolio.name || "Portfolio"}): ${url}`);
    $("whatsappShareBtn").href = `https://wa.me/?text=${msg}`;
    $("linkedinShareBtn").href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
  }

  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 100);
  }

  /* ---------- Events ---------- */
  function bindEvents() {
    $("themeToggle").addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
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

    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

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
          state.portfolio = saved.portfolio;
          state.analysis = saved.analysis;
          enableWorkspaceTabs(true);
          if (state.analysis) renderAnalysis();
          populateEditor();
          switchTab("portfolio");
          showToast("Draft restored!", "success");
        }
      } catch (_e) {
        showToast("Could not restore draft.", "error");
      }
    });

    $("printReportBtn").addEventListener("click", () => window.print());
    $("goPortfolioBtn").addEventListener("click", () => switchTab("portfolio"));
    $("goShareBtn").addEventListener("click", () => switchTab("share"));
    $("matchJdBtn").addEventListener("click", () => reanalyzeWithJd(false));
    $("reanalyzeBtn").addEventListener("click", () => reanalyzeWithJd(true));

    // Portfolio themes & preview toggle
    document.querySelectorAll(".theme-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        if (!state.portfolio) return;
        state.portfolio.theme = chip.dataset.pfTheme;
        document.querySelectorAll(".theme-chip").forEach((c) => c.classList.toggle("active", c === chip));
        renderPortfolioPreview();
        saveDraft();
      });
    });

    document.querySelectorAll(".preview-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".preview-btn").forEach((b) => b.classList.toggle("active", b === btn));
        $("previewWrapper").className = "preview-wrapper " + btn.dataset.preview;
      });
    });

    $("openFullPreviewBtn").addEventListener("click", async () => {
      await updateShareLink();
      if (state.shareUrl) window.open(state.shareUrl, "_blank", "noopener,noreferrer");
    });

    // Simple profile fields
    ["edName", "edRole", "edSummary", "edEmail", "edPhone", "edLocation", "edWebsite", "edGithub", "edLinkedin", "edSkills", "edCerts"].forEach((id) => {
      $(id).addEventListener("input", onProfileInput);
    });

    // Add repeatable items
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

    // Delegated editor inputs & deletes
    $("tab-portfolio").addEventListener("input", (e) => {
      const t = e.target;
      const idx = Number(t.dataset.idx);
      if (t.dataset.expField) {
        const val = t.dataset.expField === "highlights" ? t.value.split("\n").filter(Boolean) : t.value;
        state.portfolio.experience[idx][t.dataset.expField] = val;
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
      const html = window.FolioRenderer.buildStandaloneHtml(state.portfolio);
      const slug = (state.portfolio.name || "portfolio").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "portfolio";
      downloadFile(html, `${slug}-portfolio.html`, "text/html;charset=utf-8");
      showToast("Standalone portfolio HTML downloaded!", "success");
    });
    $("downloadJsonBtn").addEventListener("click", () => {
      const slug = (state.portfolio.name || "portfolio").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "portfolio";
      downloadFile(JSON.stringify(cleanPortfolioForShare(state.portfolio), null, 2), `${slug}-portfolio.json`, "application/json");
      showToast("Portfolio JSON downloaded!", "success");
    });

    window.addEventListener("hashchange", checkPublicRoute);
  }

  function setSelectedFile(file) {
    state.selectedFile = file;
    const chip = $("selectedFileLabel");
    chip.textContent = `${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
    chip.classList.remove("hidden");
  }

  /* ---------- Init ---------- */
  initTheme();
  bindEvents();
  checkDraftBanner();
  checkPublicRoute();
})();
