/* Privacy-preserving analytics for the consulting site.
 *
 * No cookies, no local storage, no personal data, no cross-site tracking, and
 * nothing that would require a consent banner. It counts, in aggregate, which
 * sections of the page are reached, how long visits last, and which documents
 * and links are opened. It cannot identify a visitor.
 *
 * Nothing is loaded and no request is ever made while SITE_CODE is empty.
 * It also stays silent for anyone sending Do Not Track or Global Privacy
 * Control, and on localhost, so development traffic never pollutes the data.
 */
(function () {
  'use strict';

  /* Your GoatCounter site code: https://YOURCODE.goatcounter.com -> 'YOURCODE'.
   * Leave empty to disable analytics entirely. */
  var SITE_CODE = 'munawarkazmi';

  /* Everything from this site is filed under this prefix, so it never mixes
   * with the portfolio, which reports to the same dashboard. */
  var PREFIX = 'consulting';

  if (!SITE_CODE) return;

  /* ---- opt-outs, honoured before anything is requested -------------- */
  var dnt = navigator.doNotTrack || window.doNotTrack || navigator.msDoNotTrack;
  if (dnt === '1' || dnt === 'yes' || navigator.globalPrivacyControl === true) return;

  var host = location.hostname;
  if (location.protocol === 'file:' || host === 'localhost' ||
      host === '127.0.0.1' || host === '') return;

  /* ---- loader -------------------------------------------------------
   * count.js sends the pageview itself on load. Events raised before it
   * arrives are queued rather than dropped; if it never arrives, the queue
   * is discarded and the page carries on exactly as if this file were absent.
   */
  var queue = [];
  var sent = {};
  var failed = false;

  window.goatcounter = window.goatcounter || {};
  window.goatcounter.path = function () {
    var p = location.pathname;
    return PREFIX + (p === '/' || p === '/index.html' ? '/home' : p);
  };

  /* A link such as consulting.munawarkazmi.com/?ref=newsletter is reported
   * with "newsletter" as where the visit came from. */
  window.goatcounter.referrer = function () {
    var ref = null;
    try { ref = new URLSearchParams(location.search).get('ref'); } catch (e) {}
    return ref || document.referrer;
  };

  function send(path, title) {
    window.goatcounter.count({
      path: function () { return PREFIX + '/' + path; },
      title: title,
      event: true
    });
  }

  function track(path, title) {
    if (failed || sent[path]) return;
    sent[path] = true;
    if (typeof window.goatcounter.count === 'function') send(path, title);
    else queue.push([path, title]);
  }
  window.kzTrack = track;

  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.setAttribute('data-goatcounter', 'https://' + SITE_CODE + '.goatcounter.com/count');
  s.onload = function () {
    for (var i = 0; i < queue.length; i++) send(queue[i][0], queue[i][1]);
    queue.length = 0;
  };
  s.onerror = function () { failed = true; queue.length = 0; };
  document.head.appendChild(s);

  /* ---- how far down people get --------------------------------------
   * One event per section, numbered in page order so the dashboard reads
   * as a funnel. Each fires once, the moment the section is in view.
   */
  var SECTIONS = [
    ['results', '01 Results'],
    ['client', '02 Client work'],
    ['case', '03 Case study'],
    ['work', '04 Offers and prices'],
    ['guarantee', '05 Guarantee'],
    ['process', '06 Process'],
    ['about', '07 About'],
    ['code', '08 Code'],
    ['terms', '09 Terms'],
    ['contact', '10 Contact']
  ];

  if (window.IntersectionObserver) {
    SECTIONS.forEach(function (m) {
      var el = document.getElementById(m[0]);
      if (!el) return;
      var io = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) {
          io.disconnect();
          track('reached/' + m[1].slice(0, 2) + '-' + m[0], 'Reached: ' + m[1]);
        }
      }, { threshold: 0, rootMargin: '0px 0px -20% 0px' });
      io.observe(el);
    });
  }

  /* ---- how long people stay -----------------------------------------
   * Counted only while the tab is visible, so a page left open in the
   * background does not look like a long read.
   */
  var TIMES = [[30, '30 seconds'], [120, '2 minutes'], [300, '5 minutes']];
  var visible = 0;
  var timer = setInterval(function () {
    if (document.visibilityState !== 'visible') return;
    visible += 5;
    for (var i = 0; i < TIMES.length; i++) {
      if (visible >= TIMES[i][0]) track('stayed/' + TIMES[i][0] + 's', 'Stayed: ' + TIMES[i][1]);
    }
    if (visible >= TIMES[TIMES.length - 1][0]) clearInterval(timer);
  }, 5000);

  /* ---- what people open ---------------------------------------------- */
  function on(selector, type, path, title) {
    var nodes = document.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].addEventListener(type, function () { track(path, title); });
    }
  }

  on('#gate button[data-act=replay]', 'click', 'opened/gate-replay', 'Replayed a model route in the gate');
  on('a[href="muxtronics.html"]', 'click', 'opened/case-muxtronics-page', 'Opened: Muxtronics case study page');
  on('a[href="recorded-robot-data.html"]', 'click', 'opened/case-recorded-data-page', 'Opened: recorded data case study page');
  on('video', 'play', 'opened/film-played', 'Played the film');
  on('video', 'ended', 'opened/film-finished', 'Watched the film to the end');
  on('a[href*="calendar.app.google"]', 'click', 'opened/booking-link', 'Clicked: book a call');
  on('a[href^="mailto:"]', 'click', 'opened/email-link', 'Clicked: email');
  on('a[href$="consulting-overview.pdf"]', 'click', 'opened/pdf-overview', 'Opened: overview PDF');
  on('a[href$="sample-safety-summary.pdf"]', 'click', 'opened/pdf-safety-summary', 'Opened: sample safety summary');
  on('a[href$="sample-statement-of-work.pdf"]', 'click', 'opened/pdf-statement-of-work', 'Opened: sample statement of work');
  on('a[href$="case-study-muxtronics.pdf"]', 'click', 'opened/pdf-case-muxtronics', 'Opened: Muxtronics case study');
  on('a[href$="case-study-recorded-robot-data.pdf"]', 'click', 'opened/pdf-case-recorded-data', 'Opened: recorded data case study');
  on('a[href*="github.com/munawarkazmi"]', 'click', 'opened/github', 'Clicked: a GitHub repository');
  on('a[href*="linkedin.com"]', 'click', 'opened/linkedin', 'Clicked: LinkedIn');
  on('a[href="https://munawarkazmi.com/"], a[href*="munawarkazmi.com/work"]', 'click', 'opened/portfolio', 'Clicked: research portfolio');
})();
