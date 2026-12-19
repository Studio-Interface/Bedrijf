/* =============================================================
   Studio Interface — upgrade
   Vanilla JS, geen dependencies
   ============================================================= */
'use strict';

const $  = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── Laadscherm ─────────────────────────────────────────────
   Wacht tot de klok rond is en de pagina geladen is (hooguit 4 s),
   daarna vliegt het logo naar het beeldmerk in de header.      */
(async function initLoader() {
  const root = document.documentElement, loader = $('#loader'), logo = $('.loader__logo');
  const loaded = new Promise(r => document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true }));
  const limit = new Promise(r => setTimeout(r, 4000));
  const noScroll = e => e.preventDefault();
  loader.addEventListener('wheel', noScroll, { passive: false });

  const sweep = loader.getAnimations({ subtree: true }).filter(a => a.animationName === 'sweep').map(a => a.finished.catch(() => {}));
  await Promise.all([Promise.race([loaded, limit]), ...sweep]);

  if (!reduceMotion && root.classList.contains('is-loading')) {
    // Plek van de J binnen het headerlogo (viewBox 70,5 hoog), omgerekend naar dit ronde logo
    const img = $('.header__logo img').getBoundingClientRect(), from = logo.getBoundingClientRect();
    const u = img.height / 70.5, w = 137.97 * .7684 * u, h = 137.97 * .7623 * u;
    const x = img.left - 25.58 * u + w / 2 - (from.left + from.width / 2);
    const y = img.top - 17.84 * u + h / 2 - (from.top + from.height / 2);
    loader.classList.add('is-leaving');
    root.classList.replace('is-loading', 'is-flying');
    await logo.animate(
      { transform: ['none', `translate(${x}px, ${y}px) scale(${w / from.width}, ${h / from.height})`] },
      { duration: 1000, easing: 'cubic-bezier(.65, 0, .2, 1)', fill: 'forwards' }
    ).finished;
    root.classList.remove('is-flying');
  }
  root.classList.remove('is-loading');
  loader.remove();
})();

/* ── Schuivende markering achter de actieve knop ────────── */
function movePill(track, target) {
  const pill = $('.pill', track);
  pill.classList.toggle('is-on', !!target);
  if (!target) return;
  const t = target.getBoundingClientRect(), r = track.getBoundingClientRect();
  if (!t.width) return;
  pill.style.setProperty('--px', `${t.left - r.left}px`);
  pill.style.setProperty('--py', `${t.top - r.top}px`);
  pill.style.setProperty('--pw', `${t.width}px`);
  pill.style.setProperty('--ph', `${t.height}px`);
  // Pas animeren na de eerste plaatsing, anders schuift hij vanaf de rand binnen
  requestAnimationFrame(() => requestAnimationFrame(() => pill.classList.add('is-ready')));
}

/* ── Scrollen: header, scroll-indicator en lijn bij de stappen ─ */
const header = $('#header');
const sheet = $('.sheet');
const steps = $$('#steps .step');
const scrollHint = $('.hero__scroll');
let scrollFrame = null;

function onScroll() {
  scrollFrame = null;
  const y = header.getBoundingClientRect().top + 33;
  const band = sheet.getBoundingClientRect();
  if (band.top <= y && band.bottom >= y) header.dataset.tone = 'light'; else delete header.dataset.tone;
  scrollHint.classList.toggle('is-hidden', scrollY > 40);

  // Lichte band: open zodra de bovenkant op een derde van het scherm is, dicht als de onderkant voorbij het midden komt
  if (!reduceMotion) {
    const enter = (band.top / innerHeight - .3) / .6, leave = (.6 - band.bottom / innerHeight) / .45;
    sheet.style.setProperty('--in', Math.min(1, Math.max(0, enter, leave)).toFixed(3));
  }

  const mark = innerHeight * .62;
  steps.forEach(step => {
    const r = step.getBoundingClientRect();
    step.classList.toggle('is-on', r.top + 26 <= mark);
    step.style.setProperty('--fill', Math.min(1, Math.max(0, (mark - r.top - 52) / (r.height - 52))).toFixed(3));
  });
}
const queueScroll = () => { if (scrollFrame === null) scrollFrame = requestAnimationFrame(onScroll); };
addEventListener('scroll', queueScroll, { passive: true });
addEventListener('resize', queueScroll, { passive: true });
onScroll();

