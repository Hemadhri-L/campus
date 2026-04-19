/**
 * Landing Page Orchestrator — Scroll Orchestration, Reveals & Auth
 * 
 * Responsibilities:
 *   1. Master GSAP ScrollTrigger timeline (trigger: body, full scroll, scrub 0.5)
 *      — tweens sceneManager.motion.* for 3D camera/model choreography
 *   2. Spotlight reveal via IntersectionObserver → sceneManager.revealSpotlight()
 *      — reveal-then-handoff: master timeline only tweens spotlight post-reveal
 *   3. Per-element HTML reveal ScrollTriggers (.reveal, feature cards, preview cards)
 *   4. Lenis smooth scroll synced with ScrollTrigger
 *   5. Auth UI: navbar + CTA dynamic text from localStorage("campus_user")
 *   6. Header scroll state (.is-scrolled toggle)
 *   7. Responsive timeline rebuild on resize (<1160px breakpoint)
 *   8. prefers-reduced-motion: skip Lenis, instant reveals, no 3D animations
 *   9. ScrollTrigger.refresh() after initialization
 * 
 * CDN globals used (NOT ES module imports):
 *   gsap, ScrollTrigger, Lenis
 */

import { SceneManager } from "/js/landing-scene-manager.js";

// ── Constants ────────────────────────────────────────────────────
const USER_KEY = "campus_user";
const MOBILE_BREAKPOINT = 1160;
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ── Module State ─────────────────────────────────────────────────
let masterTimeline = null;
let sceneManager = null;
let lenis = null;
let spotlightObserver = null;
let currentBreakpoint = window.innerWidth >= MOBILE_BREAKPOINT ? "desktop" : "mobile";

// Register GSAP plugin (CDN global)
gsap.registerPlugin(ScrollTrigger);

// ═════════════════════════════════════════════════════════════════
//  AUTH: readUser / updateNavbar / updateCTA
// ═════════════════════════════════════════════════════════════════

/**
 * Reads campus_user from localStorage with defensive try/catch.
 * Contract: JSON shape { name: string, ... }
 * @returns {Object|null}
 */
function readUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    localStorage.removeItem(USER_KEY);
    return null;
  }
}

/**
 * Updates navbar auth element: "Sign In" when logged out, "Hi, {name}" when logged in.
 * All auth buttons link to /app.
 */
function updateNavbar() {
  const navAuth = document.getElementById("nav-auth");
  if (!navAuth) return;

  const user = readUser();
  if (user?.name) {
    navAuth.textContent = `Hi, ${user.name}`;
    navAuth.href = "/app";
    navAuth.classList.add("is-user");
  } else {
    navAuth.textContent = "Sign In";
    navAuth.href = "/app";
    navAuth.classList.remove("is-user");
  }
}

/**
 * Updates CTA button: "Sign In to Smart Campus OS" when logged out,
 * "Continue as {name} →" when logged in. Links to /app.
 */
function updateCTA() {
  const ctaBtn = document.getElementById("final-cta-btn");
  if (!ctaBtn) return;

  const user = readUser();
  if (user?.name) {
    ctaBtn.textContent = `Continue as ${user.name} →`;
    ctaBtn.href = "/app";
    ctaBtn.classList.add("is-active");
  } else {
    ctaBtn.textContent = "Sign In to Smart Campus OS";
    ctaBtn.href = "/app";
    ctaBtn.classList.remove("is-active");
  }
}

// ═════════════════════════════════════════════════════════════════
//  HEADER: .is-scrolled class toggle
// ═════════════════════════════════════════════════════════════════
function setupHeader() {
  const header = document.getElementById("site-header");
  if (!header) return;

  const syncHeader = () => {
    header.classList.toggle("is-scrolled", window.scrollY > 16);
  };

  syncHeader();
  window.addEventListener("scroll", syncHeader, { passive: true });
}

