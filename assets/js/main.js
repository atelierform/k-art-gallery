/* K Art Gallery — motion + interaction. Vanilla, no dependencies. */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- year ---------- */
  var y = $('#year');
  if (y) y.textContent = new Date().getFullYear();

  /* ---------- header + progress + fab ---------- */
  var head = $('#siteHead');
  var bar = $('#progressBar');
  var fab = $('.fab');
  var hero = $('.hero');
  var ticking = false;

  function onScroll() {
    var top = window.scrollY || document.documentElement.scrollTop;
    var h = document.documentElement.scrollHeight - window.innerHeight;
    if (head) head.classList.toggle('is-stuck', top > 24);
    if (bar) bar.style.width = (h > 0 ? (top / h) * 100 : 0) + '%';
    if (fab && hero) fab.classList.toggle('is-on', top > hero.offsetHeight * 0.85);
    parallax();
    ticking = false;
  }
  function requestScroll() {
    if (!ticking) { ticking = true; window.requestAnimationFrame(onScroll); }
  }
  window.addEventListener('scroll', requestScroll, { passive: true });
  window.addEventListener('resize', requestScroll);

  /* ---------- parallax ---------- */
  var pxEls = $$('[data-parallax]');
  function parallax() {
    if (reduce) return;
    var vh = window.innerHeight;
    pxEls.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      var f = parseFloat(el.getAttribute('data-parallax')) || 0.05;
      var mid = r.top + r.height / 2 - vh / 2;
      el.style.transform = 'translate3d(0,' + (-mid * f).toFixed(2) + 'px,0)';
    });
  }

  /* ---------- reveal on scroll ---------- */
  var revealEls = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- marquee: duplicate the track for a seamless loop ---------- */
  var track = $('#marqueeTrack');
  if (track) {
    var html = track.innerHTML;
    track.innerHTML = html + html;
  }

  /* ---------- workshop: sticky photo follows the steps ---------- */
  var wsImgs = $$('.ws-img');
  var wsCap = $('#wsCap');
  var wsSteps = $$('.ws-step');
  var wsCaps = ['داخل الورشة', 'بناء القطعة', 'الفريم الأخير'];
  if ('IntersectionObserver' in window && wsSteps.length) {
    var wsIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var i = parseInt(e.target.getAttribute('data-step'), 10) || 0;
        wsSteps.forEach(function (s) { s.classList.toggle('is-current', s === e.target); });
        wsImgs.forEach(function (im, k) { im.classList.toggle('is-active', k === i); });
        if (wsCap) wsCap.textContent = wsCaps[i] || wsCaps[0];
      });
    }, { rootMargin: '-42% 0px -42% 0px', threshold: 0 });
    wsSteps.forEach(function (s) { wsIo.observe(s); });
  }

  /* ---------- wall preview ---------- */
  var stage = $('#wallStage');
  var piece = $('#wallPiece');
  var wImg = $('#wallImg');
  var sofa = $('.wall-sofa');
  var wRange = $('#wRange');
  var hRange = $('#hRange');
  var wOut = $('#wOut');
  var hOut = $('#hOut');
  var sizeOut = $('#sizeOut');
  var wallCta = $('#wallCta');

  var state = { w: 140, h: 70, wall: 'cream', src: 'assets/img/k22-900.webp' };

  function waLink(text) {
    return 'https://wa.me/201019631330?text=' + encodeURIComponent(text);
  }

  function renderWall() {
    if (!stage || !piece) return;
    var sh = stage.clientHeight;
    var scale = sh / 250; // the wall is 2.5 m tall
    var pw = state.w * scale;
    var ph = state.h * scale;
    piece.style.width = pw + 'px';
    piece.style.height = ph + 'px';
    piece.style.bottom = Math.max(10, Math.min(145 - state.h / 2, 84) * scale) + 'px';
    if (sofa) {
      var sw = 210 * scale;
      sofa.style.width = sw + 'px';
      sofa.style.height = (sw / 3.5) + 'px';
    }
    if (sizeOut) sizeOut.textContent = state.w + ' × ' + state.h + ' سم';
    if (wOut) wOut.textContent = state.w;
    if (hOut) hOut.textContent = state.h;
    if (window.KART) window.KART.setSize(state.w, state.h);
    if (wallCta) wallCta.href = waLink('السلام عليكم، عايز تابلوه بمقاس ' + state.w + '×' + state.h + ' سم — شفته على الموقع.');
  }

  function syncPresets() {
    $$('.preset').forEach(function (b) {
      var on = parseInt(b.getAttribute('data-w'), 10) === state.w && parseInt(b.getAttribute('data-h'), 10) === state.h;
      b.classList.toggle('is-on', on);
    });
  }

  if (stage) {
    $$('.thumb').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.thumb').forEach(function (x) { x.classList.remove('is-on'); x.setAttribute('aria-pressed', 'false'); });
        b.classList.add('is-on'); b.setAttribute('aria-pressed', 'true');
        state.src = b.getAttribute('data-img');
        if (window.KART) window.KART.setArt(state.src);
        if (wImg) { wImg.src = state.src; wImg.removeAttribute('srcset'); }
      });
    });

    $$('.preset').forEach(function (b) {
      b.addEventListener('click', function () {
        state.w = parseInt(b.getAttribute('data-w'), 10);
        state.h = parseInt(b.getAttribute('data-h'), 10);
        if (wRange) wRange.value = state.w;
        if (hRange) hRange.value = state.h;
        syncPresets(); renderWall();
      });
    });

    if (wRange) wRange.addEventListener('input', function () {
      state.w = parseInt(wRange.value, 10); syncPresets(); renderWall();
    });
    if (hRange) hRange.addEventListener('input', function () {
      state.h = parseInt(hRange.value, 10); syncPresets(); renderWall();
    });

    $$('.swatch').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.swatch').forEach(function (x) { x.classList.remove('is-on'); x.setAttribute('aria-pressed', 'false'); });
        b.classList.add('is-on'); b.setAttribute('aria-pressed', 'true');
        state.wall = b.getAttribute('data-wall');
        stage.setAttribute('data-wall', state.wall);
        if (window.KART) window.KART.setTone(state.wall);
      });
    });

    renderWall();
    if ('ResizeObserver' in window) {
      new ResizeObserver(function () { renderWall(); }).observe(stage);
    } else {
      window.addEventListener('resize', renderWall);
    }
  }

  /* ---------- lightbox ---------- */
  var lb = $('#lightbox');
  var lbImg = $('#lbImg');
  var lbNum = $('#lbNum');
  var lbCta = $('#lbCta');
  var lbClose = $('#lbClose');
  var lastFocus = null;

  function openLb(btn) {
    if (!lb) return;
    lastFocus = btn;
    var num = btn.getAttribute('data-num') || '01';
    var src = btn.getAttribute('data-src') || (btn.querySelector('img') || {}).src;
    lbImg.src = src;
    lbImg.alt = 'تابلوه من أعمال الورشة — قطعة ' + num;
    lbNum.textContent = num;
    lbCta.href = waLink('السلام عليكم، عايز تابلوه زي القطعة رقم ' + num + ' اللي على الموقع.');
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(function () { lb.classList.add('is-open'); });
    lbClose.focus();
  }
  function closeLb() {
    if (!lb) return;
    lb.classList.remove('is-open');
    document.body.style.overflow = '';
    setTimeout(function () { lb.hidden = true; lbImg.src = ''; }, 260);
    if (lastFocus) lastFocus.focus();
  }

  $$('.piece').forEach(function (btn) {
    btn.addEventListener('click', function () { openLb(btn); });
  });
  if (lbClose) lbClose.addEventListener('click', closeLb);
  if (lb) lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && lb && !lb.hidden) closeLb();
  });

  /* ---------- first paint ---------- */
  onScroll();
  window.addEventListener('load', onScroll);
})();