/* ── Mobiel menu ────────────────────────────────────────── */
const menuBtn = $('#menuBtn');
const mobileNav = $('#mobileNav');
function toggleMenu(open) {
  menuBtn.setAttribute('aria-expanded', open);
  mobileNav.hidden = !open;
}
menuBtn.addEventListener('click', () => toggleMenu(mobileNav.hidden));
mobileNav.addEventListener('click', e => { if (e.target.closest('a')) toggleMenu(false); });
// Sluiten als je buiten het menu tikt
document.addEventListener('pointerdown', e => {
  if (mobileNav.hidden) return;
  if (mobileNav.contains(e.target) || menuBtn.contains(e.target)) return;
  toggleMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !mobileNav.hidden) { toggleMenu(false); menuBtn.focus(); }
});

/* ── Actieve sectie in het menu ─────────────────────────── */
const nav = $('.nav');
const navLinks = $$('a', nav);
const spied = [...navLinks.map(a => $(a.getAttribute('href'))), $('#top'), $('#verschil'), $('#contact')];
let currentLink = null;
const spy = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    currentLink = navLinks.find(a => a.getAttribute('href') === '#' + entry.target.id) || null;
    navLinks.forEach(a => a === currentLink ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    movePill(nav, currentLink);
  });
}, { rootMargin: '-45% 0px -50% 0px' });
spied.forEach(s => spy.observe(s));

/* ── Werk: slideshow met kaarten achter elkaar ──────────────
   pos is een kommagetal (0 = eerste project). Slepen zet pos
   direct, loslaten geeft de snelheid door aan een veer. Daardoor
   kun je de beweging altijd onderbreken.                      */
