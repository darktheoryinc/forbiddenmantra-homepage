/* Forbidden Mantra seasonal overlay engine (reusable; no dependencies).
   Picks the active season from the visitor's LOCAL date, switches on html[data-fm-season="<id>"], loads that theme's CSS only while a season is
   active, and adds decoration layers. Outside every season window it does nothing at all: no CSS is loaded, no elements are added.
   Host options (data-* attributes on the <script>, or window.FM_SEASON_OPTS):
     data-lights  = CSS selector of the element the light strip hangs under      (default 'header')
     data-snow    = 'viewport' (fixed, whole window) or a selector to confine particles to      (default 'viewport')
     data-toggle  = 'viewport' (fixed bottom-left) or a selector the on/off button is placed in   (default 'viewport')
     data-css     = base URL of the theme CSS folder (default: this script's folder); data-inline-css="1" when the CSS is already in the page
   Preview a season on any page with ?fm-season=<id> (or ?fm-season=off). Visitors can also switch decorations off (remembered on their device). */
(function () {
  'use strict';
  var seasons = (window.FM_SEASONS && window.FM_SEASONS.seasons) || [];
  var cs = document.currentScript || document.querySelector('script[data-fm-seasonal]');
  var opt = {}, d = (cs && cs.dataset) || {};
  ['lights', 'snow', 'toggle', 'css', 'inlineCss'].forEach(function (k) { if (d[k] != null) opt[k] = d[k]; });
  var o = window.FM_SEASON_OPTS || {}; for (var k in o) opt[k] = o[k];
  var doc = document, root = doc.documentElement;
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(t) { return t.getFullYear() + '-' + p2(t.getMonth() + 1) + '-' + p2(t.getDate()); }
  function within(s, now) {
    var today = ymd(now), a = s.start, b = s.end;
    if (s.annual) { today = today.slice(5); if (a.length > 5) a = a.slice(5); if (b.length > 5) b = b.slice(5); return a <= b ? (today >= a && today < b) : (today >= a || today < b); }
    return today >= a && today < b;
  }
  function pick() {
    var q = ''; try { q = new URLSearchParams(location.search).get('fm-season') || ''; } catch (e) {}
    if (q === 'off') return null;
    for (var i = 0; i < seasons.length; i++) { var s = seasons[i]; if (q ? s.id === q : (s.enabled && within(s, new Date()))) return s; }
    return null;
  }
  var season = pick();
  window.FM_SEASON = season ? { id: season.id, label: season.label, greeting: season.greeting || '' } : null;
  if (!season) return;
  var store = { get: function () { try { return localStorage.getItem('fm-season-off') === '1'; } catch (e) { return false; } }, set: function (v) { try { localStorage.setItem('fm-season-off', v ? '1' : '0'); } catch (e) {} } };
  var off = store.get();
  var mqReduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function el(tag, cls, parent) { var e = doc.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; }
  var layers = [], swapped = [];

  function build() {
    if (!doc.body) return;
    // light strip + garland hang under the chosen element and scroll away with the page (they never cover controls: pointer-events none)
    var anchor = doc.querySelector(opt.lights || 'header');
    if (anchor && (season.lights || season.garland)) {
      var strip = el('div', 'fm-s-strip'); strip.setAttribute('aria-hidden', 'true');
      if (season.garland) el('div', 'fm-s-swag', strip);
      if (season.lights) { el('div', 'fm-s-bulbs fm-a', strip); el('div', 'fm-s-bulbs fm-b', strip); }
      anchor.parentNode.insertBefore(strip, anchor.nextSibling); layers.push(strip);
    }
    // evergreen sprigs on the corners of the host's welcome area
    if (season.sprigs) {
      var ask = doc.querySelector('.ask-bar, .fm-hero');
      if (ask) { var sp = el('div', 'fm-s-sprigs'); sp.setAttribute('aria-hidden', 'true'); el('i', 'fm-s-sprig l', sp); el('i', 'fm-s-sprig r', sp); ask.insertBefore(sp, ask.firstChild); layers.push(sp); }
    }
    // greeting on the home page ask box (the librarian panel and the Wix welcome pick it up through FM_SEASON.greeting / [data-fm-greeting])
    var ask2 = doc.querySelector('[data-ask] .ask-main h2');
    if (ask2 && season.greeting) { var g = el('p', 'fm-s-greet'); g.textContent = season.greeting; g.lang = 'en'; ask2.parentNode.insertBefore(g, ask2.nextSibling); layers.push(g); }
    doc.querySelectorAll('[data-fm-greeting]').forEach(function (n) { if (season.greeting) { n.setAttribute('data-fm-orig', n.textContent); n.textContent = season.greeting; swapped.push(n); } });
    particles();
    toggle();
    doc.addEventListener('visibilitychange', function () { root.classList.toggle('fm-s-hidden', doc.hidden); });
    if (mqReduce.addEventListener) mqReduce.addEventListener('change', particles);
  }

  var pLayer = null;
  function particles() {
    if (pLayer && pLayer.parentNode) pLayer.parentNode.removeChild(pLayer); pLayer = null;
    var pc = season.particles; if (!pc || off || mqReduce.matches) return; // reduced motion: no falling particles at all
    var scope = opt.snow && opt.snow !== 'viewport' ? doc.querySelector(opt.snow) : null;
    pLayer = el('div', 'fm-s-particles ' + (scope ? 'scoped' : 'fixed') + ' k-' + pc.kind); pLayer.setAttribute('aria-hidden', 'true');
    var n = (window.innerWidth < 700 ? pc.mobile : pc.desktop) || 12, seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var i = 0; i < n; i++) {
      var f = el('i', '', pLayer), sz = 3 + rnd() * 4.5;
      f.style.cssText = 'left:' + (rnd() * 100).toFixed(1) + '%;width:' + sz.toFixed(1) + 'px;height:' + sz.toFixed(1) + 'px;opacity:' + (0.5 + rnd() * 0.4).toFixed(2) + ';animation-duration:' + (11 + rnd() * 12).toFixed(1) + 's,' + (3.5 + rnd() * 3).toFixed(1) + 's;animation-delay:-' + (rnd() * 20).toFixed(1) + 's,-' + (rnd() * 6).toFixed(1) + 's;--dx:' + (rnd() * 40 - 20).toFixed(0) + 'px';
    }
    pLayer.style.setProperty('--fall', (scope ? scope.clientHeight + 24 : window.innerHeight + 24) + 'px');
    if (scope) { if (getComputedStyle(scope).position === 'static') scope.style.position = 'relative'; scope.insertBefore(pLayer, scope.firstChild); } else doc.body.appendChild(pLayer);
  }

  function toggle() {
    var host = opt.toggle && opt.toggle !== 'viewport' ? doc.querySelector(opt.toggle) : null;
    var b = el('button', 'fm-s-toggle' + (host ? ' in-host' : '')); b.type = 'button';
    function label() { b.setAttribute('aria-pressed', off ? 'false' : 'true'); b.textContent = '✦'; var t = (off ? 'Turn on ' : 'Turn off ') + season.label + ' decorations'; b.setAttribute('aria-label', t); b.title = t; }
    label();
    b.addEventListener('click', function () { off = !off; store.set(off); apply(); label(); particles(); });
    if (host && getComputedStyle(host).position === 'static') host.style.position = 'relative';
    (host || doc.body).appendChild(b);
  }

  function apply() {
    layers.forEach(function (n) { n.hidden = off; });
    if (off) root.removeAttribute('data-fm-season'); else root.setAttribute('data-fm-season', season.id);
    swapped.forEach(function (n) { n.textContent = off ? n.getAttribute('data-fm-orig') : season.greeting; });
    window.FM_SEASON = off ? null : { id: season.id, label: season.label, greeting: season.greeting || '' };
  }

  // theme CSS: only fetched while a season is active
  if (!opt.inlineCss) {
    var base = opt.css || (cs && cs.src ? cs.src.replace(/[^\/]*$/, '') : '');
    var l = el('link'); l.rel = 'stylesheet'; l.href = base + season.id + '/' + season.id + '.css'; doc.head.appendChild(l);
  }
  apply();
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', build); else build();
})();
