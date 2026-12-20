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
  const n = (navigator.language || 'de').slice(0, 2).toLowerCase();
  return LANGS.includes(n) ? n : 'de';
};
let lang = pick();
let words = [];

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

  $('#saytext').innerHTML = t.say.split(/\s+/).map(w => `<span class="w">${w}</span>`).join(' ');
  words = $$('#saytext .w');
  if (!motion) words.forEach(w => w.style.opacity = 1);

  $('#band').innerHTML = t.band.map(x => `<span>${x}</span>`).join('').repeat(4);

  $('#strack').innerHTML = t.steps.map(([h, p], i) =>
    `<li><span class="n" aria-hidden="true">${i + 1}</span><span class="k">${t.step} ${i + 1}</span><h3>${h}</h3><p>${p}</p></li>`).join('');

  $('#mlist').innerHTML = MENU.map(m => {
    const [name, note] = t.menu[m.id];
    const price = m.v
      ? `<span class="pv">${m.v.map(([k, p]) => `<span><small>${t.sizes[k]}</small><span class="pr">${p}</span></span>`).join('')}</span>`
      : (m.p ? `<span class="pr">${m.p}</span>` : '');
    return `<li${m.v ? ' class="multi"' : ''}><img src="img/m-${m.id}.webp" width="640" height="640" alt="" loading="lazy"><span class="mn"><b>${name}</b>${note ? `<small>${note}</small>` : ''}</span>${price}</li>`;
  }).join('');
  $('#facts').innerHTML = t.facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');

  $('#vlist').innerHTML = '<i class="vline" id="vline"></i>' + QUOTES.map(q =>
    `<blockquote><b class="yr">${q.y}</b><div><span lang="${q.lang}"><span class="q">“</span>${q.t}<span class="q">”</span></span>` +
    (q.lang !== lang ? `<span class="tl">${q[lang]}</span>` : '') +
    `<cite>${t.cite}</cite></div></blockquote>`).join('');
  $$('.tl[data-t]').forEach(el => { el.hidden = !el.textContent; });

  const { day, mins } = berlin();
  const open = mins >= 600 && mins < 1260;
  $('#days').innerHTML = t.days.map((d, i) =>
    `<li class="${i === day ? 'today' : ''}"><span>${d}${i === day ? `<em>${t.today}</em>` : ''}</span><span>${t.hrs}</span></li>`).join('');
  $('#statusT').textContent = open ? t.open : (mins < 600 ? t.before : t.after);
  $('#status').classList.toggle('closed', !open);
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

/* phone dock appears once the hero is left and steps aside at the visit block, which has the same buttons */
{
  const dock = $('#dock'), hero = $('.hero'), visit = $('#besuch');
  const upd = () => dock.classList.toggle('on', scrollY > hero.offsetHeight * 0.8 && visit.getBoundingClientRect().top > innerHeight * 0.6);
  addEventListener('scroll', upd, { passive: true }); upd();
}
addEventListener('hashchange', () => setLang(location.hash.slice(1)));

const split = el => { el.innerHTML = [...el.textContent].map(c => `<span class="ch">${c}</span>`).join(''); return $$('.ch', el); };

render();