/* ---------- light control, tilt, magnetic cursor ---------- */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  $$('.light-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('.light-btn').forEach(function (x) { x.classList.remove('is-on'); x.setAttribute('aria-pressed', 'false'); });
      b.classList.add('is-on'); b.setAttribute('aria-pressed', 'true');
      if (window.KART) window.KART.setLight(b.getAttribute('data-light'));
    });
  });

  var fine = window.matchMedia('(pointer:fine)').matches;
  if (!fine) return;

  /* cursor */
  var cur = document.getElementById('cursor');
  if (cur) {
    document.documentElement.classList.add('cursor-ready');
    var cx = 0, cy = 0, tx = 0, ty = 0, raf = 0;
    window.addEventListener('pointermove', function (e) {
      tx = e.clientX; ty = e.clientY;
      if (!raf) raf = requestAnimationFrame(function loop() {
        cx += (tx - cx) * 0.22; cy += (ty - cy) * 0.22;
        cur.style.transform = 'translate3d(' + (cx - 17) + 'px,' + (cy - 17) + 'px,0)';
        raf = (Math.abs(tx - cx) > 0.4 || Math.abs(ty - cy) > 0.4) ? requestAnimationFrame(loop) : 0;
      });
    }, { passive: true });
    $$('a, button, .piece, .thumb, input[type=range]').forEach(function (el) {
      el.addEventListener('pointerenter', function () { cur.classList.add('is-hot'); });
      el.addEventListener('pointerleave', function () { cur.classList.remove('is-hot'); });
    });
  }

  /* tilt on framed pieces */
  $$('.piece').forEach(function (card) {
    card.addEventListener('pointermove', function (e) {
      var r = card.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width - 0.5;
      var py = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--ry', (px * 9).toFixed(2) + 'deg');
      card.style.setProperty('--rx', (-py * 7).toFixed(2) + 'deg');
    });
    card.addEventListener('pointerleave', function () {
      card.style.setProperty('--ry', '0deg');
      card.style.setProperty('--rx', '0deg');
    });
  });
})();