// ═════════════════════════════════════════════════════════════════
//  LENIS: Smooth scroll setup with ScrollTrigger sync
// ═════════════════════════════════════════════════════════════════
function setupLenis() {
  if (prefersReducedMotion) return null;

  const isMobile = window.innerWidth < 768;

  const lenisInstance = new Lenis({
    lerp: isMobile ? 0.1 : 0.08,
    smoothWheel: true,
    wheelMultiplier: isMobile ? 0.7 : 0.9,
    syncTouch: true, // Enables smooth inertial scrolling on mobile
    touchMultiplier: isMobile ? 1.5 : 2.0, // Prevent violent flicking jumps
    smoothTouch: false, // Let native OS handle initial swipe acceleration
  });

  // Sync Lenis scroll position with GSAP ScrollTrigger
  lenisInstance.on("scroll", ScrollTrigger.update);

  // Drive Lenis from GSAP ticker for frame-perfect sync. Strict single RAF binding.
  gsap.ticker.add((time) => {
    lenisInstance.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(0);

  return lenisInstance;
}

// ═════════════════════════════════════════════════════════════════
//  REVEALS: Per-element HTML reveal ScrollTriggers
//  .reveal fade-in/slide-up, feature card stagger, preview card stagger
// ═════════════════════════════════════════════════════════════════
function setupReveals() {
  if (prefersReducedMotion) {
    // prefers-reduced-motion: set all .reveal elements visible immediately
    document.querySelectorAll(".reveal").forEach((el) => {
      el.style.opacity = "1";
      el.style.transform = "none";
    });
    return;
  }

  // Individual .reveal elements — fade in + slide up on scroll
  const revealElements = document.querySelectorAll(".reveal");
  revealElements.forEach((element) => {
    gsap.to(element, {
      opacity: 1,
      y: 0,
      duration: 1.0,
      ease: "power3.out",
      scrollTrigger: {
        trigger: element,
        start: "top 88%",
        toggleActions: "play none none reverse",
        scrub: 0.4,
      },
    });
  });

  // Feature cards — stagger reveal
  const featureCards = gsap.utils.toArray(".feature-card");
  if (featureCards.length) {
    gsap.to(featureCards, {
      opacity: 1,
      y: 0,
      stagger: 0.1,
      duration: 0.8,
      ease: "power3.out",
      scrollTrigger: {
        trigger: "#features",
        start: "top 72%",
        scrub: 0.3,
      },
    });
  }

  // Preview cards — stagger reveal
  const previewCards = gsap.utils.toArray(".preview-card");
  if (previewCards.length) {
    gsap.fromTo(
      previewCards,
      { y: 32, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        stagger: 0.08,
        duration: 0.8,
        ease: "power3.out",
        scrollTrigger: {
          trigger: "#preview",
          start: "top 76%",
          scrub: 0.3,
        },
      }
    );
  }
}



// ═════════════════════════════════════════════════════════════════
//  MASTER TIMELINE: Single GSAP ScrollTrigger timeline
//  Drives 3D choreography by tweening sceneManager.motion.*
//  trigger: body, start: "top top", end: "bottom bottom", scrub: 0.5
// ═════════════════════════════════════════════════════════════════

/**
 * Determines hero posX target based on current breakpoint.
 * Desktop: 1.0 (right side), Mobile (<1160px): 0 (centered)
 */
function getHeroPosXTarget() {
  return window.innerWidth >= MOBILE_BREAKPOINT ? 1.0 : 0;
}

/**
 * Creates the master GSAP ScrollTrigger timeline.
 * Choreography table (from spec §3):
 * 
 * | Scroll Range | Camera             | Hero                           | Spotlight                                   |
 * |------------- |------------------- |------------------------------- |-------------------------------------------- |
 * | 0.0 – 0.3   | z: 5               | opacity: 1, idle rotation      | opacity: 0 (hidden)                         |
 * | 0.3 – 0.5   | z: 5 → 6           | opacity: 1 → 0 (crossfade)    | (reveal fired by IntersectionObserver)       |
 * | 0.5 – 0.8   | z: 6, lookY centers | opacity: 0 (hidden)            | post-reveal: subtle rotation + parallax     |
 * | 0.8 – 1.0   | z: 6 → 7           | opacity: 0 (hidden)            | subtle parallax drift                       |
 */
function buildMasterTimeline() {
  if (masterTimeline) {
    masterTimeline.kill();
    masterTimeline = null;
  }

  if (!sceneManager || prefersReducedMotion) return;

  const heroPosXTarget = getHeroPosXTarget();

  masterTimeline = gsap.timeline({
    scrollTrigger: {
      trigger: "body",
      start: "top top",
      end: "bottom bottom",
      scrub: 1, // Smooth interpolation tied to scroll momentum
    },
  });

  // ── Phase 1: 0.00 → 0.35 — Hero Dominant ────────────────────
  masterTimeline.to(
    sceneManager.target.hero,
    {
      posX: heroPosXTarget,
      rotationY: 0.2,
      ease: "none",
      duration: 0.35,
    },
    0
  );

  masterTimeline.to(
    sceneManager.target.camera,
    {
      z: 6.5,
      y: 0.3,
      lookY: -0.3,
      ease: "none",
      duration: 0.35,
    },
    0
  );

  // ── Phase 2: 0.35 → 0.48 — Cinematic Spatial Handoff ────────
  // Micro-overlap: 0.40 to 0.42
  
  // Hero steps BACK and drops DOWN
  masterTimeline.to(
    sceneManager.target.hero,
    {
      opacity: 0,
      scale: 0.85,
      posY: -0.7, // steps down
      posZ: 0.5,  // steps back
      rotationY: 0.5,
      ease: "none",
      duration: 0.07, // 0.35 -> 0.42
    },
    0.35
  );

  // Spotlight steps FORWARD and rises UP
  masterTimeline.fromTo(
    sceneManager.target.spotlight,
    {
      opacity: 0,
      scale: 0.8,
      posY: -1.0, // starts low
      posZ: -0.5, // starts deep
      rotationY: Math.PI / 2, // starts side profile (90 deg)
    },
    {
      opacity: 1,
      scale: 1.0,
      posY: -0.8, // rises to neutral base
      posZ: 0,    // steps forward to neutral base
      rotationY: 0, // resolves to front profile
      ease: "none",
      duration: 0.08, // 0.40 -> 0.48
    },
    0.40
  );

  // ── Phase 3: 0.48 → 1.00 — Spotlight Post-Reveal Drift ──────
  masterTimeline.to(
    sceneManager.target.spotlight,
    {
      posY: -1.3,
      ease: "none",
      duration: 0.52, // 0.48 -> 1.00
    },
    0.48
  );
  
  masterTimeline.to(
    sceneManager.target.camera,
    {
      z: 7,
      lookY: -0.5,
      ease: "none",
      duration: 0.52, // 0.48 -> 1.00
    },
    0.48
  );
}

// ═════════════════════════════════════════════════════════════════
//  RESPONSIVE: Timeline rebuild on resize
//  Detect breakpoint (<1160px), adjust motion.hero.posX target,
//  kill and rebuild master timeline
// ═════════════════════════════════════════════════════════════════
function setupResponsiveResize() {
  let resizeTimeout = null;

  window.addEventListener("resize", () => {
    // Debounce resize to avoid excessive rebuilds
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
      const newBreakpoint = window.innerWidth >= MOBILE_BREAKPOINT ? "desktop" : "mobile";

      if (newBreakpoint !== currentBreakpoint) {
        currentBreakpoint = newBreakpoint;

        // Update hero posX default in motion config for the new breakpoint
        if (sceneManager) {
          sceneManager.target.hero.posX = getHeroPosXTarget();
        }

        // Kill and rebuild master timeline with updated target values
        buildMasterTimeline();

        // Refresh ScrollTrigger after rebuild
        ScrollTrigger.refresh();
      }
    }, 200);
  }, { passive: true });
}

