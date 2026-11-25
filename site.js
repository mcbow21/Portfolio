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
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(start);
  setTimeout(start, 1500); // fallback if fonts are slow
})();

// "check out my recent work" / Work links: scroll so the carousel sits in the middle of the screen
(function () {
  var strip = document.getElementById('work');
  if (!strip) return;
  function centre(smooth) {
    var r = strip.getBoundingClientRect();
    var y = window.scrollY + r.top - (window.innerHeight - r.height) / 2;
    smoothTo(Math.max(0, y), !smooth);
  }
  document.querySelectorAll('a[href="#work"]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); centre(true); history.replaceState(null, '', '#work'); });
  });
  // arriving from another page via index.html#work
  if (location.hash === '#work') window.addEventListener('load', function () { setTimeout(function () { centre(false); }, 50); });
})();

// Typewriter on the last word of "Where design meets ___."
(function () {
  var el = document.querySelector('.typed');
  if (!el) return;
  var caret = document.querySelector('.caret');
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
  // start once the heading has swiped in
  var sec = el.closest('[data-reveal]');
  var mo = new MutationObserver(function () {
    if (sec.classList.contains('is-in')) { mo.disconnect(); setTimeout(loop, 800); }
  });
  if (sec.classList.contains('is-in')) setTimeout(loop, 800);
  else mo.observe(sec, { attributes: true, attributeFilter: ['class'] });
})();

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
  strip.addEventListener('mouseenter', function () { target = SLOW; });
  strip.addEventListener('mouseleave', function () { target = BASE; });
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
  var CLICKABLE = 'a, button, [role="button"], .steps li, .skill-list li, .mock, .polaroid';
  window.addEventListener('mousemove', function (e) {
    x = e.clientX; y = e.clientY;
    if (!dot.classList.contains('on')) { cx = x; cy = y; dot.classList.add('on'); }
  }, { passive: true });
  document.addEventListener('mouseover', function (e) {
    var t = e.target;
    dot.classList.toggle('big', !!(t.closest && t.closest(CLICKABLE)));
    dot.classList.toggle('light', !!(t.closest && t.closest('.services, .footer')));
  });
  document.addEventListener('mouseleave', function () { dot.classList.remove('on'); });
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

// About page: after it loads, gently glide down so the first block
// (Meet the Designer, the name/specialty/age card and the polaroid) sits centred on screen
(function () {
  var polaroid = document.querySelector('.about-top .polaroid');
  if (!polaroid || location.hash) return;
  window.addEventListener('load', function () {
    setTimeout(function () {
      if (window.scrollY > 10) return;                       // they've already started scrolling
      // centre on the polaroid's resting position (layout box, so its drop-in animation doesn't skew it)
      var box = document.querySelector('.about-top').getBoundingClientRect();
      var mid = window.scrollY + box.top + polaroid.offsetTop + polaroid.offsetHeight / 2;
      var y = mid - window.innerHeight / 2;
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
