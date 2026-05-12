gsap.registerPlugin(ScrollTrigger);

const FRAME_COUNT = 161;
const IMAGE_SCALE = 1.18;
const sequencePath = {
  studio: (index) => `frames/studio/frame_${String(index + 1).padStart(4, "0")}.webp`,
  suite: (index) => `frames/suite/frame_${String(index + 1).padStart(4, "0")}.webp`
};

const loader = document.getElementById("loader");
const loaderBar = document.getElementById("loader-bar");
const loaderPercent = document.getElementById("loader-percent");
const canvases = Array.from(document.querySelectorAll("canvas[data-sequence]"));
const frames = { studio: [], suite: [] };
const bgColors = new Map();

document.body.classList.add("loading");

const lenis = new Lenis({
  duration: 1.15,
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  smoothWheel: true
});

lenis.on("scroll", ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function sampleBgColor(img) {
  const sample = document.createElement("canvas");
  sample.width = 2;
  sample.height = 2;
  const sampleCtx = sample.getContext("2d", { willReadFrequently: true });
  sampleCtx.drawImage(img, 0, 0, 2, 2);
  const data = sampleCtx.getImageData(0, 0, 2, 2).data;
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
  }
  return `rgb(${Math.round(r / 4)}, ${Math.round(g / 4)}, ${Math.round(b / 4)})`;
}

async function preloadFrames() {
  const sequences = ["studio", "suite"];
  const total = FRAME_COUNT * sequences.length;
  let loaded = 0;

  function updateProgress() {
    loaded += 1;
    const percent = Math.round((loaded / total) * 100);
    loaderBar.style.width = `${percent}%`;
    loaderPercent.textContent = `${percent}%`;
  }

  const jobs = [];
  sequences.forEach((sequence) => {
    for (let i = 0; i < FRAME_COUNT; i += 1) {
      jobs.push(loadImage(sequencePath[sequence](i)).then((img) => {
        frames[sequence][i] = img;
        updateProgress();
      }));
    }
  });

  await Promise.all(jobs);
}

function resizeCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
}

function drawFrame(canvas, index) {
  const sequence = canvas.dataset.sequence;
  const img = frames[sequence][index];
  if (!img) return;

  if (index % 20 === 0 || !bgColors.has(canvas)) {
    bgColors.set(canvas, sampleBgColor(img));
  }

  const ctx = canvas.getContext("2d");
  const cw = canvas.width;
  const ch = canvas.height;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.max(cw / iw, ch / ih) * IMAGE_SCALE;
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = (cw - dw) / 2;
  const dy = (ch - dh) / 2;

  ctx.fillStyle = bgColors.get(canvas) || "#0d1e45";
  ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(img, dx, dy, dw, dh);
}

function resizeAllCanvases() {
  canvases.forEach((canvas) => {
    resizeCanvas(canvas);
    drawFrame(canvas, Number(canvas.dataset.currentFrame || 0));
  });
}

function initCanvasScroll() {
  canvases.forEach((canvas) => {
    resizeCanvas(canvas);
    drawFrame(canvas, 0);

    const section = canvas.closest(".scroll-showcase, .solution-scroll") || document.body;
    if (!canvas.id.includes("hero")) {
      ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (self) => {
          const index = Math.min(Math.floor(self.progress * FRAME_COUNT), FRAME_COUNT - 1);
          if (String(index) !== canvas.dataset.currentFrame) {
            canvas.dataset.currentFrame = String(index);
            requestAnimationFrame(() => drawFrame(canvas, index));
          }
        }
      });
    }
  });

  const heroCanvas = document.getElementById("hero-canvas");
  if (heroCanvas) {
    ScrollTrigger.create({
      trigger: ".hero-section",
      start: "top top",
      end: "bottom top",
      scrub: true,
      onUpdate: (self) => {
        const index = Math.min(Math.floor(self.progress * 70), FRAME_COUNT - 1);
        requestAnimationFrame(() => drawFrame(heroCanvas, index));
      }
    });
  }
}