(function initFlow() {
  const view = $('#flow');
  const stage = $('#flowStage');
  const cards = $$('.flow__card', stage);
  const picker = $('#flowPicker');
  const picks = $$('button', picker);
  const captions = $$('#flowCaptions .caption');
  const status = $('#flowStatus');
  const n = cards.length;

  const STIFF = 190, DAMP = 25;          // kort en strak, met heel lichte uitloop
  let pos = 0, vel = 0, target = 0, frame = null, last = 0, active = -1;
  let cardW = cards[0].offsetWidth;
  let drag = null, dragged = false;

  const mod = i => ((i % n) + n) % n;
  // Kortste afstand van kaart tot midden, in een doorlopende kring
  const offset = i => { const o = mod(i - pos); return o >= n / 2 ? o - n : o; };

  function render() {
    cards.forEach((card, i) => {
      const o = offset(i), a = Math.abs(o), near = Math.min(a, 1), far = Math.max(0, a - 1);
      const x = Math.sign(o) * (near * .5 + far * .12) * cardW;
      const scale = 1 - near * .2 - far * .12;
      card.style.transform = `perspective(1400px) translate3d(${x.toFixed(1)}px,0,0) rotateY(${(-Math.sign(o) * near * 16).toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      card.style.zIndex = 10 - Math.round(a * 4);
      card.style.opacity = Math.max(0, 1 - far * 1.8).toFixed(3);
      card.style.visibility = far > .56 ? 'hidden' : 'visible';
      card.style.setProperty('--dim', (near * .5).toFixed(3));
    });
  }

  function setActive(i, announce) {
    if (i === active) return;
    active = i;
    captions.forEach((c, k) => c.classList.toggle('is-active', k === i));
    picks.forEach((b, k) => k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
    view.style.setProperty('--glow', cards[i].dataset.glow);
    movePill(picker, picks[i]);
    if (announce) status.textContent = `Project ${i + 1} van ${n}: ${$('h3', captions[i]).textContent}`;
  }

  function tick(now) {
    const dt = Math.min(Math.max(now - last, 0) / 1000, .1); last = now;
    const sub = Math.max(1, Math.ceil(dt / .008));   // kleine stapjes: zelfde tempo bij 30, 60 en 120 Hz
    for (let s = 0; s < sub; s++) {
      vel += (STIFF * (target - pos) - DAMP * vel) * dt / sub;
      pos += vel * dt / sub;
    }
    if (Math.abs(target - pos) < .0008 && Math.abs(vel) < .005) {
      pos = target = mod(target); vel = 0; frame = null; render(); return;
    }
    render();
    frame = requestAnimationFrame(tick);
  }
  function stop() { cancelAnimationFrame(frame); frame = null; }

  function go(to) {
    target = to;
    setActive(mod(to), true);
    if (reduceMotion) { stop(); pos = target = mod(to); vel = 0; render(); return; }
    if (frame === null) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }
  const step = d => go(Math.round(target) + d);
  const goTo = i => { let d = mod(i - target); if (d > n / 2) d -= n; go(Math.round(target + d)); };

  $('#flowPrev').addEventListener('click', () => step(-1));
  $('#flowNext').addEventListener('click', () => step(1));
  picks.forEach((b, i) => b.addEventListener('click', () => goTo(i)));
  view.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft')  { e.preventDefault(); step(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  });

  // Klik op een kaart achteraan haalt hem naar voren, klik op de voorste opent de site
  cards.forEach((card, i) => card.addEventListener('click', e => {
    if (dragged) { e.preventDefault(); return; }
    if (i !== active) { e.preventDefault(); goTo(i); }
  }));

  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    dragged = false;
    drag = { id: e.pointerId, x: e.clientX, pos, from: Math.round(target), lastX: e.clientX, lastT: e.timeStamp, v: 0, on: false };
  });
  stage.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.on) {
      if (Math.abs(dx) < 6) return;
      drag.on = dragged = true; drag.x = e.clientX; drag.pos = pos;
      stop(); vel = 0;
      stage.setPointerCapture(e.pointerId);
      stage.classList.add('is-dragging');
      return;
    }
    const dt = e.timeStamp - drag.lastT;
    if (dt > 0) drag.v = .6 * drag.v + .4 * (-(e.clientX - drag.lastX) / (cardW * .5)) / (dt / 1000);
    drag.lastX = e.clientX; drag.lastT = e.timeStamp;
    pos = drag.pos - dx / (cardW * .5);
    render();
  });
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.on) return;
    stage.classList.remove('is-dragging');
    const v = e.timeStamp - d.lastT > 90 ? 0 : d.v;      // stilgehouden: geen vaart meer
    const landing = Math.round(pos + v * .18);            // waar zou hij uitrollen?
    vel = Math.max(-9, Math.min(9, v));
    go(Math.max(d.from - 1, Math.min(d.from + 1, landing)));
    setTimeout(() => { dragged = false; }, 0);
  }
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);

  const refit = () => { cardW = cards[0].offsetWidth; render(); movePill(picker, picks[active]); movePill(nav, currentLink); };
  addEventListener('resize', refit, { passive: true });
  document.fonts.ready.then(refit);

  setActive(0, false);
  render();
})();

/* ── Diensten: voorbeeldsite op telefoon, tablet en laptop ─ */
(function initDemo() {
  const demo = $('#demo'), track = $('#deviceSegment .segment__track');
  const WIDTH = { laptop: 620, tablet: 350, phone: 208 };
  // Op een telefoon begin je met de telefoonweergave
  if (innerWidth <= 720) $('input[value="phone"]', track).checked = true;
  const sync = () => {
    const input = $('input:checked', track);
    demo.dataset.device = input.value;
    // Past het scherm niet in de kolom, dan schaalt het hele apparaat mee
    demo.style.setProperty('--s', Math.min(1, demo.clientWidth / WIDTH[input.value]).toFixed(3));
    movePill(track, input.parentElement);
  };
  track.addEventListener('change', sync);
  addEventListener('resize', sync, { passive: true });
  document.fonts.ready.then(sync);
  sync();
})();

/* ── Achtergrond: zwevende deeltjes (uit de oude site) ──── */
(function initParticles() {
  const canvas = $('#particles');
  const ctx = canvas.getContext('2d');
  const COUNT = 100;
  let W, H;

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const rnd = () => ({
    x: Math.random() * W, y: Math.random() * H,
    r: Math.random() * 1.5 + .5,
    vx: (Math.random() - .5) * .3, vy: (Math.random() - .5) * .3,
    a: Math.random() * .4 + .1,
  });

  function draw() {
    ctx.clearRect(0, 0, W, H);
    for (const p of particles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(158, 185, 246, ${p.a})`;
      ctx.fill();
      if (!reduceMotion) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < -5) p.x = W + 5; if (p.x > W + 5) p.x = -5;
        if (p.y < -5) p.y = H + 5; if (p.y > H + 5) p.y = -5;
      }
    }
    if (!reduceMotion) requestAnimationFrame(draw);
  }

  resize();
  const particles = Array.from({ length: COUNT }, rnd);
  addEventListener('resize', () => { resize(); if (reduceMotion) draw(); }, { passive: true });
  draw();
})();

