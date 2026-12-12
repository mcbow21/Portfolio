// Shared motion for every page

// Smooth, slightly weighted scrolling (Lenis). Falls back to normal scrolling
// if the library can't load or the visitor prefers reduced motion.
var lenis = null;
(function () {
  if (!window.Lenis || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // lerp: how much of the remaining distance is covered each frame (lower = silkier glide)
  lenis = new Lenis({ lerp: 0.07, wheelMultiplier: 0.9, smoothWheel: true });
  function raf(time) { lenis.raf(time); requestAnimationFrame(raf); }
  requestAnimationFrame(raf);
})();
function smoothTo(y, instant) {
  if (lenis) lenis.scrollTo(y, { immediate: !!instant });
  else window.scrollTo({ top: y, behavior: instant ? 'instant' : 'smooth' });
}

// in-page links (#top, #connect) glide instead of jumping
document.querySelectorAll('a[href^="#"]').forEach(function (a) {
  var id = a.getAttribute('href').slice(1);
  if (id === 'work' || !id) return;               // #work has its own centring below
  a.addEventListener('click', function (e) {
    var el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    smoothTo(id === 'top' ? 0 : window.scrollY + el.getBoundingClientRect().top);
  });
});

// Swipe-up reveals: any [data-reveal] section animates in when it scrolls into view
(function () {
  var els = [].slice.call(document.querySelectorAll('[data-reveal]'));
  var show = function (el) { el.classList.add('is-in'); };
  var go = function () {
    if (!('IntersectionObserver' in window)) { els.forEach(show); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } });
    }, { threshold: 0.2 });
    els.forEach(function (el) { io.observe(el); });
  };
  var started = false;
  var start = function () { if (!started) { started = true; requestAnimationFrame(go); } };
  var loader = window.loaderDone || Promise.resolve();   // on the home page, wait for the opening loader to drop away
  Promise.all([document.fonts ? document.fonts.ready : Promise.resolve(), loader]).then(start);
  loader.then(function () { setTimeout(start, 1500); }); // fallback if fonts are slow
})();

// "check out my recent work" / Work links: scroll so the carousel sits in the middle of the screen
(function () {
  var strip = document.getElementById('work');
  if (!strip) return;
  // centre the carousel itself on the screen
  function centre(smooth) {
    var card = strip.querySelector('.mock');
    var r = (card || strip).getBoundingClientRect(), top = r.top, bottom = r.bottom;
    var y = window.scrollY + top - (window.innerHeight - (bottom - top)) / 2;
    smoothTo(Math.max(0, y), !smooth);
  }
  document.querySelectorAll('a[href="#work"]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); centre(true); history.replaceState(null, '', '#work'); });
  });
  // arriving from another page via index.html#work
  if (location.hash === '#work') window.addEventListener('load', function () { setTimeout(function () { centre(false); }, 50); });
})();

// Typewriter: the word in a .typed span is erased and retyped from its list
// ("Where design meets ___." on the home page, "Just a really ___ girl." on About)
document.querySelectorAll('.typed').forEach(function (el) {
  var caret = el.nextElementSibling && el.nextElementSibling.classList.contains('caret') ? el.nextElementSibling : document.createElement('span');
  var words = el.dataset.words.split('|');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var w = 0;
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function erase() {
    caret.classList.add('busy');
    while (el.textContent.length) { el.textContent = el.textContent.slice(0, -1); await wait(55); }
    caret.classList.remove('busy');
  }
  async function type(word) {
    caret.classList.add('busy');
    for (var i = 1; i <= word.length; i++) { el.textContent = word.slice(0, i); await wait(95); }
    caret.classList.remove('busy');
  }
  async function loop() {
    while (true) {
      await wait(2200);          // hold the current word
      await erase();
      await wait(350);
      w = (w + 1) % words.length;
      await type(words[w]);
    }
  }
  // start once the line has swiped in
  var sec = el.closest('[data-reveal]');
  if (!sec || sec.classList.contains('is-in')) { setTimeout(loop, 800); return; }
  var mo = new MutationObserver(function () {
    if (sec.classList.contains('is-in')) { mo.disconnect(); setTimeout(loop, 800); }
  });
  mo.observe(sec, { attributes: true, attributeFilter: ['class'] });
});

