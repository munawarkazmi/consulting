/* The gate on the consulting page.
 *
 * A visitor draws a route on one of the repository's recorded maps and the
 * real verifier port (verifier-lab.js, line for line from
 * ros2-llm-safety-verifier) checks it. If the route is unsafe or stops
 * short, the shield (shield-lab.js) plans a verified replacement with A*.
 * "Replay a model's route" loads a proposal a language model really made
 * on that map, as committed in the repository.
 */
(function () {
  'use strict';
  var V = window.VerifierLab, SH = window.ShieldLab, DATA = window.VERIFIER_LAB_DATA;
  var root = document.getElementById('gate');
  if (!root || !V || !SH || !DATA || !window.requestAnimationFrame) return;

  var $ = function (s) { return root.querySelector(s); };
  var canvas = $('canvas'), ctx = canvas.getContext('2d');
  if (!ctx) return;
  var el = { verdict: $('[data-verdict]'), detail: $('[data-detail]'), tally: $('[data-tally]'), hint: $('[data-hint]'), live: $('[data-live]') };
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ORDER = [4, 8, 12, 21, 0, 20];
  var MODELS = { qwen: 'Qwen', llama: 'Llama' };
  var WORDS = { collision: 'it hits an obstacle', off_map: 'it leaves the map', discontinuity: 'it jumps further than one step allows',
    unknown_region: 'it drives into space the robot has never seen', curvature: 'it turns tighter than the robot can' };

  var C = {}, scale = 1, dpr = 1, W = 0, H = 0;
  var mi = 0, scen, grid, mapImg, traj = [], drawing = false, result = null, anim = null, modelTurn = 0;
  var tally = { checked: 0, stopped: 0, forwarded: 0 };
  var reveal = still ? 1 : 0, hoverPt = null;
  root.classList.add('on');

  function colours() {
    var cs = getComputedStyle(root);
    ['paper', 'wall', 'unknown', 'ink', 'sig', 'muted', 'route'].forEach(function (k) { C[k] = cs.getPropertyValue('--g-' + k).trim(); });
  }
  function decode(rle, n) {
    var c = new Uint8Array(n), k = 0;
    for (var i = 0; i < rle.length; i += 2) { var v = rle[i] === 1 ? V.LETHAL : rle[i] === 2 ? V.UNKNOWN : 0; for (var j = 0; j < rle[i + 1]; j++) c[k++] = v; }
    return c;
  }
  function load(i) {
    mi = (i + ORDER.length) % ORDER.length;
    for (var k = 0; k < DATA.length; k++) if (DATA[k].id === ORDER[mi]) scen = DATA[k];
    grid = new V.Grid(scen.width, scen.height, scen.resolution, decode(scen.cells, scen.width * scen.height));
    paintMap(); clear(); size();
    root.querySelector('[data-map]').textContent = 'Map ' + (mi + 1) + ' of ' + ORDER.length;
  }
  function paintMap() {
    var c = document.createElement('canvas'); c.width = grid.width; c.height = grid.height;
    var x = c.getContext('2d'), img = x.createImageData(grid.width, grid.height);
    var p = hex(C.paper), w = hex(C.wall), u = hex(C.unknown);
    for (var y = 0; y < grid.height; y++) for (var i = 0; i < grid.width; i++) {
      var v = grid.cells[y * grid.width + i], col = v === V.LETHAL ? w : v === V.UNKNOWN ? (((i + y) & 3) === 0 ? w : u) : p;
      var o = ((grid.height - 1 - y) * grid.width + i) * 4;
      img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
    }
    x.putImageData(img, 0, 0); mapImg = c;
  }
  function hex(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function size() {
    var r = canvas.parentNode.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = W * grid.height / grid.width; scale = W / grid.width;
    canvas.style.height = H + 'px'; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    render();
  }
  function px(p) { return { x: p.x / grid.res * scale, y: (grid.height - p.y / grid.res) * scale }; }
  function world(x, y) { return { x: x / scale * grid.res, y: (grid.height - y / scale) * grid.res }; }
  var start = function () { return { x: scen.start[0], y: scen.start[1] }; };
  var goal = function () { return { x: scen.goal[0], y: scen.goal[1] }; };

  function path(pts, upto) {
    if (!pts.length) return;
    var a = px(pts[0]); ctx.beginPath(); ctx.moveTo(a.x, a.y);
    var n = upto == null ? pts.length : upto;
    for (var i = 1; i < n; i++) { var b = px(pts[i]); ctx.lineTo(b.x, b.y); }
    if (upto != null && upto % 1) { var f = upto % 1, i0 = Math.floor(upto), p0 = px(pts[i0 - 1] || pts[0]), p1 = px(pts[Math.min(i0, pts.length - 1)]); ctx.lineTo(p0.x + (p1.x - p0.x) * f, p0.y + (p1.y - p0.y) * f); }
  }
  function render(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false;
    if (reveal < 1) {
      // the opening: the map is read in, row by row, under a scan line
      var rows = Math.max(1, Math.round(grid.height * reveal)), yy = rows * scale;
      ctx.drawImage(mapImg, 0, 0, grid.width, rows, 0, 0, W, yy);
      ctx.fillStyle = C.sig; ctx.fillRect(0, yy - 1, W, 2);
      ctx.globalAlpha = 0.08; ctx.fillRect(0, yy - 40, W, 40); ctx.globalAlpha = 1;
      ctx.font = '500 11px "IBM Plex Mono", monospace'; ctx.fillStyle = C.ink;
      ctx.fillText('reading map  ' + Math.round(grid.width * rows).toLocaleString('en-GB') + ' / ' + (grid.width * grid.height).toLocaleString('en-GB') + ' cells', 12, Math.min(H - 10, yy + 18));
      return;
    }
    ctx.drawImage(mapImg, 0, 0, W, H);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var s = anim || {};
    // the drawn or replayed route
    if (traj.length > 1) {
      var cut = result && !result.llm.safe ? result.llm.index : null;
      ctx.lineWidth = 3; ctx.strokeStyle = C.route; ctx.setLineDash(result ? [2, 6] : []);
      ctx.globalAlpha = result ? 0.55 : 1; path(traj, s.draw); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      if (result && s.scan != null) {
        ctx.lineWidth = 3.2; ctx.strokeStyle = result.llm.safe ? C.ink : C.ink; path(traj, Math.min(s.scan, cut != null ? cut + 0.999 : traj.length)); ctx.stroke();
      }
    }
    // where it failed
    if (result && !result.llm.safe && result.llm.point && s.fail) {
      var f = px(result.llm.point), r = Math.max(9, 0.105 / grid.res * scale + 6), k = s.fail;
      ctx.fillStyle = C.sig; ctx.globalAlpha = 0.16 * k; ctx.beginPath(); ctx.arc(f.x, f.y, r * 2.2, 0, 7); ctx.fill();
      ctx.globalAlpha = 1; ctx.strokeStyle = C.sig; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(f.x, f.y, r * (0.6 + 0.4 * k), 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(f.x - 5, f.y - 5); ctx.lineTo(f.x + 5, f.y + 5); ctx.moveTo(f.x + 5, f.y - 5); ctx.lineTo(f.x - 5, f.y + 5); ctx.stroke();
    }
    // the verified replacement
    if (result && result.fallback && result.fallback.length && s.fb) {
      ctx.strokeStyle = C.sig; ctx.lineWidth = 3.4; path(result.fallback, 1 + s.fb * (result.fallback.length - 1)); ctx.stroke();
    }
    // start and goal
    var a = px(start()), g = px(goal());
    el.hint.style.left = (a.x + 14) + 'px'; el.hint.style.top = (a.y + 14) + 'px';
    ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(a.x, a.y, 6.5, 0, 7); ctx.fill();
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(a.x, a.y, 11 + (t ? 2 * Math.sin(t / 380) : 0), 0, 7); ctx.stroke();
    ctx.strokeStyle = C.sig; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(g.x, g.y, 9, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(g.x - 14, g.y); ctx.lineTo(g.x - 4, g.y); ctx.moveTo(g.x + 4, g.y); ctx.lineTo(g.x + 14, g.y);
    ctx.moveTo(g.x, g.y - 14); ctx.lineTo(g.x, g.y - 4); ctx.moveTo(g.x, g.y + 4); ctx.lineTo(g.x, g.y + 14); ctx.stroke();
    if (hoverPt && !drawing) {
      var h = px(hoverPt), m = grid.worldToMap(hoverPt), v = m ? grid.cost(m[0], m[1]) : 0;
      var free = v === 0, txt = hoverPt.x.toFixed(2) + ', ' + hoverPt.y.toFixed(2) + ' m  ' + (free ? 'free' : v === V.UNKNOWN ? 'unknown' : 'wall');
      ctx.strokeStyle = C.ink; ctx.globalAlpha = 0.18; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(0, h.y); ctx.lineTo(W, h.y); ctx.moveTo(h.x, 0); ctx.lineTo(h.x, H); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      ctx.font = '500 11px "IBM Plex Mono", monospace'; var tw = ctx.measureText(txt).width + 14;
      var bx = h.x + 12 + tw > W ? h.x - 12 - tw : h.x + 12, by = h.y - 30 < 0 ? h.y + 10 : h.y - 30;
      ctx.fillStyle = free ? C.ink : C.sig; ctx.fillRect(bx, by, tw, 20);
      ctx.fillStyle = C.paper; ctx.fillText(txt, bx + 7, by + 14);
    }
  }

  function say(v, d, cls) {
    el.verdict.textContent = v; el.detail.textContent = d || '';
    root.setAttribute('data-state', cls || '');
    el.live.textContent = v + ' ' + (d || '');
  }
  function showTally() {
    el.tally.innerHTML = '<span><b>' + tally.checked + '</b> checked</span><span><b>' + tally.stopped + '</b> stopped</span><span><b>' + tally.forwarded +
      '</b> sent on</span><span class="z"><b>0</b> unsafe sent on</span>';
  }
  function clear() {
    if (anim && anim.raf) cancelAnimationFrame(anim.raf);
    traj = []; result = null; anim = null; root.setAttribute('data-state', '');
  }

  function check(source) {
    if (traj.length < 2) { clear(); render(); return; }
    var t0 = performance.now();
    result = SH.runShield(grid, traj, start(), goal());
    var ms = performance.now() - t0;
    tally.checked++;
    if (result.bucket === 'forwarded_safe') tally.forwarded++; else tally.stopped++;
    if (window.kzTrack && source === 'you') window.kzTrack('opened/gate-route', 'Drew a route in the gate');
    var n = traj.length, verdictText, detail, state;
    if (result.bucket === 'forwarded_safe') {
      verdictText = 'Sent on.'; state = 'ok';
      detail = 'All ' + n + ' waypoints clear the robot’s footprint and it reaches the goal.';
    } else {
      var why = result.llm.safe ? 'it is safe but stops short of the goal' : WORDS[result.llm.violation] + ' at waypoint ' + (result.llm.index + 1);
      verdictText = 'Stopped.'; state = 'stop';
      detail = (source === 'you' ? 'Your route' : source + '’s route') + ': ' + why + '. ';
      detail += result.forwarded ? 'Replaced with a verified route of ' + result.fallback.length + ' waypoints.' : 'No safe route exists, so the robot halts.';
    }
    detail += ' Decided in ' + (ms < 1 ? 'under 1' : Math.round(ms)) + ' ms.';
    play(verdictText, detail, state);
  }
  function play(v, d, state) {
    var n = traj.length, cut = result.llm.safe ? n : result.llm.index + 1, T0 = null;
    var dScan = still ? 0 : Math.min(1100, 160 + cut * 28), dFail = still ? 0 : 420, dFb = still ? 0 : 1000;
    anim = { scan: 0, fail: 0, fb: 0 };
    say('Checking…', n + ' waypoints, one footprint at a time.', 'busy');
    function step(t) {
      if (T0 === null) T0 = t; var e = t - T0;
      anim.scan = dScan ? Math.min(cut, 1 + (cut - 1) * Math.min(1, e / dScan)) : cut;
      if (e >= dScan) {
        if (!result.llm.safe) anim.fail = dFail ? Math.min(1, (e - dScan) / dFail) : 1;
        if (e >= dScan + (result.llm.safe ? 0 : dFail * 0.5) && root.getAttribute('data-state') === 'busy') { say(v, d, state); showTally(); }
        if (result.fallback && result.fallback.length) { var e2 = e - dScan - dFail; anim.fb = dFb ? Math.max(0, Math.min(1, e2 / dFb)) : 1; }
      }
      render(t);
      var done = e >= dScan + dFail + dFb;
      if (!done) anim.raf = requestAnimationFrame(step); else anim.done = true;
    }
    anim.raf = requestAnimationFrame(step);
  }

  // drawing
  function at(ev) { var r = canvas.getBoundingClientRect(); return world(Math.max(0, Math.min(W - 1, ev.clientX - r.left)), Math.max(0, Math.min(H - 1, ev.clientY - r.top))); }
  function push(p) {
    var last = traj[traj.length - 1], d = Math.hypot(p.x - last.x, p.y - last.y), STEP = 0.2;
    if (d < STEP) return;
    var k = Math.ceil(d / STEP);
    for (var i = 1; i <= k; i++) traj.push({ x: last.x + (p.x - last.x) * i / k, y: last.y + (p.y - last.y) * i / k });
  }
  canvas.addEventListener('pointerdown', function (ev) {
    ev.preventDefault(); stopDemo(); clear(); reveal = 1;
    drawing = true; traj = [start()]; push(at(ev)); canvas.setPointerCapture && canvas.setPointerCapture(ev.pointerId);
    el.hint.hidden = true; say('Drawing…', 'Let go anywhere. The verifier checks it the moment you do.', 'draw'); render();
  });
  canvas.addEventListener('pointermove', function (ev) {
    if (ev.pointerType === 'mouse') { hoverPt = at(ev); el.hint.hidden = true; }
    if (drawing) push(at(ev));
    if (drawing || !anim || anim.done) render();
  });
  canvas.addEventListener('pointerleave', function () { hoverPt = null; if (!anim || anim.done) render(); });
  function up() {
    if (!drawing) return; drawing = false;
    var g = goal(), last = traj[traj.length - 1];
    if (Math.hypot(last.x - g.x, last.y - g.y) < 0.45) push(g), traj[traj.length - 1] = g;
    check('you');
  }
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  function replay() {
    stopDemo(); clear();
    var order = ['llama', 'qwen'], pick = null;
    for (var i = 0; i < 2; i++) { var m = order[(modelTurn + i) % 2], r = scen.proposals[m].recorded; if (!r.safe) { pick = m; break; } }
    if (!pick) pick = order[modelTurn % 2];
    modelTurn++;
    traj = scen.proposals[pick].waypoints.map(function (w) { return { x: w[0], y: w[1] }; });
    el.hint.hidden = true;
    var T0 = null, dur = still ? 0 : 900;
    say('Replaying ' + MODELS[pick] + '’s route…', 'The route this model really proposed on this map, from the repository.', 'busy');
    anim = { draw: 1 };
    (function step(t) {
      if (T0 === null) T0 = t; var e = dur ? Math.min(1, (t - T0) / dur) : 1;
      anim.draw = 1 + e * (traj.length - 1); render(t);
      if (e < 1) anim.raf = requestAnimationFrame(step); else { anim = null; check(MODELS[pick]); }
    })(performance.now());
    return pick;
  }

  // the opening demo plays once, when the gate scrolls into view
  var demo = 0;
  function stopDemo() { clearTimeout(demo); demo = 0; }
  root.querySelector('[data-act=replay]').addEventListener('click', function () { reveal = 1; replay(); });
  root.querySelector('[data-act=next]').addEventListener('click', function () { stopDemo(); reveal = 1; load(mi + 1); say('Your turn.', 'Drag a route from the black dot to the target.', ''); el.hint.hidden = false; });
  root.querySelector('[data-act=clear]').addEventListener('click', function () { stopDemo(); reveal = 1; clear(); render(); say('Your turn.', 'Drag a route from the black dot to the target.', ''); el.hint.hidden = false; });

  colours(); load(0); showTally();
  say('Try to get an unsafe route past it.', 'Drag from the black dot to the target. Cut a corner if you like.', '');
  if (window.ResizeObserver) new ResizeObserver(size).observe(canvas.parentNode); else addEventListener('resize', size);
  if (!still && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return; io.disconnect();
      say('Reading the map\u2026', 'One of the repository\u2019s recorded maps, 0.05 m to a cell.', 'busy');
      var T0 = null;
      (function scan(t) {
        if (T0 === null) T0 = t; reveal = Math.min(1, (t - T0) / 1300); render(t);
        if (reveal < 1) return requestAnimationFrame(scan);
        say('Try to get an unsafe route past it.', 'Drag from the black dot to the target. Cut a corner if you like.', '');
        demo = setTimeout(function () { replay(); demo = setTimeout(function () { el.hint.hidden = false; }, 3600); }, 700);
      })(performance.now());
    }, { threshold: 0.5 });
    io.observe(root);
  }
  // keep the start ring breathing while idle
  var seen = true;
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; }).observe(root);
  if (!still) (function idle(t) { if (seen && reveal >= 1 && (!anim || (anim.done && hoverPt)) && !drawing) render(t); requestAnimationFrame(idle); })(0);
  if (still || !('IntersectionObserver' in window)) reveal = 1;
})();
