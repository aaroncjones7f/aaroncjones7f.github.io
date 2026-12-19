/* Marks system. Owner: reader_designer.
   - Marks switch: shows the page clean or with Aaron's highlights and margin notes (remembered).
   - Highlights draw themselves in, in a few crisp steps, as the reader reaches them.
   - One stepped e-paper refresh when the switch is used (window.epRefresh is shared with other modules).
   - Reading progress footer and margin-note alignment on note and idea pages.
   Contract: html.marks-off when marks are hidden; document fires 'marks:change' {detail:{on}} on every toggle. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var KEY = 'acj-marks';
  var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  doc.classList.add('js-marks');

  // ---------- e-paper refresh ----------
  var flash = null;
  function epRefresh(done) {
    if (reduce.matches) { if (done) done(); return; }
    if (!flash) {
      flash = document.createElement('div');
      flash.className = 'ep-refresh';
      flash.setAttribute('aria-hidden', 'true');
      document.body.appendChild(flash);
    }
    flash.classList.remove('is-on');
    void flash.offsetWidth;
    flash.classList.add('is-on');
    if (done) setTimeout(done, 150);
  }
  if (!window.epRefresh) window.epRefresh = epRefresh;

  // ---------- draw-in ----------
  var marks = Array.prototype.slice.call(document.querySelectorAll('mark.hl'));
  function draw(m) {
    m.classList.remove('is-pending', 'is-drawing');
    void m.offsetWidth;
    m.classList.add('is-drawing');
  }
  // every mark waits until the reader reaches it, including ones far down the page;
  // marks already scrolled past are simply shown (a jump must never leave a mark undrawn)
  var pending = [];
  var ticking = false;
  function check() {
    ticking = false;
    if (!pending.length) return;
    var vh = window.innerHeight;
    pending = pending.filter(function (m) {
      var r = m.getBoundingClientRect();
      if (r.bottom < 0) { m.classList.remove('is-pending'); return false; }
      if (r.top < vh * 0.88) { setTimeout(function () { draw(m); }, 160); return false; }
      return true;
    });
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(check); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  function arm() {
    if (reduce.matches) return;
    pending = marks.slice();
    marks.forEach(function (m) { m.classList.remove('is-drawing'); m.classList.add('is-pending'); });
    onScroll();
  }

  // ---------- switch ----------
  function isOn() { return !doc.classList.contains('marks-off'); }
  var buttons = Array.prototype.slice.call(document.querySelectorAll('[data-marks-toggle]'));
  function sync() {
    var on = isOn();
    buttons.forEach(function (b) {
      b.setAttribute('aria-pressed', String(on));
      var s = b.querySelector('.ms-state');
      if (s) s.textContent = on ? 'on' : 'off';
    });
  }
  function set(on) {
    doc.classList.toggle('marks-off', !on);
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {}
    sync();
    if (on) arm();
    placeNotes();
    document.dispatchEvent(new CustomEvent('marks:change', { detail: { on: on } }));
  }
  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      var next = !isOn();
      epRefresh();
      set(next);
    });
  });
  sync();
  if (isOn()) arm();

  // ---------- margin notes beside the line they annotate (wide screens) ----------
  var asides = Array.prototype.slice.call(document.querySelectorAll('[data-margin]'));
  function placeNotes() {
    asides.forEach(function (aside) {
      var ns = Array.prototype.slice.call(aside.querySelectorAll('.mnote'));
      ns.forEach(function (n) { n.style.marginTop = ''; });
      if (window.innerWidth <= 860) return;
      var top = aside.getBoundingClientRect().top;
      var cursor = 0;
      ns.forEach(function (n, i) {
        var id = n.getAttribute('data-for');
        var a = id && document.getElementById(id);
        var want = a ? a.getBoundingClientRect().top - top - 1 : cursor + (i ? 22 : 0);
        var gap = Math.max(i ? 22 : 0, want - cursor);
        n.style.marginTop = gap + 'px';
        cursor = n.getBoundingClientRect().bottom - top;
      });
    });
  }
  if (asides.length) {
    placeNotes();
    window.addEventListener('resize', placeNotes);
    window.addEventListener('load', placeNotes);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeNotes);
  }

  // ---------- reading progress ----------
  var bar = document.querySelector('[data-progress]');
  var article = document.querySelector('[data-read]');
  if (bar && article) {
    var fill = bar.querySelector('i');
    var pct = document.querySelector('[data-pct]');
    var left = document.querySelector('[data-left]');
    var total = Math.max(1, Math.round((article.textContent || '').trim().split(/\s+/).length / 230));
    var last = -1;
    var update = function () {
      var r = article.getBoundingClientRect();
      var span = r.height - window.innerHeight * 0.6;
      var p = span <= 0 ? 1 : Math.min(1, Math.max(0, (-r.top + window.innerHeight * 0.25) / span));
      var step = Math.round(p * 20) * 5; // whole steps, like a page counter
      if (step === last) return;
      last = step;
      fill.style.setProperty('--p', step + '%');
      bar.setAttribute('aria-valuenow', String(step));
      if (pct) pct.textContent = step + '%';
      if (left) {
        var mins = Math.ceil(total * (1 - p));
        left.textContent = step >= 100 || mins <= 0 ? 'End' : mins + ' min left';
      }
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    if (!document.body.classList.contains('has-progress')) document.body.classList.add('has-progress');
  }
})();