/* ── Hero-blobs: bewegen mee met de muis (uit de oude site) ── */
(function initHeroBlobs() {
  const bg = $('#heroBg');
  if (reduceMotion || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const wraps = $$('.hero__blob-wrap', bg);
  const STRENGTH = [26, -20];
  let tx = 0, ty = 0, cx = 0, cy = 0, frame = null;

  function paint() {
    cx += (tx - cx) * .08; cy += (ty - cy) * .08;
    wraps.forEach((w, i) => {
      const s = STRENGTH[i];
      w.style.transform = `translate(${(cx * s).toFixed(2)}px, ${(cy * s).toFixed(2)}px)`;
    });
    const settled = Math.abs(tx - cx) < .001 && Math.abs(ty - cy) < .001;
    frame = settled ? null : requestAnimationFrame(paint);
  }
  addEventListener('pointermove', e => {
    tx = (e.clientX / innerWidth) * 2 - 1;
    ty = (e.clientY / innerHeight) * 2 - 1;
    if (frame === null) frame = requestAnimationFrame(paint);
  }, { passive: true });
})();

/* ── Contactformulier (Web3Forms) ───────────────────────── */
(function initForm() {
  const form = $('#contactForm');

  const btn = $('#submitBtn');
  const done = $('#formDone');
  const fail = $('#formFail');
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const fields = {
    name:    { el: $('#name'),    err: $('#nameError'),    msg: 'Vul je naam in.' },
    email:   { el: $('#email'),   err: $('#emailError'),   msg: 'Vul je e-mailadres in.' },
    message: { el: $('#message'), err: $('#messageError'), msg: 'Schrijf kort waar je hulp bij zoekt.' },
  };

  function check(key) {
    const f = fields[key];
    // Vergevingsgezind: spaties weg, e-mail in kleine letters
    let value = f.el.value.trim();
    if (key === 'email') { value = value.replace(/\s+/g, '').toLowerCase(); f.el.value = value; }

    let error = '';
    if (!value) error = f.msg;
    else if (key === 'email' && !EMAIL_RE.test(value)) error = 'Dit e-mailadres klopt niet. Controleer het, bijvoorbeeld naam@bedrijf.nl.';

    f.el.classList.toggle('is-invalid', !!error);
    f.el.setAttribute('aria-invalid', !!error);
    f.err.textContent = error;
    return !error;
  }

  Object.keys(fields).forEach(key => {
    const f = fields[key];
    f.el.addEventListener('blur', () => { if (f.el.value) check(key); });
    f.el.addEventListener('input', () => { if (f.el.classList.contains('is-invalid')) check(key); });
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    fail.hidden = true;

    const results = Object.keys(fields).map(check);
    const firstBad = Object.keys(fields).find((k, i) => !results[i]);
    if (firstBad) { fields[firstBad].el.focus(); return; }

    const original = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Bezig met versturen…';

    const data = new FormData(form);
    data.append('access_key', 'd99f7a0c-7ddc-410e-a919-a20759216507');
    data.append('subject', 'Nieuwe aanvraag via studiointerface.nl');

    try {
      const res = await fetch('https://api.web3forms.com/submit', { method: 'POST', body: data });
      if (!res.ok) throw new Error('send failed');
      form.reset();
      done.hidden = false;
      done.focus();
    } catch {
      fail.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = original;
    }
  });
})();
