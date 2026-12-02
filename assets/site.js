/* Motion for the consulting page: headline reveals, count-ups, the offer
   track, the process route that follows your scroll, magnetic buttons. */
(function () {
  'use strict';
  var d = document, reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function all(q, r) { return Array.prototype.slice.call((r || d).querySelectorAll(q)); }

  function split(el, base, step) {
    if (!el) return; var i = 0;
    function walk(node, into) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          n.textContent.split(/(\s+)/).forEach(function (t) {
            if (!t) return;
            if (/^\s+$/.test(t)) { into.appendChild(d.createTextNode(' ')); return; }
            var w = d.createElement('span'); w.className = 'w'; var s = d.createElement('span'); s.textContent = t;
            s.style.setProperty('--d', (base + i * step) + 'ms'); i++; w.appendChild(s); into.appendChild(w);
          });
        } else if (n.nodeType === 1) { var c = n.cloneNode(false); into.appendChild(c); walk(n, c); }
      });
    }
    var f = d.createDocumentFragment(); walk(el, f); el.textContent = ''; el.appendChild(f); el.classList.add('split');
  }
  function mark(q, step, base, cls) { all(q).forEach(function (el, i) { el.classList.add(cls || 'rv'); el.style.setProperty('--d', ((base || 0) + i * (step || 0)) + 'ms'); }); }

  split(d.querySelector('.hero h1'), 100, 60);
  all('.case-head h2, .work-head h2, .code-head h2, .process h2, .terms h2').forEach(function (h) { split(h, 0, 50); });
  split(d.querySelector('.guarantee .big'), 0, 40);
  split(d.querySelector('.contact h2'), 0, 60);
  mark('.hero .k', 0, 0); mark('.proof > div', 120, 700); mark('.hero .lead, .hero .ctas, .hero .avail', 90, 950);
  mark('.gate', 0, 500);
  mark('.film figure', 0); mark('.results dl > div', 100); mark('.results .k', 0, 300);
  mark('.case-head .k, .case-head .lead', 100); mark('.plate', 0, 100); mark('.facts li', 120, 100); mark('.quote > *', 120); mark('.case .more', 0);
  mark('.work-head .lead', 0, 200); mark('.offer', 0); mark('.also .row', 90); mark('.nofit', 0);
  mark('.guarantee .k', 0); mark('.guarantee .small', 0, 500); mark('.stamp', 0, 300);
  mark('.process .lead', 0, 200);
  mark('.about img', 0, 0, 'clip'); mark('.about dl > div', 70, 300); mark('.about .k, .about .intro, .about .wrap > div > p:not(.k):not(.intro), .about blockquote', 110);
  mark('.code-head .lead', 0, 200); mark('.repo', 70); mark('.withdrew', 0);
  mark('.terms dl > div', 60);
  mark('.contact .ctas, .contact .avail', 120, 500);
  // case study pages
  split(d.querySelector('.cs-hero h1'), 100, 50);
  mark('.cs-hero .k', 0); mark('.cs-hero .lead', 0, 600); mark('.cs-meta > div', 90, 800);
  mark('.cs-h', 0); mark('.cs-body > p, .cs-body > ul', 100, 100); mark('.cs-steps li', 120); mark('.cs-chart', 0, 150);
  mark('.cs-quote blockquote', 0); mark('.cs-two > div', 120); mark('.callout', 0); mark('.cs-next a', 0); mark('.cs-fig-wide .plate', 0, 200);

  // nav border once scrolled
  var nav = d.querySelector('.nav');

  // count-ups
  function count(el) {
    var n = el.firstChild; if (!n || n.nodeType !== 3) return;
    var raw = n.textContent, clean = raw.replace(/,/g, ''), to = parseFloat(clean); if (!to) return;
    var dec = (clean.trim().split('.')[1] || '').length, comma = /,/.test(raw), tail = /\s$/.test(raw) ? ' ' : '', t0 = null;
    function fmt(v) { var s = v.toFixed(dec); return comma ? Number(s).toLocaleString('en-GB') : s; }
    function tick(t) { if (t0 === null) t0 = t; var p = Math.min(1, (t - t0) / 1400), e = 1 - Math.pow(1 - p, 3); n.textContent = fmt(to * e) + tail; if (p < 1) requestAnimationFrame(tick); }
    n.textContent = fmt(0) + tail; requestAnimationFrame(tick);
  }

  // offer glow
  var offer = d.querySelector('.offer');
  if (offer) offer.addEventListener('pointermove', function (e) { var r = offer.getBoundingClientRect(); offer.style.setProperty('--mx', (e.clientX - r.left) + 'px'); offer.style.setProperty('--my', (e.clientY - r.top) + 'px'); });

  // magnetic buttons
  if (!reduce && window.matchMedia && matchMedia('(pointer: fine)').matches) all('.btn').forEach(function (b) {
    b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); b.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * 0.18) + 'px,' + ((e.clientY - r.top - r.height / 2) * 0.28) + 'px)'; });
    b.addEventListener('pointerleave', function () { b.style.transform = ''; });
  });

  var bar = d.createElement('div'); bar.className = 'bar'; bar.setAttribute('aria-hidden', 'true'); d.body.appendChild(bar);
  var route = d.querySelector('.route'), steps = route ? all('li', route) : [];
  var ticking = false;
  function onScroll() {
    var h = d.documentElement.scrollHeight - innerHeight;
    bar.style.transform = 'scaleX(' + (h > 0 ? scrollY / h : 0) + ')';
    if (nav) nav.classList.toggle('stuck', scrollY > 8);
    if (route) {
      var r = route.getBoundingClientRect(), mid = innerHeight * 0.55;
      var p = Math.max(0, Math.min(1, (mid - r.top - 20) / Math.max(1, r.height - 40)));
      route.style.setProperty('--p', p.toFixed(4));
      steps.forEach(function (li) { var lr = li.getBoundingClientRect(); li.classList.toggle('on', lr.top + 20 <= mid + 1); });
    }
    ticking = false;
  }
  addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll); onScroll();

  // the rule under the headline draws itself in
  var proof = d.querySelector('.proof'); if (proof) setTimeout(function () { proof.classList.add('go'); }, 60);

  // the film: a cover in the page's own style, the real player underneath
  var box = d.querySelector('.film-box');
  if (box) {
    var v = box.querySelector('video'), cover = box.querySelector('.film-cover');
    cover.addEventListener('click', function () { box.classList.add('playing'); var p = v.play(); if (p && p.catch) p.catch(function () {}); v.focus(); });
    v.addEventListener('play', function () { box.classList.add('playing'); });
  }

  // clocks in the footer
  var clocks = all('[data-tz]');
  function clock() {
    clocks.forEach(function (c) {
      try { var t = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: c.getAttribute('data-tz') });
        if (!c.__l) c.__l = c.textContent; c.innerHTML = c.__l + '<b>' + t + '</b>'; } catch (e) {}
    });
  }
  if (clocks.length) { clock(); setInterval(clock, 30000); }

  // a quiet cursor ring that grows over things you can press
  if (!reduce && window.matchMedia && matchMedia('(pointer: fine)').matches) {
    var cur = d.createElement('div'); cur.className = 'cur'; cur.setAttribute('aria-hidden', 'true'); d.body.appendChild(cur);
    var cx = 0, cy = 0, tx = 0, ty = 0, raf = 0;
    function move() { cx += (tx - cx) * 0.22; cy += (ty - cy) * 0.22; cur.style.transform = 'translate(' + cx + 'px,' + cy + 'px)'; raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.3 ? requestAnimationFrame(move) : 0; }
    addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      tx = e.clientX; ty = e.clientY; cur.classList.add('on'); if (!raf) raf = requestAnimationFrame(move);
      var t = e.target;
      cur.classList.toggle('hide', !!(t.closest && t.closest('#gate canvas, video')));
      cur.classList.toggle('big', !!(t.closest && t.closest('a, button')));
      cur.classList.toggle('dark', !!(t.closest && t.closest('.offer, .guarantee, .contact, .film-box')));
    }, { passive: true });
    d.addEventListener('pointerleave', function () { cur.classList.remove('on'); });
  }

  var targets = all('.rv,.clip,.split,.track,[data-count]');
  if (reduce || !('IntersectionObserver' in window)) {
    targets.forEach(function (el) { el.classList.add('in'); if (el.classList.contains('track')) el.style.setProperty('--t', 1); });
    return;
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return; io.unobserve(e.target); var el = e.target.__clip || e.target; el.classList.add('in');
      if (el.classList.contains('track')) el.style.setProperty('--t', 1);
      if (el.hasAttribute('data-count')) setTimeout(function () { count(el); }, 250);
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
  // clipped elements are invisible to the observer, so watch their parent
  targets.forEach(function (el) { if (el.classList.contains('clip')) { el.parentNode.__clip = el; io.observe(el.parentNode); } else io.observe(el); });
})();