// ═════════════════════════════════════════════════════════════════
//  PRELOADER: elegant dismiss after 3D load
// ═════════════════════════════════════════════════════════════════
function handlePreloaderDismiss() {
  const preloader = document.getElementById("preloader");
  if (!document.body.classList.contains("is-loading")) return;

  const onDismissComplete = () => {
    if (preloader && preloader.parentNode) preloader.remove();
    document.body.classList.remove("is-loading");
    
    // Initialize scroll operations and choreography only after 
    // body scrollbar is potentially restored, preventing layout shift
    lenis = setupLenis();
    setupReveals();
    
    if (!prefersReducedMotion) {
      buildMasterTimeline();
    }
    
    setupResponsiveResize();
    
    setTimeout(() => {
      ScrollTrigger.refresh();
    }, 100);
  };

  if (prefersReducedMotion || !preloader) {
    onDismissComplete();
  } else {
    // Elegant crossfade
    gsap.to(preloader, {
      opacity: 0,
      duration: 0.7,
      ease: "power2.inOut",
      onComplete: onDismissComplete
    });
  }
}

// ═════════════════════════════════════════════════════════════════
//  INIT: Main initialization
// ═════════════════════════════════════════════════════════════════
function init() {
  // 1. Auth UI
  updateNavbar();
  updateCTA();

  // 2. Header scroll state
  setupHeader();

  // 3. Initialize SceneManager (3D engine) with eager setup
  //    Triggers preloader dismiss onHeroLoaded
  sceneManager = new SceneManager({
    reducedMotion: prefersReducedMotion,
    onHeroLoaded: () => {
      handlePreloaderDismiss();
    }
  });
  sceneManager.init();

  // 4. Hard fallback to clear preloader if WebGL stalls
  setTimeout(() => {
    if (document.body.classList.contains("is-loading")) {
      console.warn("Preloader timeout fallback reached.");
      handlePreloaderDismiss();
    }
  }, 6000);
}

// ═════════════════════════════════════════════════════════════════
//  BOOTSTRAP: Wait for DOM ready
// ═════════════════════════════════════════════════════════════════
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}
