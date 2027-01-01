// AC Jones · shell behaviour: topic and kind filters, library search, e-paper refresh. Owner: periodical_designer.
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // One crisp e-paper refresh on a list: ink frame, dither frame, blank, redraw.
  function refresh(el, then) {
    if (!el || reduce) { if (then) then(); return; }
    el.classList.remove('refresh'); void el.offsetWidth; el.classList.add('refresh');
    setTimeout(function () { if (then) then(); }, 60);
    setTimeout(function () { el.classList.remove('refresh'); }, 300);
  }
  window.epRefresh = refresh;

  // filter groups map to item attributes; tags are space-separated lists
  var ATTR = { pillar: 'data-pillar', type: 'data-type', tag: 'data-tags', take: 'data-take' };
  function matches(it, group, value) {
    if (value === 'all') return true;
    var v = it.getAttribute(ATTR[group] || ('data-' + group)) || '';
    return group === 'tag' ? (' ' + v + ' ').indexOf(' ' + value + ' ') > -1 : v === value;
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-filterable]'), function (box) {
    var lists = Array.prototype.slice.call(box.querySelectorAll('[data-list]'));
    var items = Array.prototype.slice.call(box.querySelectorAll('[data-item]'));
    var state = { pillar: 'all', type: 'all', tag: 'all', take: 'all', q: '' };

    function apply() {
      items.forEach(function (it) {
        var ok = matches(it, 'pillar', state.pillar) && matches(it, 'type', state.type) && matches(it, 'tag', state.tag) && matches(it, 'take', state.take) &&
          (!state.q || (it.getAttribute('data-text') || it.textContent.toLowerCase()).indexOf(state.q) > -1);
        it.hidden = !ok;
      });
      // each list keeps its own empty message and count
      lists.forEach(function (list) {
        var shown = Array.prototype.filter.call(list.querySelectorAll('[data-item]'), function (it) { return !it.hidden; });
        var n = shown.length;
        // quiet cap on long lists: the first N, then a plain "Show all" control; filters and search still see every item
        var limit = +list.getAttribute('data-limit') || 0;
        var btn = list.parentElement.querySelector('[data-show-all]');
        var u = list.getAttribute('data-unit') || box.getAttribute('data-unit') || 'source';
        if (limit && !list.hasAttribute('data-expanded') && n > limit) {
          shown.slice(limit).forEach(function (it) { it.hidden = true; });
          if (btn) { btn.hidden = false; btn.textContent = 'Show all ' + n + ' ' + u + 's'; }
        } else if (btn) btn.hidden = true;
        var empty = list.parentElement.querySelector('[data-empty]');
        if (empty) empty.hidden = n !== 0;
        var sect = list.closest('.sect');
        var counter = sect && sect.querySelector('[data-count]');
        if (counter) counter.textContent = n + ' ' + u + (n === 1 ? '' : 's');
      });
    }
    function press(group, value) {
      var g = box.querySelector('[data-filter="' + group + '"]'); if (!g) return false;
      var hit = g.querySelector('[data-value="' + value + '"]'); if (!hit || hit.disabled) return false;
      Array.prototype.forEach.call(g.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b === hit)); });
      state[group] = value; return true;
    }
    function writeHash() {
      var parts = [];
      if (state.pillar !== 'all') parts.push(state.pillar);
      if (state.tag !== 'all') parts.push('tag=' + state.tag);
      if (state.type !== 'all') parts.push('kind=' + state.type);
      if (state.take !== 'all') parts.push('take');
      var h = parts.join('&');
      history.replaceState(null, '', location.pathname + location.search + (h ? '#' + h : ''));
    }
    function readHash() {
      var h = decodeURIComponent(location.hash.slice(1));
      h.split('&').forEach(function (p) {
        if (!p) return;
        if (p.indexOf('kind=') === 0) press('type', p.slice(5));
        else if (p.indexOf('tag=') === 0) press('tag', p.slice(4));
        else if (p === 'take') press('take', '1');
        else press('pillar', p);
      });
    }
    function refreshAll(then) {
      if (!lists.length) { then(); return; }
      lists.forEach(function (l, i) { refresh(l, i === 0 ? then : null); });
    }

    Array.prototype.forEach.call(box.querySelectorAll('[data-filter]'), function (g) {
      g.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b || b.getAttribute('aria-pressed') === 'true') return;
        var group = g.getAttribute('data-filter');
        refreshAll(function () { press(group, b.getAttribute('data-value')); apply(); writeHash(); });
        // keep the chosen chip in view when the filter row scrolls sideways on phones
        if (b.scrollIntoView && g.parentElement.scrollWidth > g.parentElement.clientWidth) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      });
    });
    Array.prototype.forEach.call(box.querySelectorAll('[data-show-all]'), function (btn) {
      var list = btn.parentElement.parentElement.querySelector('[data-list]');
      btn.addEventListener('click', function () {
        var before = list.querySelectorAll('[data-item]:not([hidden])').length;
        list.setAttribute('data-expanded', '');
        apply();
        // keyboard users land on the first newly shown item
        var next = list.querySelectorAll('[data-item]:not([hidden])')[before];
        var a = next && next.querySelector('a');
        if (a) a.focus({ preventScroll: true });
      });
    });
    var search = box.querySelector('[data-search]');
    if (search) {
      var t;
      search.addEventListener('input', function () {
        clearTimeout(t);
        t = setTimeout(function () { state.q = search.value.trim().toLowerCase(); apply(); }, 120);
      });
    }
    readHash(); apply();
    window.addEventListener('hashchange', function () { readHash(); apply(); });
  });

  // Exploring: the log shows its latest entry; earlier entries are one plain control away
  Array.prototype.forEach.call(document.querySelectorAll('[data-log]'), function (log) {
    var earlier = log.querySelectorAll('[data-earlier]');
    var more = log.querySelector('[data-log-more]');
    if (!earlier.length || !more) return;
    Array.prototype.forEach.call(earlier, function (e) { e.hidden = true; });
    more.closest('.xl-more').hidden = false;
    more.addEventListener('click', function () {
      refresh(log, function () {
        Array.prototype.forEach.call(earlier, function (e) { e.hidden = false; });
        more.setAttribute('aria-expanded', 'true');
        more.closest('.xl-more').hidden = true;
        var first = earlier[0].querySelector('time'); if (first) { first.setAttribute('tabindex', '-1'); setTimeout(function () { first.focus({ preventScroll: true }); }, reduce ? 0 : 320); }
      });
    });
  });

  // Discussion: comment providers load only when the reader gets near them
  Array.prototype.forEach.call(document.querySelectorAll('[data-comments="giscus"]'), function (slot) {
    function load() {
      if (slot.getAttribute('data-loaded')) return;
      slot.setAttribute('data-loaded', '1');
      var s = document.createElement('script');
      s.src = 'https://giscus.app/client.js'; s.async = true; s.crossOrigin = 'anonymous';
      var attrs = {}; try { attrs = JSON.parse(slot.getAttribute('data-attrs') || '{}'); } catch (e) {}
      Object.keys(attrs).forEach(function (k) { s.setAttribute(k, attrs[k]); });
      slot.innerHTML = ''; slot.appendChild(s);
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); load(); } }, { rootMargin: '600px 0px' });
      io.observe(slot);
    } else load();
  });

  // weekly letter: post the Kit form in place, fall back to a normal submit
  var lf = document.querySelector('form[data-letter]');
  if (lf && window.fetch && window.FormData) {
    var box = lf.closest('.letter'), st = box && box.querySelector('.letter-status'), btn = lf.querySelector('button');
    var say = function (t) { if (st) st.textContent = t; };
    lf.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!lf.checkValidity()) { lf.reportValidity(); return; }
      btn.disabled = true; say('Sending\u2026');
      fetch(lf.action, { method: 'POST', body: new FormData(lf), headers: { Accept: 'application/json' } })
        .then(function (r) { return r.json().catch(function () { return { status: r.ok ? 'success' : 'failed' }; }); })
        .then(function (d) {
          if (d && d.status === 'success') { box.classList.add('is-done'); say('Thank you. Please check your inbox to confirm.'); }
          else if (d && d.status === 'quarantined' && /^https:\/\/app\.kit\.com\//.test(d.url || '')) {
            // Kit's spam check held the sign-up: the visitor finishes it on Kit's own page
            box.classList.add('is-done'); say('One more step. Please complete a quick security check to finish signing up. ');
            var go = document.createElement('a'); go.href = d.url; go.textContent = 'Continue to the check'; st.appendChild(go);
          }
          else { btn.disabled = false; say('That did not go through. Please check the address and try again.'); }
        })
        .catch(function () { btn.disabled = false; say('That did not go through. Please try again in a moment.'); });
    });
  }
})();