/* ---------- motion ---------- */
let ctx, lenis;
function scenes() {
  if (ctx) ctx.revert();
  ctx = gsap.context(() => {
    const wide = () => innerWidth >= 800;

    /* hero leaves with depth */
    gsap.to('#himg', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hcopy', { yPercent: -14, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom 25%', scrub: true } });
    gsap.to('#badge', { rotate: 120, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    /* statement lights up word by word */
    gsap.to(words, { opacity: 1, stagger: 0.1, ease: 'none',
      scrollTrigger: { trigger: '#saytext', start: 'top 82%', end: 'bottom 48%', scrub: 0.6 } });

    /* headings rise out of their mask */
    $$('.mh > span').forEach(s => gsap.from(s, { yPercent: 115, duration: 1.2, ease: 'expo.out',
      scrollTrigger: { trigger: s.parentNode, start: 'top 90%' } }));

    /* the name parts: Cig goes spicy, lok goes sweet */
    const cig = $('#wcig'), lok = $('#wlok');
    const mid = el => el.offsetLeft + el.offsetWidth / 2;
    gsap.timeline({ defaults: { ease: 'power2.inOut', duration: 1 },
      scrollTrigger: { trigger: '#split', start: 'top top', end: '+=100%', pin: true, scrub: 0.8, anticipatePin: 1, invalidateOnRefresh: true } })
      .fromTo('#hcig', { clipPath: () => wide() ? 'inset(0% 80% 0% 0%)' : 'inset(0% 0% 76% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)' }, 0)
      .fromTo('#hlok', { clipPath: () => wide() ? 'inset(0% 0% 0% 80%)' : 'inset(76% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)' }, 0)
      .fromTo('.half img', { scale: 1.25 }, { scale: 1 }, 0)
      .to(cig, { x: () => (wide() ? innerWidth * .25 : innerWidth * .5) - mid(cig), y: () => wide() ? 0 : -$('#sstage').offsetHeight * .27, scale: .62, color: '#f4e4cc' }, 0)
      .to(lok, { x: () => (wide() ? innerWidth * .75 : innerWidth * .5) - mid(lok), y: () => wide() ? 0 : $('#sstage').offsetHeight * .2, scale: .62, color: '#f6c945' }, 0)
      .fromTo('.half figcaption', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .3, stagger: .08 }, .72)
      .fromTo('.split .tag', { opacity: 0 }, { opacity: 1, duration: .2 }, .8);

    /* steps travel sideways while pinned */
    const track = $('#strack');
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);
    const end = () => '+=' + (dist() + innerHeight * 0.25);
    gsap.to(track, { x: () => -dist(), ease: 'none',
      scrollTrigger: { trigger: '#steps', start: 'top top', end, pin: '#spinbox', scrub: 0.8, invalidateOnRefresh: true,
        onUpdate: s => gsap.set('#sbar', { scaleX: s.progress }) } });
    gsap.fromTo('.strack .n', { yPercent: 28 }, { yPercent: -8, ease: 'none', scrollTrigger: { trigger: '#steps', start: 'top top', end, scrub: true } });

    /* lokma: arch wipes open, photo drifts inside */
    gsap.from('.lclip', { clipPath: 'inset(100% 0% 0% 0% round 999px 999px 28px 28px)', duration: 1.5, ease: 'expo.out', scrollTrigger: { trigger: '#lfig', start: 'top 85%' } });
    gsap.to('.lclip img', { yPercent: -9, ease: 'none', scrollTrigger: { trigger: '#lfig', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.from('.lead', { y: 30, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.lead', start: 'top 90%' } });

    /* menu rows draw in */
    $$('.mlist li').forEach(li => { gsap.from(li, { y: 44, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: li, start: 'top 90%' } });
      gsap.from($('img', li), { scale: 0.4, rotate: -14, duration: 1.2, ease: 'back.out(1.5)', scrollTrigger: { trigger: li, start: 'top 90%' } }); });
    gsap.from('.facts > div', { y: 30, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.1, scrollTrigger: { trigger: '#facts', start: 'top 90%' } });

    /* rating counts up, quotes rise */
    const sc = { v: 0 }, dec = T[lang].num.includes(',') ? ',' : '.';
    gsap.to(sc, { v: 4.7, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: '.vscore', start: 'top 85%' },
      onUpdate: () => $('#score').textContent = sc.v.toFixed(1).replace('.', dec) });
    gsap.fromTo('#vline', { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.vlist', start: 'top 75%', end: 'bottom 60%', scrub: 0.6 } });
    $$('.vlist blockquote').forEach(q => gsap.from(q, { y: 50, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: q, start: 'top 86%' } }));

    /* story columns and the love quote */
    gsap.from('.city', { y: 60, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.15, scrollTrigger: { trigger: '.sgrid', start: 'top 85%' } });
    gsap.fromTo('.love img', { yPercent: -10 }, { yPercent: 10, ease: 'none', scrollTrigger: { trigger: '.love', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.from('#loveq', { y: 60, opacity: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '#loveq', start: 'top 85%' } });

    /* visit */
    gsap.from('.days li', { x: -24, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: 0.05, scrollTrigger: { trigger: '.days', start: 'top 88%' } });
    gsap.from('.addr', { y: 40, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.addr', start: 'top 90%' } });

    /* footer wordmark, letter by letter */
    gsap.from('#fbig .ch', { yPercent: 105, duration: 1.3, ease: 'expo.out', stagger: 0.05, scrollTrigger: { trigger: '.foot', start: 'top 82%' } });
  });
}

if (motion) {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const ch = split($('#htitle'));
  split($('#fbig'));
  $('#fbig').style.overflow = 'clip';

  /* smooth wheel scrolling; touch stays native */
  lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
  setTimeout(() => lenis.start(), 5000);

  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: s => $('#nav').classList.toggle('solid', s.scroll() > 60) });

  /* intro: full loader on the first visit of a session, short one after */
  let seen = false; try { seen = sessionStorage.getItem('ciglok-seen') === '1'; sessionStorage.setItem('ciglok-seen', '1'); } catch (e) {}
  gsap.set(ch, { yPercent: 110, rotate: 5 });
  gsap.set('[data-in]', { y: 26, opacity: 0 });
  gsap.set('#himg', { scale: 1.18 });
  gsap.set('#badge', { scale: 0, rotate: -90 });
  const num = { v: 0 };
  gsap.timeline({ defaults: { ease: 'expo.out' }, onStart() { if (seen) this.timeScale(2.2); }, onComplete: () => gsap.set(ch, { clearProps: 'transform' }) })
    .to('.lmark', { clipPath: 'inset(0 0% 0 0)', duration: 1, ease: 'power3.inOut' }, 0)
    .to(num, { v: 100, duration: 1, ease: 'power2.inOut', onUpdate: () => $('#lnum').textContent = Math.round(num.v) }, 0)
    .to('#loader', { yPercent: -100, duration: 1, ease: 'expo.inOut' }, 1.15)
    .add(() => lenis.start(), 1.6)
    .to('#himg', { scale: innerWidth >= 900 ? 1 : 1.04, duration: 2.6 }, 1.15)
    .to(ch, { yPercent: 0, rotate: 0, duration: 1.3, stagger: 0.05 }, 1.45)
    .to('[data-in]', { y: 0, opacity: 1, duration: 1.1, stagger: 0.1 }, 1.7)
    .to('#badge', { scale: 1, rotate: 0, duration: 1.4, ease: 'back.out(1.6)' }, 2)
    .set('#loader', { display: 'none' });

  scenes();

  /* in-page links glide */
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const t = $(a.getAttribute('href')); if (!t) return; e.preventDefault(); lenis.scrollTo(t, { offset: -70, duration: 1.4 });
  }));
  addEventListener('load', () => ScrollTrigger.refresh());
}
}
