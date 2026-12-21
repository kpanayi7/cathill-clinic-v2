/*! AMP motion kit v1.4.1 · AMP London Group
    Needs GSAP 3.15 core (SplitText and DrawSVGPlugin optional), loaded before this file.
    Labels: data-motion="rise|lines|letters|focus|draw|unveil|count|wash|steps|nudge|sequence|gallery",
    data-motion-stagger, data-motion-step, data-motion-gap, data-motion-delay, data-from,
    data-draw-to, and data-motion-header on the site header.
    Mouse-only extras (fine pointer, motion allowed): data-motion-magnet on a button,
    data-motion-spotlight on a row of cards. They only run while the mouse moves.
    Tap extras (every device, motion allowed): data-motion-menu on a phone menu panel,
    data-motion-accordion on <details> rows. They only run for a moment after a tap.
    Idle cost is zero by design: triggers use IntersectionObserver (no scroll polling),
    nothing loops, and GSAP's ticker sleeps once the entrances have played.
    GSAP: standard "no charge" licence, https://gsap.com/standard-license */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var api = (window.AMPMotion = { version: '1.4.1', ready: false, init: init, refresh: function () {} });

  function all(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function kids(el) { return Array.prototype.slice.call(el.children); }
  function num(el, attr, fallback) { var v = parseFloat(el.getAttribute(attr)); return isNaN(v) ? fallback : v; }

  // Entrance finished: hand the element back to its own CSS.
  function done(el, props) {
    el.classList.add('is-in');
    gsap.set(el, { clearProps: props || 'opacity,transform,clipPath' });
  }

  // ---------- triggers ----------
  // watch(els, line, fn): call fn(batch) once for elements whose top has crossed `line`
  // (a fraction of the viewport height, e.g. 0.88). Elements already on screen fire at
  // load; elements that can never reach the line (end of the page) fire when the page
  // bottom comes into view. Built on IntersectionObserver: no work while idle.
  var pending = [];
  function watch(els, line, fn) {
    if (!els.length) return;
    var left = els.slice();
    var io = new IntersectionObserver(function (entries) {
      var batch = [];
      entries.forEach(function (e) {
        if (e.isIntersecting && left.indexOf(e.target) > -1) { batch.push(e.target); left.splice(left.indexOf(e.target), 1); io.unobserve(e.target); }
      });
      if (batch.length) fn(batch);
      if (!left.length) io.disconnect();
    }, { rootMargin: '0px 0px -' + Math.round((1 - line) * 100) + '% 0px', threshold: 0 });
    els.forEach(function (el) { io.observe(el); });
    pending.push(function () { if (left.length) { var rest = left.splice(0); rest.forEach(function (el) { io.unobserve(el); }); io.disconnect(); fn(rest); } });
  }
  function pageEnd() {
    var marker = document.createElement('div');
    marker.setAttribute('aria-hidden', 'true');
    marker.style.cssText = 'height:1px;margin-top:-1px;pointer-events:none';
    document.body.appendChild(marker);
    var io = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { io.disconnect(); pending.splice(0).forEach(function (f) { f(); }); }
    });
    io.observe(marker);
  }

  // trigger(el, line, play): like watch for one element, except that a step of a
  // sequence does not watch for itself: the sequence calls its play() in turn.
  // `target` is what to watch when it differs from el (an SVG part watches its svg).
  function trigger(el, line, play, target) {
    if (el._ampSeq) { el._ampPlay = play; return; }
    watch([target || el], line, play);
  }

  // ---------- header shrink (runs even with reduced motion: it's layout, not animation) ----------
  function header() {
    var h = document.querySelector('[data-motion-header]');
    if (!h) return;
    var on = null;
    var update = function () {
      var s = window.scrollY > 24;
      if (s !== on) { on = s; h.classList.toggle('is-scrolled', s); }
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  // ---------- rise ----------
  function show(targets) {
    return gsap.to(targets, {
      opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', overwrite: true,
      stagger: { each: 0.08, onComplete: function () { done(this.targets()[0]); } }
    });
  }
  function rise() {
    var singles = all('[data-motion="rise"]:not([data-motion-stagger])');
    singles.filter(function (el) { return el._ampSeq; }).forEach(function (el) { el._ampPlay = function () { show([el]); }; });
    watch(singles.filter(function (el) { return !el._ampSeq; }), 0.88, show);
    all('[data-motion="rise"][data-motion-stagger]').forEach(function (group) {
      trigger(group, 0.88, function () { group.classList.add('is-in'); show(kids(group)); });
    });
  }

  // ---------- unveil ----------
  function unveil() {
    all('[data-motion="unveil"]').forEach(function (el) {
      trigger(el, 0.88, function () {
        if (el.hasAttribute('data-motion-stagger')) el.classList.add('is-in');
        gsap.fromTo(el.hasAttribute('data-motion-stagger') ? kids(el) : [el],
          { opacity: 0, y: 12, clipPath: 'inset(10% 4% 10% 4% round 16px)' },
          { opacity: 1, y: 0, clipPath: 'inset(0% 0% 0% 0% round 16px)', duration: 0.9, ease: 'power3.out', overwrite: true,
            stagger: { each: 0.12, onComplete: function () { done(this.targets()[0]); } } });
      });
    });
  }

  // ---------- lines (headings) ----------
  function lines() {
    all('[data-motion="lines"]').forEach(function (el) {
      if (!window.SplitText) { done(el); return; }
      SplitText.create(el, {
        type: 'lines', mask: 'lines', linesClass: 'amp-line', autoSplit: true,
        // autoSplit re-splits when a webfont arrives or the width changes. A re-split
        // after the entrance has started must not hide the fresh lines again.
        onSplit: function (self) {
          el._ampLines = self.lines;
          if (el._ampTween || el.classList.contains('is-in')) {
            if (el._ampTween) el._ampTween.kill();
            gsap.set(self.lines, { yPercent: 0 });
            done(el, 'opacity');
            return;
          }
          gsap.set(self.lines, { yPercent: 110 });
          gsap.set(el, { opacity: 1 });
        }
      });
      trigger(el, 0.92, function () {
        if (!el._ampLines) { done(el, 'opacity'); return; }
        el._ampTween = gsap.to(el._ampLines, { yPercent: 0, duration: 0.9, stagger: 0.1, ease: 'expo.out', onComplete: function () { done(el, 'opacity'); } });
      });
    });
  }

  // Split el for an entrance while keeping it readable. The split pieces are hidden from
  // screen readers and a plain copy is read instead, placed INSIDE el (visually hidden), so a
  // heading stays a named heading and sibling selectors like "h2 + p" are untouched.
  // An aria-label is not enough: it is ignored on a <p> or <span>, and split letters read
  // one by one. restore() undoes the split, which also drops the copy.
  function splitReadable(el, opts) {
    var clone = el.cloneNode(true);
    all('br', clone).forEach(function (br) { br.parentNode.replaceChild(document.createTextNode(' '), br); });
    var text = clone.textContent.replace(/\s+/g, ' ').trim();
    opts.aria = 'none';
    var split = SplitText.create(el, opts);
    split.words.forEach(function (w) { w.setAttribute('aria-hidden', 'true'); });
    var copy = document.createElement('span');
    copy.className = 'amp-sr';
    copy.textContent = text;
    el.appendChild(copy);
    return { split: split, restore: function () { split.revert(); if (copy.parentNode) copy.parentNode.removeChild(copy); } };
  }

  // ---------- letters (a wordmark or short name, letter by letter) ----------
  // The whole word set takes under ~1.1s however long the name is. The split is
  // undone afterwards, so the finished element is the site's own markup again.
  function letters() {
    all('[data-motion="letters"]').forEach(function (el) {
      if (!window.SplitText) { done(el, 'opacity'); return; }
      // words keep each word on one line; chars are what animate.
      var sr = splitReadable(el, { type: 'words,chars', wordsClass: 'amp-word', charsClass: 'amp-char' });
      var chars = sr.split.chars, restore = sr.restore;
      if (!chars.length) { restore(); done(el, 'opacity'); return; }
      gsap.set(chars, { opacity: 0, yPercent: 45 });
      gsap.set(el, { opacity: 1 });
      trigger(el, 0.92, function () {
        var each = Math.min(0.045, 0.55 / Math.max(chars.length - 1, 1));
        gsap.to(chars, {
          opacity: 1, yPercent: 0, duration: 0.55, ease: 'power3.out', stagger: each,
          delay: num(el, 'data-motion-delay', 0),
          onComplete: function () { restore(); done(el, 'opacity'); }
        });
      });
    });
  }

  // ---------- focus (a heading comes into focus word by word) ----------
  // Each word starts soft and faint and sharpens in turn. Like letters, the split is
  // undone afterwards and screen readers read a plain copy while it is split.
  // The blur is a filter, so keep it to short headings (a few words), not paragraphs.
  function focus() {
    all('[data-motion="focus"]').forEach(function (el) {
      if (!window.SplitText) { done(el, 'opacity'); return; }
      var sr = splitReadable(el, { type: 'words', wordsClass: 'amp-word' });
      var words = sr.split.words, restore = sr.restore;
      if (!words.length) { restore(); done(el, 'opacity'); return; }
      gsap.set(words, { opacity: 0, filter: 'blur(8px)', yPercent: 25 });
      gsap.set(el, { opacity: 1 });
      trigger(el, 0.92, function () {
        gsap.to(words, {
          opacity: 1, filter: 'blur(0px)', yPercent: 0, duration: 0.9, ease: 'power2.out',
          stagger: Math.min(0.09, 0.6 / Math.max(words.length - 1, 1)),
          delay: num(el, 'data-motion-delay', 0),
          onComplete: function () { restore(); done(el, 'opacity'); }
        });
      });
    });
  }

  // ---------- draw (SVG strokes) ----------
  function draw() {
    var shapes = 'path,circle,line,polyline,polygon,rect,ellipse';
    all('[data-motion="draw"]').forEach(function (el) {
      if (!window.DrawSVGPlugin) { done(el); return; }
      var parts = el.matches(shapes) ? [el] : all(shapes, el);
      var to = el.getAttribute('data-draw-to') || '100%';
      gsap.set(parts, { drawSVG: '0% 0%' });
      gsap.set(el, { opacity: 1 });
      trigger(el, 0.88, function () {
        gsap.to(parts, {
          drawSVG: '0% ' + to, duration: el.matches(shapes) ? 1.3 : 1.5, ease: 'power2.inOut', stagger: 0.12,
          delay: num(el, 'data-motion-delay', 0),
          onComplete: function () { done(el, 'opacity'); }
        });
      }, el.ownerSVGElement || el);
    });
  }

  // ---------- count ----------
  function count() {
    all('[data-motion="count"]').forEach(function (el) {
      var final = el.textContent;
      var match = final.match(/[\d.,]+/);
      if (!match) return;
      var to = parseFloat(match[0].replace(/,/g, ''));
      var box = { v: num(el, 'data-from', 0) };
      var paint = function () { el.textContent = final.replace(match[0], String(Math.round(box.v))); };
      paint();
      trigger(el, 0.88, function () {
        gsap.to(box, { v: to, duration: 1.4, ease: 'power2.out', onUpdate: paint,
          onComplete: function () { el.textContent = final; el.classList.add('is-in'); } });
      });
    });
  }

  // ---------- wash: one slow drift as the section arrives, then it rests ----------
  function wash() {
    var hosts = all('[data-motion="wash"]');
    hosts.forEach(function (el) {
      if (el.querySelector(':scope > .amp-wash')) return;
      var layer = document.createElement('div');
      layer.className = 'amp-wash';
      layer.setAttribute('aria-hidden', 'true');
      layer.appendChild(document.createElement('i'));
      layer.appendChild(document.createElement('i'));
      el.insertBefore(layer, el.firstChild);
    });
    watch(hosts, 0.95, function (batch) { batch.forEach(function (el) { el.classList.add('is-washing'); }); });
  }

  // ---------- steps ----------
  function steps() {
    all('[data-motion="steps"]').forEach(function (el) {
      var items = kids(el);
      if (window.innerWidth < 700) {
        items.forEach(function (i) { i.classList.add('is-lit'); });
        gsap.set(items, { opacity: 0, y: 16 });
        watch([el], 0.88, function () {
          gsap.to(items, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.08, clearProps: 'opacity,transform' });
        });
        return;
      }
      watch(items, 0.62, function (batch) { batch.forEach(function (item) { item.classList.add('is-lit'); }); });
    });
  }

  // ---------- nudge ----------
  function nudge() {
    all('[data-motion="nudge"]').forEach(function (el) {
      watch([el], 0.95, function () { gsap.delayedCall(num(el, 'data-motion-delay', 3.5), function () { el.classList.add('amp-nudge'); }); });
    });
  }

  // ---------- sequence: one opening moment, played in order ----------
  // <… data-motion="sequence" data-motion-gap="0.18"> wraps the steps; each step carries
  // data-motion-step. A number sets its slot (equal numbers start together); a step with
  // no number takes the slot after the one before it. A step keeps its own effect
  // (letters, lines, rise, unveil, draw, count, gallery); a step with no effect rises.
  // A step that is still off screen when its turn comes plays when scrolled to instead.
  // Marking runs before the effects so they hand their play() to the sequence.
  function markSequences() {
    all('[data-motion="sequence"]').forEach(function (seq) {
      var slot = 0;
      seq._ampSteps = all('[data-motion-step]', seq)
        .filter(function (el) { return el.parentElement.closest('[data-motion="sequence"]') === seq; }) // nearest sequence owns a step
        .map(function (el, i) {
          var n = parseFloat(el.getAttribute('data-motion-step'));
          slot = isNaN(n) ? (i ? slot + 1 : 0) : n;
          el._ampSeq = seq;
          return { el: el, slot: slot, i: i };
        })
        .sort(function (a, b) { return a.slot - b.slot || a.i - b.i; });
    });
  }
  function sequences() {
    all('[data-motion="sequence"]').forEach(function (seq) {
      var list = seq._ampSteps || [];
      var gap = num(seq, 'data-motion-gap', 0.18);
      // a sequence can itself be a step of an outer sequence: then it waits for its turn
      trigger(seq, 0.95, function () {
        seq.classList.add('is-in');
        var rank = -1, last = null;
        list.forEach(function (s) {
          var el = s.el;
          var play = el._ampPlay || (el.hasAttribute('data-motion') ? null : function () { show([el]); });
          // steps that don't take part (wash, steps, nudge, or an effect whose plugin is
          // missing) keep their own trigger and leave no gap in the timing
          if (!play) return;
          if (s.slot !== last) { rank++; last = s.slot; }
          // letters and draw read data-motion-delay themselves; other steps get it added here
          var extra = /^(letters|draw)$/.test(el.getAttribute('data-motion') || '') ? 0 : num(el, 'data-motion-delay', 0);
          gsap.delayedCall(rank * gap + extra, function () {
            // a step still below the first screen when its turn comes (a phone layout)
            // waits to be scrolled into view instead of playing where no one sees it
            if (el.getBoundingClientRect().top >= window.innerHeight) watch([el], 1, play);
            else play();
          });
        });
      });
    });
  }

  // ---------- gallery: a row of photos you swipe, drag or step through ----------
  // The row is native horizontal scrolling with snap points, so touch, trackpad and
  // keyboard work without the kit. The kit adds mouse dragging and Previous/Next
  // buttons (dragging must never be the only way: WCAG 2.5.7). Runs with reduced
  // motion too, like the header: it's a control, not an animation.
  var galleryCount = 0;
  function galleries() {
    all('[data-motion="gallery"]').forEach(function (g) {
      if (g._ampGallery) return;
      g._ampGallery = true;
      if (!g.id) g.id = 'amp-gallery-' + (++galleryCount);
      if (!g.hasAttribute('tabindex')) g.tabIndex = 0;
      if (!g.hasAttribute('role')) g.setAttribute('role', 'region');
      if (!g.hasAttribute('aria-label') && !g.hasAttribute('aria-labelledby')) g.setAttribute('aria-label', 'Gallery');

      var nav = document.createElement('div');
      nav.className = 'amp-gallery-nav';
      var chevron = function (d) { return '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'; };
      var button = function (label, d, dir) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'amp-gallery-btn';
        b.setAttribute('aria-label', label);
        b.setAttribute('aria-controls', g.id);
        b.innerHTML = chevron(d);
        b.addEventListener('click', function () { go(dir); });
        nav.appendChild(b);
        return b;
      };
      var prev = button('Previous', 'M15 5l-7 7 7 7', -1);
      var next = button('Next', 'M9 5l7 7-7 7', 1);
      g.parentNode.insertBefore(nav, g.nextSibling);

      var items = function () { return kids(g); };
      var padLeft = function () { return parseFloat(getComputedStyle(g).scrollPaddingLeft) || 0; };
      // the item whose left edge is nearest the row's start (after scroll padding)
      var nearest = function () {
        var start = g.getBoundingClientRect().left + padLeft(), best = 0, bestD = Infinity;
        items().forEach(function (it, i) { var d = Math.abs(it.getBoundingClientRect().left - start); if (d < bestD) { bestD = d; best = i; } });
        return best;
      };
      var offsetOf = function (it) { return g.scrollLeft + it.getBoundingClientRect().left - g.getBoundingClientRect().left - padLeft(); };
      // a second press while the row is still gliding steps on from where the first was
      // heading, not from wherever the glide has got to
      var aim = null, aimTimer = 0;
      var settle = function () { aim = null; clearTimeout(aimTimer); };
      if ('onscrollend' in window) g.addEventListener('scrollend', settle);
      function go(dir) {
        var list = items(), from = aim === null ? nearest() : aim;
        var i = Math.max(0, Math.min(list.length - 1, from + dir));
        if (!list[i]) return;
        aim = i;
        clearTimeout(aimTimer);
        aimTimer = setTimeout(settle, 900);
        g.scrollTo({ left: offsetOf(list[i]), behavior: reduce ? 'auto' : 'smooth' });
      }
      var queued = false;
      function update() {
        queued = false;
        var max = g.scrollWidth - g.clientWidth;
        nav.hidden = max <= 2;
        // aria-disabled, not disabled: a disabled button drops keyboard focus to <body>
        prev.setAttribute('aria-disabled', String(g.scrollLeft <= 2));
        next.setAttribute('aria-disabled', String(g.scrollLeft >= max - 2));
      }
      var later = function () { if (!queued) { queued = true; requestAnimationFrame(update); } };
      g.addEventListener('scroll', later, { passive: true });
      window.addEventListener('resize', later);
      if ('ResizeObserver' in window) new ResizeObserver(later).observe(g);
      update();
      g._ampUpdate = later;

      // mouse dragging (touch and pen already scroll natively)
      var down = null, moved = false, releaseTimer = 0;
      var release = function () { clearTimeout(releaseTimer); g.removeEventListener('scrollend', release); g.classList.remove('is-dragging'); };
      g.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        down = { x: e.clientX, left: g.scrollLeft, id: e.pointerId };
        moved = false;
      });
      g.addEventListener('pointermove', function (e) {
        if (!down || e.pointerId !== down.id) return;
        // the button was let go somewhere we didn't hear about (outside the row, a menu)
        if (!(e.buttons & 1)) { end(); return; }
        var dx = e.clientX - down.x;
        if (!moved && Math.abs(dx) > 5) {
          moved = true;
          // a quick second drag must not be cut short by the first one's landing
          clearTimeout(releaseTimer);
          g.removeEventListener('scrollend', release);
          settle();
          g.classList.add('is-dragging');
          try { g.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
        }
        if (moved) { g.scrollLeft = down.left - dx; e.preventDefault(); }
      });
      var end = function () {
        if (!down) return;
        down = null;
        if (!moved) return;
        // land on the nearest photo, then hand snapping back to CSS
        var target = items()[nearest()];
        if (target) {
          g.scrollTo({ left: offsetOf(target), behavior: reduce ? 'auto' : 'smooth' });
          if ('onscrollend' in window) g.addEventListener('scrollend', release);
          releaseTimer = setTimeout(release, 600);
        } else release();
      };
      g.addEventListener('pointerup', end);
      g.addEventListener('pointercancel', end);
      g.addEventListener('lostpointercapture', end);
      window.addEventListener('pointerup', end);
      // a drag is not a click on the photo or link underneath
      g.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
      g.addEventListener('dragstart', function (e) { e.preventDefault(); });
    });
  }
  function galleryIn() {
    all('[data-motion="gallery"]').forEach(function (g) {
      trigger(g, 0.9, function () {
        var list = kids(g);
        gsap.fromTo(list, { opacity: 0, x: 24 }, {
          opacity: 1, x: 0, duration: 0.7, ease: 'power3.out', stagger: Math.min(0.08, 0.5 / Math.max(list.length, 1)),
          onComplete: function () { g.classList.add('is-in'); gsap.set(list, { clearProps: 'opacity,transform' }); if (g._ampUpdate) g._ampUpdate(); }
        });
      });
    });
  }

  // ---------- mouse-only extras: magnet and spotlight ----------
  // Only for a real mouse (fine pointer that can hover) and only when motion is allowed.
  // Nothing runs until the mouse moves over the element, and nothing runs after it stops.
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  // Read live, so turning on "reduce motion" with the page open stops both at once.
  var reduceNow = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  // magnet: <a data-motion-magnet> (optional value = pull, 0.1–0.6, default 0.3).
  // The button leans toward the mouse, at most 12px, and springs back when it leaves.
  // It owns the CSS `translate` property (separate from `transform`), so a hover lift written
  // with `transform` and the nudge ring still work. While the button's own entrance is still
  // playing it stays put: GSAP folds `translate` into the entrance's transform until then.
  function magnets() {
    all('[data-motion-magnet]').forEach(function (el) {
      if (el._ampMagnet) return;
      el._ampMagnet = true;
      var pull = Math.min(0.6, Math.max(0.1, num(el, 'data-motion-magnet', 0.3)));
      var cap = 12;
      el.classList.add('amp-magnet');
      // translate does nothing on an inline box
      if (getComputedStyle(el).display === 'inline') el.style.display = 'inline-block';
      var m = el.getAttribute('data-motion');
      var parent = el.parentElement;
      var entrance = el.hasAttribute('data-motion-step') || (m && !/^(nudge|wash|steps)$/.test(m)) ||
        !!(parent && parent.hasAttribute('data-motion-stagger'));
      el.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse' || reduceNow.matches) return;
        if (entrance && !el.classList.contains('is-in')) return;
        var r = el.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) * pull;
        var dy = (e.clientY - (r.top + r.height / 2)) * pull;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d > cap) { dx *= cap / d; dy *= cap / d; }
        gsap.to(el, { '--amp-mx': dx + 'px', '--amp-my': dy + 'px', duration: 0.35, ease: 'power3.out', overwrite: 'auto' });
      });
      el.addEventListener('pointerleave', function (e) {
        if (e.pointerType !== 'mouse') return;
        gsap.to(el, { '--amp-mx': '0px', '--amp-my': '0px', duration: 0.7, ease: 'elastic.out(1, 0.45)', overwrite: 'auto' });
      });
    });
  }

  // spotlight: <div data-motion-spotlight> around a row of cards. A soft light follows the
  // mouse and lights up the edges of the cards near it. Each card gets .amp-spot and its
  // ::before draws the light (a static card is made position: relative for it). The host
  // gets .amp-spot-on while the mouse is over it; while it is, a scroll repaints the light
  // so it stays under a still mouse. Nothing is listening once the mouse has left.
  // Colour --spotlight (default a soft grey), size --spotlight-size (default 260px).
  function spotlights() {
    all('[data-motion-spotlight]').forEach(function (host) {
      if (host._ampSpot) return;
      host._ampSpot = true;
      var cards = kids(host);
      cards.forEach(function (c) {
        c.classList.add('amp-spot');
        if (getComputedStyle(c).position === 'static') c.style.position = 'relative';
      });
      var frame = 0, x = 0, y = 0;
      var paint = function () {
        frame = 0;
        // a scroll can carry the row away from a still mouse without a pointerleave
        var hr = host.getBoundingClientRect();
        if (x < hr.left || x > hr.right || y < hr.top || y > hr.bottom) { off(); return; }
        cards.forEach(function (c) {
          var r = c.getBoundingClientRect();
          c.style.setProperty('--amp-sx', (x - r.left) + 'px');
          c.style.setProperty('--amp-sy', (y - r.top) + 'px');
        });
      };
      var on = false;
      var schedule = function () { if (!frame) frame = requestAnimationFrame(paint); };
      var off = function () {
        if (!on) return;
        on = false;
        host.classList.remove('amp-spot-on');
        window.removeEventListener('scroll', schedule, true);
        if (frame) { cancelAnimationFrame(frame); frame = 0; }
      };
      host.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        if (reduceNow.matches) { off(); return; }
        x = e.clientX; y = e.clientY;
        if (!on) {
          on = true;
          host.classList.add('amp-spot-on');
          window.addEventListener('scroll', schedule, { passive: true, capture: true });
        }
        schedule();
      });
      host.addEventListener('pointerleave', off);
    });
  }

  // ---------- tap extras: menu and accordion (phones, tablets and mouse alike) ----------
  // Both answer a tap and then stop; nothing runs between taps.

  // menu: <nav data-motion-menu> on a phone menu panel. The site's own script still opens
  // and closes it by adding a class (default is-open; name a different one as the value).
  // When the class arrives, the panel drops in and its links arrive one after another.
  // Closing stays instant: the visitor is on their way somewhere.
  function menus() {
    all('[data-motion-menu]').forEach(function (nav) {
      if (nav._ampMenu || !window.MutationObserver) return;
      nav._ampMenu = true;
      var cls = nav.getAttribute('data-motion-menu') || 'is-open';
      var was = nav.classList.contains(cls);
      var tl = null;
      var clear = function () {
        if (tl) { tl.kill(); tl = null; }
        gsap.set([nav].concat(kids(nav)), { clearProps: 'opacity,transform' });
      };
      new MutationObserver(function () {
        var now = nav.classList.contains(cls);
        if (now === was) return;
        was = now;
        clear();
        if (!now || reduceNow.matches) return;
        var links = kids(nav);
        tl = gsap.timeline({ onComplete: clear });
        tl.fromTo(nav, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out' })
          .fromTo(links, { opacity: 0, y: 10 }, {
            opacity: 1, y: 0, duration: 0.4, ease: 'power3.out',
            stagger: Math.min(0.05, 0.3 / Math.max(links.length, 1))
          }, 0.06);
      }).observe(nav, { attributes: true, attributeFilter: ['class'] });
    });
  }

  // accordion: data-motion-accordion on a <details>, or on a box of them (an FAQ).
  // Answers glide open and shut instead of jumping, and the rows below move smoothly.
  // It is still the browser's own <details>: keyboard, screen readers and find-in-page
  // work as normal. Rows with a name="" (open-one-at-a-time groups) are left native.
  // This is the kit's one height animation: layout changes for ~0.4s, and only on a tap.
  function accordions() {
    all('[data-motion-accordion]').forEach(function (host) {
      var rows = host.tagName === 'DETAILS' ? [host] : all('details', host);
      rows.forEach(function (d) {
        if (d._ampAcc || d.hasAttribute('name')) return;
        var summary = kids(d).filter(function (c) { return c.tagName === 'SUMMARY'; })[0];
        if (!summary) return;
        d._ampAcc = true;
        var tween = null, fade = null, want = d.open;
        var body = function () { return kids(d).filter(function (c) { return c !== summary; }); };
        var finish = function () {
          tween = fade = null;
          d.classList.remove('amp-acc-moving', 'amp-acc-closing');
          gsap.set(d, { clearProps: 'height' });
          gsap.set(body(), { clearProps: 'opacity,transform' });
        };
        summary.addEventListener('click', function (e) {
          if (reduceNow.matches) return;
          e.preventDefault();
          want = tween ? !want : !d.open;
          var wasShut = !d.open;
          var from = d.offsetHeight;
          // only this row's own tweens: a nested <details> keeps its own animation
          if (tween) tween.kill();
          if (fade) fade.kill();
          // measure the real end height natively, in the same frame (no paint in between),
          // so summary margins, padding and borders are all counted
          d.classList.remove('amp-acc-moving', 'amp-acc-closing');
          d.style.height = '';
          d.open = want;
          var to = d.offsetHeight;
          d.open = true;
          d.classList.add('amp-acc-moving');
          // a site's open/closed indicator can turn as the close starts:
          // style it with details[open]:not(.amp-acc-closing)
          if (!want) d.classList.add('amp-acc-closing');
          d.style.height = from + 'px';
          if (want) {
            fade = wasShut
              ? gsap.fromTo(body(), { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.35, delay: 0.05, ease: 'power2.out' })
              : gsap.to(body(), { opacity: 1, y: 0, duration: 0.2 });
            tween = gsap.fromTo(d, { height: from }, { height: to, duration: 0.42, ease: 'power3.out', onComplete: finish });
          } else {
            fade = gsap.to(body(), { opacity: 0, duration: 0.18 });
            tween = gsap.fromTo(d, { height: from }, {
              height: to, duration: 0.32, ease: 'power2.inOut',
              onComplete: function () { d.open = false; finish(); }
            });
          }
        });
      });
    });
  }

  function init() {
    if (api.ready) return;
    header();
    galleries();
    var gaveUp = root.hasAttribute('data-amp-gaveup');
    if (reduce || gaveUp || !window.gsap || !('IntersectionObserver' in window)) {
      root.classList.remove('amp-motion');
      api.ready = true;
      return;
    }
    var plugins = [window.SplitText, window.DrawSVGPlugin].filter(Boolean);
    if (plugins.length) gsap.registerPlugin.apply(gsap, plugins);
    root.classList.add('amp-motion');
    markSequences();
    wash(); lines(); letters(); focus(); draw(); unveil(); rise(); count(); steps(); nudge(); galleryIn();
    sequences();
    if (finePointer) { magnets(); spotlights(); }
    menus(); accordions();
    pageEnd();
    api.ready = true;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