// Endless scrolling row that eases to a slow crawl while the cursor is over it
(function () {
  var track = document.querySelector('.strip .track');
  if (!track) return;
  var clone = track.querySelector('.set').cloneNode(true);
  clone.setAttribute('aria-hidden', 'true');
  track.appendChild(clone);

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var strip = document.querySelector('.strip');
  var BASE = 100;           // pixels per second
  var SLOW = BASE * 0.25;   // speed while hovering
  var speed = BASE, target = BASE, x = 0, last = performance.now();
  // start with the first picture (the ba.be.O sign) in the middle of the screen; the end of the loop fills in to its left
  (function () {
    var first = track.querySelector('.mock'), half = track.scrollWidth / 2;
    if (!first || !half) return;
    var c = first.offsetLeft + first.offsetWidth / 2;
    x = window.innerWidth * .5 - c;
    while (x > 0) x -= half;
    track.style.transform = 'translate3d(' + x + 'px,0,0)';
  })();
  var paused = false;
  var hovering = false;
  strip.addEventListener('mouseenter', function () { hovering = true; if (!paused) target = SLOW; });
  strip.addEventListener('mouseleave', function () { hovering = false; if (!paused) target = BASE; });
  // click (or tap) any picture to stop the carousel and the roles ticker; click again to start them.
  // Keyboard: the carousel is focusable and Enter / Space does the same (WCAG 2.2.2 pause control)
  strip.setAttribute('tabindex', '0');
  strip.setAttribute('role', 'region');
  strip.setAttribute('aria-roledescription', 'carousel');
  strip.setAttribute('aria-label', 'Featured work. Moving. Press Enter or click to pause.');
  function toggle() {
    paused = !paused;
    target = paused ? 0 : (hovering ? SLOW : BASE);
    if (paused) speed = 0;
    strip.classList.toggle('is-paused', paused);
    document.documentElement.classList.toggle('motion-paused', paused);
    strip.setAttribute('aria-label', 'Featured work. ' + (paused ? 'Paused. Press Enter or click to play.' : 'Moving. Press Enter or click to pause.'));
  }
  strip.addEventListener('click', toggle);
  strip.addEventListener('keydown', function (e) { if (e.target === strip && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(); } });
  function frame(now) {
    var dt = Math.min((now - last) / 1000, 0.05); last = now;
    speed += (target - speed) * Math.min(dt * 3, 1);
    x -= speed * dt;
    var half = track.scrollWidth / 2;
    if (-x >= half) x += half;
    track.style.transform = 'translate3d(' + x + 'px,0,0)';
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

// Handwritten answers on the About page: written in as they appear, then a
// gentle, slightly lagging tilt and drift as you scroll, so they feel like ink on paper
(function () {
  var imgs = [].slice.call(document.querySelectorAll('.facts dd img'));
  if (!imgs.length) return;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var tilt = [-1.1, .7, -.5, .9, -.8, .45, -.35];   // each answer rests at its own slight angle

  // write-on: an answer is written in once its row is on screen;
  // answers that appear together are staggered like a pen moving down the card
  var first = true;
  function writeVisible() {
    var vh = window.innerHeight, n = 0;
    imgs.forEach(function (img) {
      if (img.classList.contains('written')) return;
      var r = img.closest('div').getBoundingClientRect();
      if (r.top + r.height / 2 < vh * .95) {
        img.style.setProperty('--wd', ((first ? .8 : .05) + n++ * .28) + 's');
        img.classList.add('written');
      }
    });
    if (n) first = false;
  }
  window.addEventListener('scroll', writeVisible, { passive: true });
  if (document.readyState === 'complete') writeVisible(); else window.addEventListener('load', writeVisible);

  if (still) { imgs.forEach(function (img, i) { img.style.transform = 'rotate(' + tilt[i % 7] + 'deg)'; }); return; }

  // scroll drift: each answer eases toward a target based on where it sits on screen
  var state = imgs.map(function () { return { y: 0, r: 0 }; });
  var running = false;
  function frame() {
    var moving = false, vh = window.innerHeight;
    imgs.forEach(function (img, i) {
      var b = img.getBoundingClientRect();
      var off = Math.max(-1, Math.min(1, (b.top + b.height / 2) / vh - .5));  // -0.5 top … 0.5 bottom
      var ty = off * -14, tr = tilt[i % 7] + off * 2.2 * (i % 2 ? -1 : 1);
      var s = state[i], k = .07 + (i % 3) * .015;                             // slightly different lag each
      s.y += (ty - s.y) * k; s.r += (tr - s.r) * k;
      if (Math.abs(ty - s.y) > .02 || Math.abs(tr - s.r) > .01) moving = true;
      img.style.transform = 'translate3d(0,' + s.y.toFixed(2) + 'px,0) rotate(' + s.r.toFixed(3) + 'deg)';
    });
    running = moving;
    if (moving) requestAnimationFrame(frame);
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', kick, { passive: true });
  window.addEventListener('resize', kick);
  kick();
})();

// Dot cursor: follows the mouse with a touch of easing, grows over clickable things,
// and turns cream over the dark sections. Only for a real mouse/trackpad.
(function () {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var dot = document.createElement('div');
  dot.className = 'cursor-dot';
  document.body.appendChild(dot);
  document.documentElement.classList.add('has-dot');

  var x = -100, y = -100, cx = x, cy = y;
  var CLICKABLE = 'a, button, [role="button"], .steps li, .skill-list li, .mock, .polaroid';   // the 3D poster, book and box keep the plain dot
  window.addEventListener('mousemove', function (e) {
    x = e.clientX; y = e.clientY;
    if (!dot.classList.contains('on')) { cx = x; cy = y; dot.classList.add('on'); }
  }, { passive: true });
  document.addEventListener('mouseover', function (e) {
    var t = e.target;
    dot.classList.toggle('big', !!(t.closest && t.closest(CLICKABLE)));
    dot.classList.toggle('light', !!(t.closest && t.closest('.services, .foot-band, .lightbox')));
  });
  document.addEventListener('mouseleave', function () { dot.classList.remove('on'); });
  // embedded 3D box: it reports the mouse from inside its frame so the same dot keeps following
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || d.type !== 'dot') return;
    var f = [].filter.call(document.querySelectorAll('iframe'), function (fr) { return fr.contentWindow === e.source; })[0];
    if (!f) return;
    var r = f.getBoundingClientRect();
    x = r.left + d.x; y = r.top + d.y;
    if (!dot.classList.contains('on')) { cx = x; cy = y; dot.classList.add('on'); }
    dot.classList.toggle('big', !!d.big);
    dot.classList.remove('light');
  });
  window.addEventListener('blur', function () { dot.classList.remove('on'); });

  (function loop() {
    cx += (x - cx) * .35; cy += (y - cy) * .35;
    dot.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
    requestAnimationFrame(loop);
  })();
})();

// Menu: the page you're on stays bold, and "Connect" takes over once you reach the footer
(function () {
  var links = [].slice.call(document.querySelectorAll('.nav a'));
  var page = links.filter(function (a) { return a.hasAttribute('aria-current'); })[0];
  var connect = links.filter(function (a) { return a.getAttribute('href') === '#connect'; })[0];
  var footer = document.getElementById('connect');
  function update() {
    var atFooter = footer && footer.getBoundingClientRect().top < window.innerHeight * .85;
    links.forEach(function (a) { a.classList.remove('is-current'); });
    var on = atFooter && connect ? connect : page;
    if (on) on.classList.add('is-current');
  }
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();

// Services: clicking a row opens its details (one open at a time)
(function () {
  var rows = [].slice.call(document.querySelectorAll('.services .svc'));
  rows.forEach(function (row) {
    var head = row.querySelector('.svc-head');
    if (!row.querySelector('.svc-body')) return;          // no details written yet
    head.addEventListener('click', function () {
      var opening = !row.classList.contains('open');
      rows.forEach(function (r) {
        if (r.classList.contains('open')) r.classList.add('was-open');   // lets the arrow play its closing animation
        r.classList.remove('open');
        var h = r.querySelector('.svc-head[aria-expanded]');
        if (h) h.setAttribute('aria-expanded', 'false');
      });
      if (opening) { row.classList.add('open'); head.setAttribute('aria-expanded', 'true'); }
    });
  });
})();

// About page and case studies: after it loads, gently glide down so the first block
// (Meet the Designer + polaroid, or the project title + cover photo) sits centred on screen
(function () {
  // About: the polaroid · case studies: the cover photo · Connect: Let's Connect! and its note
  var polaroid = document.querySelector('.about-top .polaroid, .case-hero .case-cover, .connect-intro');
  if (!polaroid || location.hash) return;
  window.addEventListener('load', function () {
    setTimeout(function () {
      if (window.scrollY > 10) return;                       // they've already started scrolling
      // centre on the polaroid's resting position (layout box, so its drop-in animation doesn't skew it)
      var box = polaroid.offsetParent.getBoundingClientRect();
      var mid = window.scrollY + box.top + polaroid.offsetTop + polaroid.offsetHeight / 2;
      var y = mid - window.innerHeight / 2;
      // Connect: glide down until "Let's Connect!" sits near the top (where it then stays as you scroll the form)
      if (polaroid.classList.contains('connect-intro')) y = mid - polaroid.offsetHeight / 2 - parseFloat(getComputedStyle(polaroid).top);
      if (y <= 4) return;
      // slow, gentle ease-in-out so it feels like the page settles into place
      var ease = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
      if (lenis) { lenis.scrollTo(y, { duration: 1.8, easing: ease }); return; }
      var from = window.scrollY, start = performance.now(), dur = 1800;
      (function step(now) {
        var t = Math.min(1, (now - start) / dur);
        window.scrollTo({ top: from + (y - from) * ease(t), behavior: 'instant' });
        if (t < 1) requestAnimationFrame(step);
      })(start);
    }, 250);
  });
})();

// ba.be.O brand guidelines: a book whose pages turn on a 3D spine.
// Click a page, use the arrows under it, swipe, or press the arrow keys while it's focused.
(function () {
  var book = document.querySelector('.gbook');
  if (!book) return;
  var wrap = book.closest('.gbook-wrap'), stage = wrap.querySelector('.gbook-stage');
  var PAGES = +book.dataset.pages, base = book.dataset.src, N = PAGES / 2;
  var prevB = wrap.querySelector('.gprev'), nextB = wrap.querySelector('.gnext');
  var restart = wrap.querySelector('.grestart'), count = wrap.querySelector('.gcount');
  var edgeL = book.querySelector('.gedges.l'), edgeR = book.querySelector('.gedges.r');
  var leaves = [], current = 0, busy = 0, swiped = 0;
  function src(n) { return base + (n < 10 ? '0' : '') + n + '.jpg'; }

  for (var i = 0; i < N; i++) {
    var leaf = document.createElement('div');
    leaf.className = 'gleaf' + (i === 0 ? ' first' : '') + (i === N - 1 ? ' last' : '');
    leaf.innerHTML =
      '<div class="gface front"><img src="' + src(2 * i + 1) + '" alt="Brand guidelines page ' + (2 * i + 1) + '" loading="lazy" draggable="false"><div class="lift"></div></div>' +
      '<div class="gface back"><img src="' + src(2 * i + 2) + '" alt="Brand guidelines page ' + (2 * i + 2) + '" loading="lazy" draggable="false"><div class="lift"></div></div>';
    leaf.addEventListener('click', function (e) {
      if (Date.now() - swiped < 400) return;
      this.classList.contains('flipped') ? prev() : next();
    });
    book.appendChild(leaf); leaves.push(leaf);
  }
  function turnTime() { return parseFloat(getComputedStyle(book).getPropertyValue('--turn')) * 1000 || 10; }
  function z() {
    leaves.forEach(function (l, i) {
      if (l.classList.contains('turning')) return;
      l.style.zIndex = l.classList.contains('flipped') ? i + 1 : N - i;
    });
  }
  function turn(leaf, forward) {
    leaf.classList.add('turning');
    leaf.style.zIndex = 200 + (busy++);
    leaf.classList.toggle('flipped', forward);
    setTimeout(function () { leaf.classList.remove('turning'); busy = Math.max(0, busy - 1); z(); }, turnTime());
  }
  function render() {
    book.classList.toggle('closed-front', current === 0);
    book.classList.toggle('closed-back', current === N);
    wrap.classList.toggle('is-closed', current === 0 || current === N);   // controls follow the closed cover
    var stack = book.offsetWidth * .006;
    edgeL.style.width = (current / N) * stack + 'px';
    edgeR.style.width = ((N - current) / N) * stack + 'px';
    prevB.disabled = current === 0;
    nextB.disabled = current === N;
    restart.hidden = current !== N;
    count.textContent = current === 0 ? 'Front cover' : current === N ? 'Back cover' : 'Pages ' + (current * 2) + ' and ' + (current * 2 + 1) + ' of ' + PAGES;
  }
  function next() { if (current < N) { turn(leaves[current], true); current++; render(); } }
  function prev() { if (current > 0) { current--; turn(leaves[current], false); render(); } }
  nextB.addEventListener('click', next);
  prevB.addEventListener('click', prev);
  // "back to front cover": the closed book turns over in one motion, like flipping a real book onto its front,
  // instead of riffling back through every page. Halfway (edge-on) the pages reset to the front out of sight.
  restart.addEventListener('click', function () {
    if (current !== N || book.classList.contains('flipping-over')) return;
    function reset() {
      book.classList.add('no-turn');
      leaves.forEach(function (l) { l.classList.remove('flipped', 'turning'); });
      busy = 0; current = 0; z(); render();
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { reset(); book.getBoundingClientRect(); book.classList.remove('no-turn'); return; }
    var half = 420;
    book.classList.add('flipping-over');
    book.style.transformOrigin = '25% 50%';                  // spin around the middle of the visible back cover
    book.style.transition = 'transform ' + half + 'ms cubic-bezier(.5, 0, .75, .3)';
    book.style.transform = 'translateX(25%) rotateY(90deg)';
    setTimeout(function () {
      reset();
      book.style.transition = 'none';
      book.style.transformOrigin = '75% 50%';                // the front cover sits on the other half, same spot on screen
      book.style.transform = 'translateX(-25%) rotateY(-90deg)';
      book.getBoundingClientRect();
      book.classList.remove('no-turn');
      book.style.transition = 'transform ' + half + 'ms cubic-bezier(.25, .7, .5, 1)';
      book.style.transform = 'translateX(-25%) rotateY(0deg)';
      setTimeout(function () {
        book.style.transition = 'none'; book.style.transform = ''; book.style.transformOrigin = '';
        book.getBoundingClientRect(); book.style.transition = '';
        book.classList.remove('flipping-over');
      }, half + 30);
    }, half);
  });
  stage.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); next(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
  });
  var sx = null;
  stage.addEventListener('pointerdown', function (e) { sx = e.clientX; });
  window.addEventListener('pointerup', function (e) {
    if (sx === null) return;
    var dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 40) { swiped = Date.now(); dx < 0 ? next() : prev(); }
  });
  window.addEventListener('resize', render);
  z(); render();
})();

// ba.be.O vision panels: flip between the light and dark versions every few seconds while on screen
(function () {
  var grid = document.querySelector('.step-vision .grid');
  if (!grid || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var timer = null;
  new IntersectionObserver(function (es) {
    if (es[0].isIntersecting) { if (!timer) timer = setInterval(function () { grid.classList.toggle('swap'); }, 2000); }
    else { clearInterval(timer); timer = null; }
  }).observe(grid);
})();


// ba.be.O step titles + descriptions: each pair grows slightly as you scroll it up toward the middle of the screen
(function () {
  var notes = [].slice.call(document.querySelectorAll('.step-text'));
  if (!notes.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  function update() {
    var vh = window.innerHeight;
    notes.forEach(function (n) {
      var r = n.getBoundingClientRect();
      var t = (vh - (r.top + r.height / 2)) / (vh * .45);     // 0 at the bottom edge, 1 a bit above the middle
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      n.style.setProperty('--grow', (.86 + .14 * (1 - Math.pow(1 - t, 3))).toFixed(3));
    });
  }
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();

// case study steps and About Me: when you stop scrolling near one, it gently settles into the centre of the screen
(function () {
  var secs = [].slice.call(document.querySelectorAll('.case .case-step, .about-me'));
  if (!secs.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var timer = null, settling = false, lastY = window.scrollY;
  var ease = function (t) { return 1 - Math.pow(1 - t, 3); };
  function settle() {
    var vh = window.innerHeight, best = null, bestD = Infinity;
    secs.forEach(function (s) {
      var r = s.getBoundingClientRect();
      if (r.height > vh * .96) return;                  // too tall to centre
      var d = r.top + r.height / 2 - vh / 2;
      if (Math.abs(d) < Math.abs(bestD)) { bestD = d; best = s; }
    });
    if (!best || Math.abs(bestD) < 6 || Math.abs(bestD) > vh * .3) return;
    settling = true;
    var y = window.scrollY + bestD;
    setTimeout(function () { settling = false; }, 1100);   // safety net
    if (lenis) lenis.scrollTo(y, { duration: .9, easing: ease, onComplete: function () { settling = false; } });
    else { window.scrollTo({ top: y, behavior: 'smooth' }); setTimeout(function () { settling = false; }, 900); }
  }
  window.addEventListener('scroll', function () {
    if (settling) return;
    clearTimeout(timer);
    timer = setTimeout(settle, 160);
  }, { passive: true });
  // a fresh wheel or touch from the visitor always wins over a glide in progress
  ['wheel', 'touchstart', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, function () { if (settling) { settling = false; if (lenis) lenis.stop(), lenis.start(); } }, { passive: true });
  });
})();

// Dino learning cards: click one to bring it forward over a soft blur, click it again to flip it over,
// click outside (or Esc) to set it back down in the stack
(function () {
  var cards = [].slice.call(document.querySelectorAll('.flipcards .fcard'));
  if (!cards.length) return;
  var veil = document.createElement('div');
  veil.className = 'fc-veil';
  document.body.appendChild(veil);
  var open = null;
  function show(card) {
    var w = card.offsetWidth, h = card.offsetHeight, pr = card.offsetParent.getBoundingClientRect();
    // the card's own (untransformed) box; its translate(-50%,-50%) is already in offsetLeft's centre maths below
    var left = pr.left + card.offsetLeft - w / 2, top = pr.top + card.offsetTop - h / 2;
    var c = card.cloneNode(true);
    c.classList.add('fc-zoom');
    c.style.cssText = 'left:' + left + 'px;top:' + top + 'px;width:' + w + 'px;';
    document.body.appendChild(c);
    card.style.visibility = 'hidden';
    var s = Math.min(innerWidth * .86 / w, innerHeight * .8 / h);
    var to = 'translate(' + (innerWidth / 2 - left - w / 2) + 'px,' + (innerHeight / 2 - top - h / 2) + 'px) rotate(0deg) scale(' + s.toFixed(3) + ')';
    c.style.setProperty('--to', to);
    c.getBoundingClientRect();                       // start from the resting tilt, then glide
    requestAnimationFrame(function () { c.style.transform = to; document.body.classList.add('fc-open'); });
    c.addEventListener('click', function () { c.classList.toggle('flipped'); });
    open = { card: card, c: c };
    ['header.nav', 'main', 'footer'].forEach(function (q) { var el = document.querySelector(q); if (el) el.setAttribute('inert', ''); });
    if (window.lenis) lenis.stop();
    c.focus({ preventScroll: true });
  }
  function hide() {
    if (!open) return;
    var o = open; open = null;
    ['header.nav', 'main', 'footer'].forEach(function (q) { var el = document.querySelector(q); if (el) el.removeAttribute('inert'); });
    o.c.classList.remove('flipped');
    o.c.style.transform = '';
    document.body.classList.remove('fc-open');
    var done = function () { o.c.remove(); o.card.style.visibility = ''; o.card.focus({ preventScroll: true }); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done(); else setTimeout(done, 560);
    if (window.lenis) lenis.start();
  }
  cards.forEach(function (card) { card.addEventListener('click', function () { if (!open) show(card); }); });
  veil.addEventListener('click', hide);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
})();


// case studies: click a result image to see it larger; arrows / swipe to move through them, Esc or click outside to close
(function () {
  var figs = [].slice.call(document.querySelectorAll('.step-result figure:not(.app-ph), .illus-animal, .gf-icons img, .making-panel, .lb-extra img, .kit-spread .kit-tools, .kit-spread .kit-block'));
  if (!figs.length) return;
  var imgs = figs.map(function (f) { return f.tagName === 'IMG' ? f : f.querySelector('img'); });
  var box = document.createElement('div');
  box.className = 'lightbox';
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Larger view');
  var arrow = function (d) { return '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="' + d + '"/></svg>'; };
  box.innerHTML = '<img alt="">' +
    '<button class="lb-close" type="button" aria-label="Close">' + arrow('M5 5l14 14M19 5L5 19') + '</button>' +
    '<button class="lb-prev" type="button" aria-label="Previous image">' + arrow('M15 5l-7 7 7 7') + '</button>' +
    '<button class="lb-next" type="button" aria-label="Next image">' + arrow('M9 5l7 7-7 7') + '</button>' +
    '<span class="lb-count" aria-live="polite"></span>';
  document.body.appendChild(box);
  var big = box.querySelector('img'), count = box.querySelector('.lb-count'), at = 0, last = null;
  if (imgs.length < 2) { ['.lb-prev', '.lb-next', '.lb-count'].forEach(function (c) { box.querySelector(c).hidden = true; }); }   // a single picture needs no arrows or counter

  function show(i) {
    at = (i + imgs.length) % imgs.length;
    var src = imgs[at];
    big.classList.add('swapping');
    var pre = new Image();
    pre.onload = pre.onerror = function () { big.src = pre.src; big.alt = src.alt; big.classList.toggle('is-art', /\.svg$/i.test(pre.src)); big.classList.remove('swapping'); };
    pre.src = src.dataset.full || src.src;
    count.textContent = (at + 1) + ' / ' + imgs.length;
    count.setAttribute('aria-label', 'Image ' + (at + 1) + ' of ' + imgs.length + (src.alt ? ': ' + src.alt : ''));
  }
  // while the large view is open, the page behind it is hidden from screen readers and the keyboard
  function setInert(on) {
    ['header.nav', 'main', 'footer'].forEach(function (q) { var el = document.querySelector(q); if (el) { if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert'); } });
  }
  function open(i, byKey) {
    last = document.activeElement;
    show(i);
    box.classList.add('open');
    if (lenis) lenis.stop();
    setInert(true);
    box.querySelector('.lb-close').focus({ preventScroll: true });   // focus always moves into the dialog (screen readers activate with a click); the ring only shows for keyboard use
  }
  function close() {
    box.classList.remove('open');
    setInert(false);
    if (lenis) lenis.start();
    if (last && last.focus) last.focus({ preventScroll: true });
  }
  figs.forEach(function (f, i) {
    f.tabIndex = 0; f.setAttribute('role', 'button'); f.setAttribute('aria-label', 'View larger: ' + imgs[i].alt);
    f.addEventListener('click', function () { open(i); });
    f.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(i, true); } });
  });
  box.addEventListener('click', function (e) { if (e.target === box) close(); });
  box.querySelector('.lb-close').addEventListener('click', close);
  box.querySelector('.lb-prev').addEventListener('click', function () { show(at - 1); });
  box.querySelector('.lb-next').addEventListener('click', function () { show(at + 1); });
  document.addEventListener('keydown', function (e) {
    if (!box.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') {   // keep Tab inside the dialog
      var f = [].filter.call(box.querySelectorAll('button'), function (b) { return !b.hidden; });
      var i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
    if (e.key === 'ArrowRight') show(at + 1);
    if (e.key === 'ArrowLeft') show(at - 1);
  });
  var sx = null;
  box.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', function (e) {
    if (sx === null) return;
    var dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) > 40) show(at + (dx < 0 ? 1 : -1));
  });
})();

// About Me: moving the mouse over the section leaves a trail of photos of Mia that pop in and fade away
(function () {
  var sec = document.querySelector('.about-me');
  if (!sec || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // fixed order so the black & white shots (1, 6, 18, 19) are always spread out, never back to back (even when it loops)
  var order = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 18, 11, 12, 13, 14, 19, 15, 16, 17];
  var srcs = order.map(function (i) { return 'assets/about/trail/me-' + i + '.jpg'; });
  srcs.forEach(function (s) { var im = new Image(); im.src = s; });      // preload so they appear instantly
  var n = Math.floor(Math.random() * srcs.length), lx = null, ly = null, z = 3;
  var GAP = 85;                                                        // px of mouse travel between photos
  sec.addEventListener('mousemove', function (e) {
    var r = sec.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (lx !== null && Math.hypot(x - lx, y - ly) < GAP) return;
    lx = x; ly = y;
    var im = document.createElement('img');
    im.className = 'trail-pic'; im.alt = ''; im.src = srcs[n]; n = (n + 1) % srcs.length;
    im.style.left = x + 'px'; im.style.top = y + 'px';
    im.style.rotate = (Math.random() * 8 - 4).toFixed(1) + 'deg';
    im.style.zIndex = ++z;
    sec.appendChild(im);
    im.addEventListener('animationend', function (ev) { if (ev.animationName === 'trailOut') im.remove(); });
  });
  sec.addEventListener('mouseleave', function () { lx = ly = null; });
})();

// Connect form: checks each required answer when you leave its field (errors clear as soon as it's fixed),
// then opens an email to Mia with every answer filled in
(function () {
  var form = document.getElementById('connect-form');
  if (!form) return;
  var note = document.getElementById('connect-note');
  var filled = function (id) { return function () { return document.getElementById(id).value.trim().length > 0; }; };
  var boxes = form.querySelectorAll('input[name="Services"]');
  // every question is required except "anything else"; the "something else" box only when it's showing
  var checks = {
    'f-name': filled('f-name'),
    'f-email': function () { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(document.getElementById('f-email').value.trim()); },
    'f-location': filled('f-location'),
    'f-brand': filled('f-brand'),
    'f-about': filled('f-about'),
    'f-services': function () { return [].some.call(boxes, function (b) { return b.checked; }); },
    'f-other': function () { return document.getElementById('f-other-wrap').hidden || filled('f-other')(); },
    'f-goals': filled('f-goals'),
    'f-timeline': filled('f-timeline'),
    'f-why': filled('f-why'),
    'f-found': filled('f-found')
  };
  function target(id) { return id === 'f-services' ? boxes[0] : document.getElementById(id); }
  function check(id, show) {
    var ok = checks[id](), el = target(id), err = document.getElementById(id + '-err');
    var host = id === 'f-other' ? document.getElementById('f-other-wrap') : el.closest('.field');
    if (ok || show) {
      err.hidden = ok;
      host.classList.toggle('has-error', !ok);
      var inputs = id === 'f-services' ? [].slice.call(boxes) : [el];
      inputs.forEach(function (i) {
        i.setAttribute('aria-invalid', ok ? 'false' : 'true');
        if (!ok) i.setAttribute('aria-describedby', id + '-err'); else i.removeAttribute('aria-describedby');
      });
    }
    return ok;
  }
  Object.keys(checks).forEach(function (id) {
    if (id === 'f-services') {
      [].forEach.call(boxes, function (b) { b.addEventListener('change', function () { if (b.getAttribute('aria-invalid') === 'true') check(id, false); }); });
      return;
    }
    var input = document.getElementById(id);
    input.addEventListener('blur', function () { if (input.value) check(id, true); });
    input.addEventListener('input', function () { if (input.getAttribute('aria-invalid') === 'true') check(id, false); });
  });
  // "Something else" opens a box underneath to describe it
  var otherToggle = document.getElementById('f-other-toggle'), otherWrap = document.getElementById('f-other-wrap');
  [].forEach.call(form.querySelectorAll('input[name="Services"]'), function (r) { r.addEventListener('change', function () {
    otherWrap.hidden = !otherToggle.checked;
    otherToggle.setAttribute('aria-expanded', otherToggle.checked ? 'true' : 'false');
    if (otherToggle.checked) document.getElementById('f-other').focus();
  }); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = Object.keys(checks).filter(function (id) { return !check(id, true); });
    if (bad.length) {
      note.textContent = bad.length === 1 ? '1 answer needs attention before sending.' : bad.length + ' answers need attention before sending.';
      target(bad[0]).focus();
      return;
    }
    var lines = [], services = [];
    [].forEach.call(form.elements, function (el) {
      if (!el.name) return;
      if (el.type === 'checkbox' || el.type === 'radio') {
        if (lines.indexOf(services) < 0) lines.push(services);   // keeps the services where they sit in the form
        if (el.checked) services.push(el.value);
        return;
      }
      if (el.closest('[hidden]')) return;
      if (el.value.trim()) lines.push(el.name + ': ' + el.value.trim());
    });
    lines = lines.map(function (l) { return l === services ? (services.length ? 'Services: ' + services.join(', ') : '') : l; }).filter(Boolean);
    var name = document.getElementById('f-name').value.trim();
    location.href = 'mailto:miabowmandesign@gmail.com?subject=' + encodeURIComponent('New project inquiry from ' + name) +
      '&body=' + encodeURIComponent(lines.join('\n\n'));
    note.textContent = 'Your email app should open with everything filled in. Just press send!';
  });
})();

// Home: "Check out my recent work!" fades away as you scroll down toward the carousel (and back in on the way up)
(function () {
  var peek = document.querySelector('.hero .peek');
  if (!peek) return;
  var ticking = false;
  function update() {
    ticking = false;
    var vh = window.innerHeight, top = peek.getBoundingClientRect().top + window.scrollY;
    var startY = Math.max(0, top - vh * .78), endY = top - vh * .42;   // fades while it rises from ~78% to ~42% down the screen
    var t = endY > startY ? (window.scrollY - startY) / (endY - startY) : 0;
    t = Math.max(0, Math.min(1, t));
    peek.style.opacity = (1 - t).toFixed(3);
    peek.style.pointerEvents = t > .95 ? 'none' : '';
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
