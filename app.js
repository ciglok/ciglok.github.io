{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;
const { T, MENU, QUOTES } = window.CIGLOK;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const motion = !reduce && !!(window.gsap && window.ScrollTrigger);
if (!motion) html.classList.add('reduce');

/* ---------- language ---------- */
const LANGS = ['de', 'tr', 'en'];
const pick = () => {
  const h = location.hash.slice(1);
  if (LANGS.includes(h)) return h;
  try { const s = localStorage.getItem('ciglok-lang'); if (LANGS.includes(s)) return s; } catch (e) {}
  return (navigator.languages || [navigator.language || 'de']).map(x => x.slice(0, 2).toLowerCase()).find(x => LANGS.includes(x)) || 'de';
};
let lang = pick();

/* Berlin time, independent of the visitor's clock zone */
const berlin = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Berlin', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23'
  }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { day: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday), mins: +p.hour * 60 + +p.minute };
};

function render() {
  const t = T[lang];
  html.lang = lang;
  document.title = t.title;
  $$('[data-t]').forEach(el => { el.innerHTML = t[el.dataset.t]; });
  $$('[data-alt]').forEach(el => { el.alt = t[el.dataset.alt]; });
  $$('.langs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  $('#badgeT').textContent = t.badge;
  $('#badgeN').textContent = t.num;
  $('#score').textContent = t.num;
  $('#saytext').textContent = t.say;

  $('#band').innerHTML = t.band.map(x => `<span>${x}</span>`).join('').repeat(4);

  $('#strack').setAttribute('aria-label', t.stepsH);
  /* a tab stop only where the list really scrolls sideways */
  requestAnimationFrame(() => { const st = $('#strack'); if (st.scrollWidth > st.clientWidth + 2) st.tabIndex = 0; else st.removeAttribute('tabindex'); });
  $('#strack').innerHTML = t.steps.map(([h, p], i) =>
    `<li><span class="n" aria-hidden="true">${i + 1}</span><h3>${h}</h3><p>${p}</p></li>`).join('');

  $('#mlist').innerHTML = MENU.map(m => {
    const [name, note] = t.menu[m.id];
    const price = m.v
      ? `<span class="pv">${m.v.map(([k, p]) => `<span><small>${t.sizes[k]}</small><span class="pr">${p}</span></span>`).join('')}</span>`
      : (m.p ? `<span class="pr">${m.p}</span>` : '');
    return `<li${m.v ? ' class="multi"' : ''}><img src="img/m-${m.id}.webp" width="360" height="360" alt="" loading="lazy"><span class="mn"><b>${name}</b>${note ? `<small>${note}</small>` : ''}</span>${price}</li>`;
  }).join('');
  $('#facts').innerHTML = t.facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');

  $('#vlist').innerHTML = '<i class="vline" id="vline"></i>' + QUOTES.map(q =>
    `<blockquote><b class="yr">${q.y}</b><div><span lang="${q.lang}" translate="no"><span class="q">${q.lang === 'de' ? '„' : '“'}</span>${q.t}<span class="q">${q.lang === 'de' ? '“' : '”'}</span></span>` +
    (q.lang !== lang ? `<span class="tl">${q[lang]}</span>` : '') +
    `<cite>${t.cite}</cite></div></blockquote>`).join('');
  $$('.tl[data-t]').forEach(el => { el.hidden = !el.textContent; });

  const { day, mins } = berlin();
  const open = mins >= 600 && mins < 1260;
  const st = open ? t.open : (mins < 600 ? t.before : t.after);
  $('#days').innerHTML = t.days.map((d, i) =>
    `<li class="${i === day ? 'today' : ''}"><span>${d}${i === day ? `<em>${t.today}</em>` : ''}</span><span>${t.hrs}</span></li>`).join('');
  $('#statusT').textContent = st;
  $('#status').classList.toggle('closed', !open);
  /* the same status rides along in the phone dock (idea: HyperUI announcement strip) */
  $('#dstat').textContent = st;
  $('#dstat').classList.toggle('closed', !open);
}

function setLang(l) {
  if (!LANGS.includes(l) || l === lang) return;
  lang = l;
  try { localStorage.setItem('ciglok-lang', l); } catch (e) {}
  try { history.replaceState(null, '', '#' + l); } catch (e) {}
  render();
  if (motion) {
    const y = scrollY;
    scenes(); ScrollTrigger.refresh(); scrollTo(0, y);
    /* entrances already passed stay finished instead of replaying */
    ScrollTrigger.getAll().forEach(s => { if (s.animation && !s.vars.scrub && s.start < y) s.animation.progress(1); });
  }
}
$$('.langs button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
addEventListener('hashchange', () => setLang(location.hash.slice(1)));

/* phone dock: shown between the hero and the visit block, which carry the same buttons. No layout reads. */
if ('IntersectionObserver' in window) {
  const dock = $('#dock'), seen = new Map();
  const io = new IntersectionObserver(es => {
    es.forEach(e => seen.set(e.target, e.isIntersecting));
    dock.classList.toggle('on', ![...seen.values()].some(Boolean));
  });
  [$('.hero'), $('#besuch'), $('.foot')].forEach(el => { seen.set(el, el.classList.contains('hero')); io.observe(el); });
}

const split = el => { el.innerHTML = [...el.textContent].map(c => `<span class="ch">${c}</span>`).join(''); return $$('.ch', el); };

render();

/* ---------- motion ---------- */
let ctx, lenis;
function scenes() {
  if (ctx) ctx.revert();
  ctx = gsap.context(() => {
    let undo = () => {};
    const wide = () => innerWidth >= 800;
    /* Lenis already smooths the wheel, so scrubs only add smoothing on touch */
    const sc = matchMedia('(pointer:fine)').matches ? true : 0.6;

    /* hero: only the photo and the wordmark drift; text and buttons stay put */
    gsap.to('#himg', { yPercent: 10, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.htitle', { yPercent: -12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('#spin', { rotate: 120, svgOrigin: '100 100', ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    /* headings rise out of their mask */
    $$('.mh > span').forEach(s => gsap.from(s, { yPercent: 115, duration: 1.2, ease: 'expo.out',
      scrollTrigger: { trigger: s.parentNode, start: 'top 90%' } }));

    /* band follows the scroll: speed, direction and lean (idea: React Bits ScrollVelocity) */
    {
      const band = $('#band'); band.style.animation = 'none';
      let bx = 0, dir = -1, sk = 0, half = band.scrollWidth / 2;
      const bst = ScrollTrigger.create({ trigger: '.band', start: 'top bottom', end: 'bottom top', onRefresh: () => { half = band.scrollWidth / 2; } });
      const tick = (t, dt) => {
        if (!bst.isActive || !half) return;
        const v = bst.getVelocity();
        if (Math.abs(v) > 40) dir = v > 0 ? -1 : 1;
        bx = gsap.utils.wrap(-half, 0, bx + dir * (40 + Math.min(Math.abs(v) / 8, 240)) * dt / 1000);
        sk += (gsap.utils.clamp(-8, 8, -v / 250) - sk) * 0.12;
        gsap.set(band, { x: bx, skewX: sk });
      };
      gsap.ticker.add(tick);
      /* gsap.context reverts tweens, not ticker callbacks */
      undo = () => { gsap.ticker.remove(tick); band.style.cssText = ''; };
    }

    /* the one held moment: the name parts, Cig goes spicy, lok goes sweet, then it rests on the words */
    const cig = $('#wcig'), lok = $('#wlok');
    const mid = el => el.offsetLeft + el.offsetWidth / 2;
    /* on phones the halves stack: move apart first, then centre, so the letters never cross */
    const ph = wide() ? 0 : .5;
    gsap.timeline({ defaults: { ease: 'power2.inOut', duration: 1 },
      scrollTrigger: { trigger: '#split', start: 'top top', end: '+=150%', pin: true, scrub: sc, anticipatePin: 1, invalidateOnRefresh: true } })
      .fromTo('#hcig', { clipPath: () => wide() ? 'inset(0% 80% 0% 0%)' : 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)' }, 0)
      .fromTo('#hlok', { clipPath: () => wide() ? 'inset(0% 0% 0% 80%)' : 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)' }, 0)
      .fromTo('.half img', { scale: 1.25 }, { scale: 1 }, 0)
      .to(cig, { y: () => wide() ? 0 : -$('#sstage').offsetHeight * .27, scale: .62, color: '#f4e4cc' }, 0)
      .to(cig, { x: () => (wide() ? innerWidth * .25 : innerWidth * .5) - mid(cig), duration: 1 - ph }, ph)
      .to(lok, { y: () => wide() ? 0 : $('#sstage').offsetHeight * .2, scale: .62, color: '#f6c945' }, 0)
      .to(lok, { x: () => (wide() ? innerWidth * .75 : innerWidth * .5) - mid(lok), duration: 1 - ph }, ph)
      .fromTo('.half figcaption', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .3, stagger: .08 }, .72)
      .fromTo('.split .tag', { opacity: 0 }, { opacity: 1, duration: .2 }, .8)
      .to({}, { duration: .45 });
    /* the split photos are decoded before the pin arrives, so a fast flick never shows blank halves */
    ScrollTrigger.create({ trigger: '#split', start: 'top 250%', once: true,
      onEnter: () => $$('.half img').forEach(i => { i.loading = 'eager'; i.decode && i.decode().catch(() => {}); }) });

    /* lokma: the arch wipes open */
    gsap.from('.lclip', { clipPath: 'inset(100% 0% 0% 0% round 999px 999px 28px 28px)', duration: 1.5, ease: 'expo.out', scrollTrigger: { trigger: '#lfig', start: 'top 85%' } });

    /* menu rows arrive quietly */
    $$('.mlist li').forEach(li => gsap.from(li, { y: 14, opacity: 0, duration: .6, ease: 'power2.out', scrollTrigger: { trigger: li, start: 'top 92%' } }));

    /* guest timeline: the line grows with the scroll */
    gsap.fromTo('#vline', { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.vlist', start: 'top 75%', end: 'bottom 60%', scrub: sc } });

    /* the close: the name comes back together, the echo of the split */
    gsap.from('#fbig .ch', { xPercent: i => (i < 3 ? -90 : 90), ease: 'none',
      scrollTrigger: { trigger: '.foot', start: 'top bottom', end: 'bottom bottom', scrub: sc } });
    return () => undo();
  });
}

if (motion) {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const ch = split($('#htitle'));
  split($('#fbig'));
  $('#fbig').style.overflow = 'clip';

  /* smooth wheel scrolling; touch stays native. Scrolling is never locked. */
  lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  /* nav: solid after the hero top, steps aside on phones while scrolling down; progress hairline (idea: Magic UI scroll-progress) */
  const nav = $('#nav'), prog = $('#prog');
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: s => {
    const y = s.scroll();
    nav.classList.toggle('solid', y > 60);
    nav.classList.toggle('away', s.direction === 1 && y > 500);
    gsap.set(prog, { scaleX: s.progress });
  } });

  /* intro: a short wipe on the first visit of a session, none after. Any input finishes it at once. */
  let seen = false; try { seen = sessionStorage.getItem('ciglok-seen') === '1'; sessionStorage.setItem('ciglok-seen', '1'); } catch (e) {}
  gsap.set(ch, { yPercent: 110, rotate: 5 });
  /* the buttons only rise; fading them would dip their contrast for a moment */
  gsap.set('[data-in]', { y: 26 }); gsap.set('[data-in]:not(.hcta)', { opacity: 0 });
  gsap.set('#himg', { scale: 1.14 });
  gsap.set('#badge', { scale: .85, opacity: 0, rotate: -30 });
  const t0 = seen ? 0 : 0.6;
  const intro = gsap.timeline({ defaults: { ease: 'expo.out' }, onComplete: () => gsap.set(ch, { clearProps: 'transform' }) });
  if (seen) gsap.set('#loader', { display: 'none' });
  else intro.to('.lmark', { clipPath: 'inset(0 0% 0 0)', duration: .8, ease: 'power3.inOut' }, 0)
    .to('#loader', { yPercent: -100, duration: .9, ease: 'expo.inOut' }, t0)
    .set('#loader', { display: 'none' }, t0 + .9);
  intro.to('#himg', { scale: innerWidth >= 900 ? 1 : 1.04, duration: 2.4 }, t0)
    .to(ch, { yPercent: 0, rotate: 0, duration: 1.2, stagger: 0.05 }, t0 + .25)
    .to('[data-in]', { y: 0, opacity: 1, duration: 1, stagger: 0.1 }, t0 + .5)
    .to('#badge', { scale: 1, opacity: 1, rotate: 0, duration: 1.2 }, t0 + .7);
  const skip = () => intro.progress(1);
  ['wheel', 'touchstart', 'keydown'].forEach(ev => addEventListener(ev, skip, { once: true, passive: true }));

  scenes();

  /* a tap on a main button throws a few sparks (idea: React Bits ClickSpark) */
  $$('.btn').forEach(b => b.addEventListener('pointerdown', e => {
    for (let i = 0; i < 8; i++) {
      const s = document.createElement('i'), a = i / 8 * Math.PI * 2;
      s.className = 'spark'; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px';
      document.body.append(s);
      gsap.fromTo(s, { rotation: a * 57.3 + 90 }, { x: Math.cos(a) * 34, y: Math.sin(a) * 34, scaleY: 0, duration: .5, ease: 'power3.out', onComplete: () => s.remove() });
    }
  }, { passive: true }));

  /* in-page links glide */
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const t = $(a.getAttribute('href')); if (!t) return; e.preventDefault(); lenis.scrollTo(t, { offset: -70, duration: 1.4 });
  }));
  addEventListener('load', () => ScrollTrigger.refresh());
}
}