function initSectionReveal() {
  const reveals = [
    { sticky: '.showcase-sticky', trigger: '.scroll-showcase', overlay: '.showcase-overlay' },
    { sticky: '.solution-sticky',  trigger: '.solution-scroll',  overlay: '.solution-overlay'  }
  ];

  reveals.forEach(({ sticky, trigger, overlay }) => {
    const el  = document.querySelector(sticky);
    const sec = document.querySelector(trigger);
    const ov  = document.querySelector(overlay);
    if (!el || !sec) return;

    // 1. Clip-path card → fullscreen expansion as section enters viewport
    gsap.fromTo(el,
      { clipPath: 'inset(48px 32px 48px 32px round 28px)' },
      {
        clipPath: 'inset(0px 0px 0px 0px round 0px)',
        ease: 'power2.inOut',
        scrollTrigger: {
          trigger: sec,
          start: 'top 88%',
          end:   'top top',
          scrub: 1.2
        }
      }
    );

    // 2. Overlay fades from full-black to its normal vignette as section enters
    if (ov) {
      gsap.fromTo(ov,
        { opacity: 0 },
        {
          opacity: 1,
          ease: 'power1.out',
          scrollTrigger: {
            trigger: sec,
            start: 'top 80%',
            end:   'top 30%',
            scrub: true
          }
        }
      );
    }
  });
}

function initProblemsPanorama() {
  const section = document.querySelector(".scroll-showcase");
  if (!section) return;

  const leftItems  = Array.from(section.querySelectorAll(".prob-overlay-left  .prob-item"));
  const rightItems = Array.from(section.querySelectorAll(".prob-overlay-right .prob-item"));
  const footer     = section.querySelector(".prob-footer");

  const order = [leftItems[0], rightItems[0], leftItems[1], rightItems[1], leftItems[2], rightItems[2]].filter(Boolean);

  leftItems.forEach((el)  => gsap.set(el, { opacity: 0, x: -60 }));
  rightItems.forEach((el) => gsap.set(el, { opacity: 0, x:  60 }));
  if (footer) gsap.set(footer, { opacity: 0, y: 20 });

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: section,
      start: "top top",
      end: "bottom bottom",
      scrub: 1.4
    }
  });

  order.forEach((el, i) => {
    tl.to(el, { opacity: 1, x: 0, duration: 0.2, ease: "power2.out" }, i * 0.13);
  });

  if (footer) {
    tl.to(footer, { opacity: 1, y: 0, duration: 0.18, ease: "power2.out" }, 0.9);
  }
}

function initReveals() {
  gsap.utils.toArray(".reveal").forEach((el) => {
    gsap.to(el, {
      opacity: 1,
      y: 0,
      duration: 0.85,
      ease: "power3.out",
      scrollTrigger: {
        trigger: el,
        start: "top 82%",
        toggleActions: "play none none reverse"
      }
    });
  });
}

function initTabs() {
  document.querySelectorAll(".tab-strip").forEach((strip) => {
    const container = strip.closest("section");
    const buttons = strip.querySelectorAll(".tab-btn");
    const panels = container.querySelectorAll(".tab-panel");
    buttons.forEach((button) => {
      button.addEventListener("click", () => {
        buttons.forEach((item) => item.classList.toggle("active", item === button));
        panels.forEach((panel) => panel.classList.toggle("is-active", panel.dataset.panel === button.dataset.tab));
      });
    });
  });
}

function initNavScroll() {
  const header = document.querySelector('.site-header');
  if (!header) return;
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(() => {
        header.classList.toggle('scrolled', window.scrollY > 60);
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });
}

function initNav() {
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".site-header nav");

  toggle?.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });

  document.querySelectorAll('.site-header a[href^="#"]').forEach((link) => {
    link.addEventListener("click", () => {
      nav?.classList.remove("is-open");
      toggle?.setAttribute("aria-expanded", "false");
    });
  });
}

function initForm() {
  const form = document.querySelector(".contact-form");
  if (!form) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const status = form.querySelector(".form-status");
    const name = form.querySelector('input[name="name"]');
    const email = form.querySelector('input[name="email"]');
    const hasInterest = form.querySelectorAll('input[name="interest"]:checked').length > 0;
    const valid = name.value.trim() && email.value.trim() && email.checkValidity() && hasInterest;

    if (!valid) {
      status.textContent = "Please add your name, a valid email and at least one interest.";
      return;
    }

    status.textContent = "Thanks. Your request is ready to connect to email, CRM or a backend workflow.";
    form.classList.add("is-submitted");
  });
}

async function init() {
  await preloadFrames();
  resizeAllCanvases();
  initCanvasScroll();
  initSectionReveal();
  initReveals();
  initProblemsPanorama();
  initTabs();
  initNavScroll();
  initNav();
  initForm();
  loader.classList.add("is-hidden");
  document.body.classList.remove("loading");
  ScrollTrigger.refresh();
}

window.addEventListener("resize", resizeAllCanvases);
init();
