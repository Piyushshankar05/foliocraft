/* FolioCraft — Lightweight 3D Scrollytelling Engine (~3.5 KB, zero dependencies).
   Handles: mouse-reactive 3D hero deck, scroll progress bar, IntersectionObserver section reveals,
   and subtle 3D card tilt with specular sheen. Respects prefers-reduced-motion and skips hover/tilt on touch. */
(function () {
  "use strict";

  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;

  /* ---------- 1. Scroll Progress Bar ---------- */
  function initScrollProgress() {
    const bar = document.getElementById("scrollProgressBar");
    if (!bar) return;
    let ticking = false;
    function update() {
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.max(0, (window.scrollY / max) * 100));
      bar.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;
      ticking = false;
    }
    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
    update();
  }

  /* ---------- 2. Mouse-Reactive 3D Hero Object ---------- */
  function initHero3D() {
    const scene = document.getElementById("hero3dObject");
    const hero = scene && scene.closest(".hero");
    if (!scene || !hero) return;

    if (reducedMotion || !finePointer) return;

    let targetX = -10;
    let targetY = 14;
    let curX = targetX;
    let curY = targetY;
    let rafId = null;

    function tick() {
      curX += (targetX - curX) * 0.08;
      curY += (targetY - curY) * 0.08;
      scene.style.transform = `rotateX(${curX.toFixed(2)}deg) rotateY(${curY.toFixed(2)}deg)`;
      if (Math.abs(targetX - curX) > 0.04 || Math.abs(targetY - curY) > 0.04) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    }

    function schedule() {
      if (!rafId) rafId = requestAnimationFrame(tick);
    }

    window.addEventListener(
      "mousemove",
      (e) => {
        const vw = Math.max(1, window.innerWidth);
        const vh = Math.max(1, window.innerHeight);
        const nx = e.clientX / vw - 0.5;
        const ny = e.clientY / vh - 0.5;
        targetY = nx * 28;
        targetX = -ny * 20;
        schedule();
      },
      { passive: true }
    );

    document.addEventListener("mouseleave", () => {
      targetX = -10;
      targetY = 14;
      schedule();
    });
  }

  /* ---------- 3. Scroll-Driven Section Reveals (IntersectionObserver) ---------- */
  function initScrollReveals() {
    const targets = document.querySelectorAll(
      ".hero, .upload-card, .feature-card, .panel-header, .design-studio-bar, .ats-top-grid > .card, .jd-card, .ats-two-col > .card, .share-card-main, .export-card"
    );
    if (!targets.length) return;

    if (reducedMotion || !("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("is-revealed"));
      return;
    }

    targets.forEach((el, idx) => {
      el.classList.add("reveal-3d");
      if (el.classList.contains("feature-card")) {
        el.style.transitionDelay = `${(idx % 3) * 80}ms`;
      }
    });

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
    );

    targets.forEach((el) => io.observe(el));

    // Re-check newly revealed tab panels smoothly when switching tabs
    document.addEventListener("click", (e) => {
      if (e.target.closest(".nav-btn, .mb-btn, #parseBtn, #sampleBtn, #goPortfolioBtn, #goShareBtn, #restoreDraftBtn")) {
        setTimeout(() => {
          const activePanel = document.querySelector(".tab-panel.active");
          if (!activePanel) return;
          activePanel.querySelectorAll(".reveal-3d:not(.is-revealed)").forEach((el) => {
            const rect = el.getBoundingClientRect();
            if (rect.top < window.innerHeight + 60) {
              el.classList.add("is-revealed");
              io.unobserve(el);
            }
          });
        }, 60);
      }
    });
  }

  /* ---------- 4. Subtle 3D Tilt on Cards (fine pointer only) ---------- */
  function initCardTilt() {
    if (reducedMotion || !finePointer) return;

    const cardSelectors = ".feature-card, .layout-card, .score-card, .share-card-main, .export-card";
    const cards = document.querySelectorAll(cardSelectors);

    cards.forEach((card) => {
      card.classList.add("tilt-3d");
      let raf = null;
      let rx = 0;
      let ry = 0;
      let gx = 50;
      let gy = 50;

      function apply() {
        card.style.setProperty("--tilt-x", `${rx.toFixed(2)}deg`);
        card.style.setProperty("--tilt-y", `${ry.toFixed(2)}deg`);
        card.style.setProperty("--glow-x", `${gx.toFixed(1)}%`);
        card.style.setProperty("--glow-y", `${gy.toFixed(1)}%`);
        raf = null;
      }

      card.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / Math.max(1, rect.width);
        const py = (e.clientY - rect.top) / Math.max(1, rect.height);
        const maxTilt = card.classList.contains("layout-card") ? 6 : 4.5;
        ry = (px - 0.5) * (maxTilt * 2);
        rx = -(py - 0.5) * (maxTilt * 2);
        gx = px * 100;
        gy = py * 100;
        card.classList.add("is-tilting");
        if (!raf) raf = requestAnimationFrame(apply);
      });

      card.addEventListener("pointerleave", () => {
        rx = 0;
        ry = 0;
        card.classList.remove("is-tilting");
        if (!raf) raf = requestAnimationFrame(apply);
      });
    });
  }

  function boot() {
    initScrollProgress();
    initHero3D();
    initScrollReveals();
    initCardTilt();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
