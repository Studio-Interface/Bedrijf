/* =============================================================
   SCRIPT.JS  — vanilla JS only, no dependencies
   ============================================================= */
'use strict';

/* ─────────────────────────────────────────────────────────────
   SCROLL RESET — always start at the top on (re)load
   Runs first and synchronously: browsers normally try to restore
   the previous scroll position on refresh (and especially on the
   back/forward-cache), which would otherwise drop the visitor
   somewhere mid-page — disruptive with the pinned process section.
───────────────────────────────────────────────────────────── */
(function initScrollReset() {
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }

  function toTop() {
    window.scrollTo(0, 0);
  }

  toTop();
  window.addEventListener('load', toTop);
  // Covers back/forward-cache restores (e.g. Safari/Firefox bfcache)
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) toTop();
  });
})();

/* ─────────────────────────────────────────────────────────────
   PARTICLES — animated floating background
───────────────────────────────────────────────────────────── */
(function initParticles() {
  const canvas = document.getElementById('particles');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const COUNT = 100;
  let particles = [];
  let W, H;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function randomParticle() {
    return {
      x:     Math.random() * W,
      y:     Math.random() * H,
      r:     Math.random() * 1.5 + 0.5,
      vx:    (Math.random() - 0.5) * 0.3,
      vy:    (Math.random() - 0.5) * 0.3,
      alpha: Math.random() * 0.4 + 0.1,
    };
  }

  function init() {
    resize();
    particles = Array.from({ length: COUNT }, randomParticle);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    for (const p of particles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(158, 185, 246, ${p.alpha})`;
      ctx.fill();

      p.x += p.vx;
      p.y += p.vy;

      if (p.x < -5)  p.x = W + 5;
      if (p.x > W + 5) p.x = -5;
      if (p.y < -5)  p.y = H + 5;
      if (p.y > H + 5) p.y = -5;
    }
    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', resize, { passive: true });
  init();
  draw();
})();

/* ─────────────────────────────────────────────────────────────
   HERO BLOBS — drifting gradient blobs + pointer parallax
   (replaces the old canvas wave: the drift itself is pure CSS
   @keyframes on .hero__blob, this just adds a subtle parallax
   nudge on the wrapping element so it reacts to the cursor)
───────────────────────────────────────────────────────────── */
(function initHeroBlobs() {
  const bg = document.getElementById('heroBg');
  if (!bg) return;

  const wraps = [...bg.querySelectorAll('.hero__blob-wrap')];
  if (!wraps.length) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (reducedMotion || !canHover) return;

  // How strongly each blob reacts (closer blobs move more)
  const STRENGTH = [18, -14, 10];

  let targetX = 0, targetY = 0;
  let currentX = 0, currentY = 0;
  let frameId = null;

  function paint() {
    currentX += (targetX - currentX) * 0.08;
    currentY += (targetY - currentY) * 0.08;

    wraps.forEach((wrap, i) => {
      const strength = STRENGTH[i % STRENGTH.length];
      wrap.style.transform =
        `translate(${(currentX * strength).toFixed(2)}px, ${(currentY * strength).toFixed(2)}px)`;
    });

    const settled =
      Math.abs(targetX - currentX) < 0.001 &&
      Math.abs(targetY - currentY) < 0.001;

    frameId = settled ? null : requestAnimationFrame(paint);
  }

  function queue() {
    if (frameId === null) frameId = requestAnimationFrame(paint);
  }

  window.addEventListener('pointermove', (e) => {
    targetX = (e.clientX / window.innerWidth) * 2 - 1;
    targetY = (e.clientY / window.innerHeight) * 2 - 1;
    queue();
  }, { passive: true });
})();

/* ── Utilities ────────────────────────────────────────────── */
const $  = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];


/* ─────────────────────────────────────────────────────────────
   CAROUSEL — drag / swipe to scroll
───────────────────────────────────────────────────────────── */
(function initCarousel() {
  const wrapper = $('.works-carousel-wrapper');
  if (!wrapper) return;

  let isDown = false;
  let startX = 0;
  let scrollLeft = 0;
  let moved = false;

  function onPointerDown(e) {
    isDown = true;
    moved = false;
    startX = (e.touches ? e.touches[0].pageX : e.pageX) - wrapper.offsetLeft;
    scrollLeft = wrapper.scrollLeft;
    wrapper.classList.add('is-dragging');
  }

  function onPointerMove(e) {
    if (!isDown) return;
    const x = (e.touches ? e.touches[0].pageX : e.pageX) - wrapper.offsetLeft;
    const delta = x - startX;
    if (Math.abs(delta) > 4) moved = true;
    wrapper.scrollLeft = scrollLeft - delta;
  }

  function onPointerUp() {
    isDown = false;
    wrapper.classList.remove('is-dragging');
  }

  // Prevent click on card after a drag
  wrapper.addEventListener('click', (e) => {
    if (moved) e.preventDefault();
  }, true);

  // Mouse events
  wrapper.addEventListener('mousedown',  onPointerDown);
  window.addEventListener('mousemove',   onPointerMove);
  window.addEventListener('mouseup',     onPointerUp);

  // Touch events
  wrapper.addEventListener('touchstart', onPointerDown, { passive: true });
  wrapper.addEventListener('touchmove',  onPointerMove, { passive: true });
  wrapper.addEventListener('touchend',   onPointerUp);
})();




/* ─────────────────────────────────────────────────────────────
   HEADER — scroll behaviour
───────────────────────────────────────────────────────────── */
(function initHeader() {
  const header = $('#header');
  if (!header) return;

  let ticking = false;

  function onScroll() {
    if (!ticking) {
      requestAnimationFrame(() => {
        header.classList.toggle('scrolled', window.scrollY > 0);
        ticking = false;
      });
      ticking = true;
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll(); // run once on load
})();


/* ─────────────────────────────────────────────────────────────
   ACTIVE NAV — highlight current section
───────────────────────────────────────────────────────────── */
(function initActiveNav() {
  const sections  = $$('section[id]');
  const navLinks  = $$('.nav-link');
  if (!sections.length || !navLinks.length) return;

  let ticking = false;

  function updateNav() {
    const scrollMid = window.scrollY + window.innerHeight * 0.45;

    sections.forEach(section => {
      const top    = section.offsetTop;
      const bottom = top + section.offsetHeight;
      const id     = section.getAttribute('id');

      if (scrollMid >= top && scrollMid < bottom) {
        navLinks.forEach(link => {
          link.classList.toggle('is-active', link.getAttribute('href') === '#' + id);
        });
      }
    });
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(() => { updateNav(); ticking = false; });
      ticking = true;
    }
  }, { passive: true });
})();


/* ─────────────────────────────────────────────────────────────
   SCROLL REVEAL — IntersectionObserver
───────────────────────────────────────────────────────────── */
(function initReveal() {
  const revealEls = $$('.reveal');
  if (!revealEls.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;

      const delay = parseFloat(entry.target.dataset.delay) || 0;
      entry.target.style.transitionDelay = delay + 's';
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, {
    threshold: 0.1,
    rootMargin: '0px 0px -56px 0px',
  });

  revealEls.forEach(el => observer.observe(el));
})();


/* ─────────────────────────────────────────────────────────────
   PROCESS STACK — scroll-pinned editorial crossfade
   The section is N+1 viewport-heights tall; while it scrolls past,
   an inner sticky wrapper stays pinned and the 4 steps dissolve into
   each other (opacity + a little blur + drift — no card surfaces to
   slide over one another). The "+1" is a hold unit so the last step
   stays fully visible for a beat before the section lets go of scroll.
───────────────────────────────────────────────────────────── */
(function initProcessStack() {
  const section = document.querySelector('.process');
  if (!section) return;

  const cards = $$('.process__card', section);
  const progressBar = $('#processProgressBar', section);
  if (!cards.length) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) {
    section.classList.add('process--static');
    return;
  }

  const HOLD_UNITS = 1;
  const TOTAL_UNITS = cards.length + HOLD_UNITS;
  // Boundary between step i and i+1, as a fraction of total scroll
  const boundary = (i) => i / TOTAL_UNITS;
  // Half-width of the crossfade window around each boundary. Keeping
  // this small (relative to a unit) means most of each step's scroll
  // distance is spent fully visible and still — easier to read, less
  // chance of two steps feeling like they're fighting for attention.
  const TRANSITION = (1 / TOTAL_UNITS) * 0.15;

  function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function update() {
    const rect = section.getBoundingClientRect();
    const scrollable = rect.height - window.innerHeight;
    const progress = scrollable > 0 ? clamp(-rect.top / scrollable, 0, 1) : 0;

    cards.forEach((card, i) => {
      const isFirst = i === 0;
      const isLast = i === cards.length - 1;

      // Fade IN at this step's left boundary (first step is visible
      // from the very start, so it never needs to fade in).
      const inEdge = boundary(i);
      const fadeInT = isFirst
        ? 1
        : clamp((progress - (inEdge - TRANSITION)) / (TRANSITION * 2), 0, 1);

      // Fade OUT at the next step's boundary (last step has nothing
      // after it, so it never fades out — it just holds).
      const outEdge = boundary(i + 1);
      const fadeOutT = isLast
        ? 0
        : clamp((progress - (outEdge - TRANSITION)) / (TRANSITION * 2), 0, 1);

      const opacity = fadeInT * (1 - fadeOutT);
      const y = lerp(14, 0, fadeInT) + lerp(0, -14, fadeOutT);
      const blur = lerp(6, 0, fadeInT) + lerp(0, 4, fadeOutT);

      card.style.opacity = opacity.toFixed(3);
      card.style.transform = `translateY(${y.toFixed(2)}px)`;
      card.style.filter = `blur(${blur.toFixed(2)}px)`;
      card.style.zIndex = i;
    });

    if (progressBar) {
      progressBar.style.width = `${(progress * 100).toFixed(2)}%`;
    }
  }

  let ticking = false;
  function onScroll() {
    if (!ticking) {
      requestAnimationFrame(() => { update(); ticking = false; });
      ticking = true;
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
})();


/* ─────────────────────────────────────────────────────────────
   HAMBURGER / MOBILE MENU
───────────────────────────────────────────────────────────── */
(function initMenu() {
  const hamburger  = $('#hamburger');
  const mobileMenu = $('#mobileMenu');
  if (!hamburger || !mobileMenu) return;

  function closeMenu() {
    hamburger.classList.remove('is-open');
    mobileMenu.classList.remove('is-open');
    hamburger.setAttribute('aria-expanded', 'false');
    mobileMenu.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  hamburger.addEventListener('click', () => {
    const willOpen = !hamburger.classList.contains('is-open');
    hamburger.classList.toggle('is-open', willOpen);
    mobileMenu.classList.toggle('is-open', willOpen);
    hamburger.setAttribute('aria-expanded', String(willOpen));
    mobileMenu.setAttribute('aria-hidden', String(!willOpen));
    document.body.style.overflow = willOpen ? 'hidden' : '';
  });

  // Close when a link is clicked
  $$('.mobile-menu__link', mobileMenu).forEach(link => {
    link.addEventListener('click', closeMenu);
  });

  // Close on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenu();
  });
})();


/* ─────────────────────────────────────────────────────────────
   SMOOTH SCROLL — anchor links
───────────────────────────────────────────────────────────── */
(function initSmoothScroll() {
  $$('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', (e) => {
      const href = anchor.getAttribute('href');
      if (href === '#') {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const target = $(href);
      if (!target) return;

      e.preventDefault();
      const headerH = parseInt(
        getComputedStyle(document.documentElement).getPropertyValue('--header-h') || '72',
        10
      );
      const top = target.getBoundingClientRect().top + window.scrollY - headerH;
      window.scrollTo({ top, behavior: 'smooth' });
    });
  });
})();


/* ─────────────────────────────────────────────────────────────
   CONTACT FORM — Web3Forms integration
───────────────────────────────────────────────────────────── */
(function initForm() {
  const form = $('#contactForm');
  if (!form) return;

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const fields = {
    name:    { el: $('#name', form),    error: $('#nameError', form),    message: 'Vul je naam in.' },
    email:   { el: $('#email', form),   error: $('#emailError', form),   message: 'Vul een geldig e-mailadres in.' },
    message: { el: $('#message', form), error: $('#messageError', form), message: 'Vul een bericht in.' },
  };

  function setFieldError(field, message) {
    field.el.classList.toggle('is-invalid', Boolean(message));
    field.el.setAttribute('aria-invalid', message ? 'true' : 'false');
    if (field.error) {
      field.error.textContent = message || '';
      field.error.classList.toggle('is-visible', Boolean(message));
    }
  }

  function validateField(key) {
    const field = fields[key];
    const value = field.el.value.trim();

    let error = '';
    if (!value) {
      error = field.message;
    } else if (key === 'email' && !EMAIL_RE.test(value)) {
      error = 'Vul een geldig e-mailadres in (bijv. naam@voorbeeld.nl).';
    }

    setFieldError(field, error);
    return !error;
  }

  function validateForm() {
    let isValid = true;
    let firstInvalid = null;

    Object.keys(fields).forEach((key) => {
      const ok = validateField(key);
      if (!ok) {
        isValid = false;
        if (!firstInvalid) firstInvalid = fields[key].el;
      }
    });

    if (firstInvalid) firstInvalid.focus();
    return isValid;
  }

  // Validate as the user leaves a field, clear error as they retype
  Object.keys(fields).forEach((key) => {
    const field = fields[key];
    if (!field.el) return;
    field.el.addEventListener('blur', () => validateField(key));
    field.el.addEventListener('input', () => {
      if (field.el.classList.contains('is-invalid')) validateField(key);
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    const btn = form.querySelector('button[type="submit"]');
    const original = btn.textContent;

    // Prepare form data
    const formData = new FormData(form);
    formData.append('access_key', 'd99f7a0c-7ddc-410e-a919-a20759216507');

    // Show loading state
    btn.textContent = 'Verstuuren...';
    btn.disabled = true;

    try {
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        body: formData
      });

      const data = await response.json();

      if (response.ok) {
        // Success state
        btn.textContent = 'Bericht verstuurd ✓';
        btn.style.cssText =
          'background:#16a34a;border-color:#16a34a;transform:none;box-shadow:none;';
        form.reset();
        Object.keys(fields).forEach((key) => setFieldError(fields[key], ''));

        // Reset after 4 seconds
        setTimeout(() => {
          btn.textContent = original;
          btn.style.cssText = '';
          btn.disabled = false;
        }, 4000);
      } else {
        // Error from API
        btn.textContent = 'Fout bij verzenden';
        btn.style.cssText =
          'background:#dc2626;border-color:#dc2626;transform:none;box-shadow:none;';

        setTimeout(() => {
          btn.textContent = original;
          btn.style.cssText = '';
          btn.disabled = false;
        }, 4000);
      }
    } catch (error) {
      // Network error
      btn.textContent = 'Verbindingsfout';
      btn.style.cssText =
        'background:#dc2626;border-color:#dc2626;transform:none;box-shadow:none;';

      setTimeout(() => {
        btn.textContent = original;
        btn.style.cssText = '';
        btn.disabled = false;
      }, 4000);
    }
  });
})();


/* ─────────────────────────────────────────────────────────────
   EXPERTISE CARDS — custom tilt (pointer follow)
───────────────────────────────────────────────────────────── */
(function initExpertiseTilt() {
  const cards = [...document.querySelectorAll('.expertise .tilt-card')];
  if (!cards.length) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (reducedMotion || !canHover) return;

  const MAX_ROTATION = 10;
  const FOLLOW_SMOOTHNESS = 0.14;
  const RESET_SMOOTHNESS = 0.18;
  const HOVER_LIFT = 6;
  const HOVER_SCALE = 1.01;

  cards.forEach((card) => {
    let currentRX = 0;
    let currentRY = 0;
    let targetRX = 0;
    let targetRY = 0;
    let isHovering = false;
    let frameId = null;

    function paintTransform() {
      const lift = isHovering ? HOVER_LIFT : 0;
      const scale = isHovering ? HOVER_SCALE : 1;

      card.style.transform =
        `perspective(900px) rotateX(${currentRY.toFixed(3)}deg) rotateY(${currentRX.toFixed(3)}deg) translateY(${-lift}px) scale(${scale})`;
    }

    function animate() {
      const smoothness = isHovering ? FOLLOW_SMOOTHNESS : RESET_SMOOTHNESS;
      currentRX += (targetRX - currentRX) * smoothness;
      currentRY += (targetRY - currentRY) * smoothness;

      const needsMoreFrames =
        Math.abs(targetRX - currentRX) > 0.02 ||
        Math.abs(targetRY - currentRY) > 0.02;

      paintTransform();

      if (needsMoreFrames || isHovering) {
        frameId = requestAnimationFrame(animate);
      } else {
        frameId = null;
        card.style.transform = '';
      }
    }

    function queueAnimation() {
      if (frameId !== null) return;
      frameId = requestAnimationFrame(animate);
    }

    card.addEventListener('pointerenter', () => {
      isHovering = true;
      queueAnimation();
    });

    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;

      const nx = x * 2 - 1;
      const ny = y * 2 - 1;

      targetRX = nx * MAX_ROTATION;
      targetRY = -ny * MAX_ROTATION;
      queueAnimation();
    });

    card.addEventListener('pointerleave', () => {
      isHovering = false;
      targetRX = 0;
      targetRY = 0;
      queueAnimation();
    });
  });
})();

/* ─────────────────────────────────────────────────────────────
   LOADING SCREEN — fade out after page load
───────────────────────────────────────────────────────────── */
(function initLoadingScreen() {
  const loadingScreen = document.getElementById('loadingScreen');
  if (!loadingScreen) return;

  window.addEventListener('load', () => {
    setTimeout(() => {
      loadingScreen.classList.add('hide');
    }, 2500);
  });

  // Fallback if page load takes too long
  setTimeout(() => {
    if (!loadingScreen.classList.contains('hide')) {
      loadingScreen.classList.add('hide');
    }
  }, 4000);
})();

/* ─────────────────────────────────────────────────────────────
   PAGE TRANSITIONS — bar wipe on external navigation
───────────────────────────────────────────────────────────── */
(function initPageTransitions() {
  // Build overlay with bars
  const overlay = document.createElement('div');
  overlay.className = 'page-transition';

  const BAR_COUNT = 5;
  for (let i = 0; i < BAR_COUNT; i++) {
    const bar = document.createElement('div');
    bar.className = 'page-transition__bar';
    overlay.appendChild(bar);
  }
  document.body.appendChild(overlay);

  // Total duration: bar animation (0.5s) + max stagger (0.20s) = 700ms
  const ANIM_DURATION = 750;

  function showOverlay() {
    overlay.classList.add('active');
  }

  function hideOverlay() {
    // CSS transition on opacity/visibility handles the fade-out
    overlay.classList.remove('active');
  }

  // Intercept all external links
  document.querySelectorAll('a[href^="http"]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const href = link.getAttribute('href');
      const newTab = link.target === '_blank';

      showOverlay();

      setTimeout(() => {
        if (newTab) {
          window.open(href, '_blank', 'noopener,noreferrer');
          // Fade overlay back out after the new tab opens
          setTimeout(hideOverlay, 300);
        } else {
          window.location.href = href;
        }
      }, ANIM_DURATION);
    });
  });

  // Reset overlay on back-button navigation
  window.addEventListener('pageshow', hideOverlay);
})();
