/* AM Automotive — Our Promise logo carousel + word reveal.
   Plain JS, no libraries. Scoped to the .promise-band section only. */
(function () {
  "use strict";

  var section = document.querySelector(".promise-band");
  if (!section) return;

  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------ */
  /* Word reveal: words go dim grey -> white, left to right, ~3s, once. */
  /* ------------------------------------------------------------------ */
  var promiseText = document.getElementById("promise-text");
  if (promiseText) {
    var fullText = promiseText.textContent.trim().replace(/\s+/g, " ");
    var words = fullText.split(" ");

    // Screen readers get the paragraph once, as plain text.
    var srText = document.createElement("span");
    srText.className = "promise-visually-hidden";
    srText.textContent = fullText;

    // The animated word spans are hidden from screen readers.
    var visual = document.createElement("span");
    visual.setAttribute("aria-hidden", "true");
    words.forEach(function (word, i) {
      var span = document.createElement("span");
      span.className = "promise-word";
      span.textContent = word;
      // Stagger so the last word turns white at about 3 seconds.
      span.style.transitionDelay = (words.length > 1 ? (i / (words.length - 1)) * 2.65 : 0).toFixed(3) + "s";
      visual.appendChild(span);
      if (i < words.length - 1) visual.appendChild(document.createTextNode(" "));
    });

    promiseText.textContent = "";
    promiseText.appendChild(srText);
    promiseText.appendChild(visual);

    if (reducedMotion || !("IntersectionObserver" in window)) {
      promiseText.classList.add("is-revealed");
    } else {
      var textObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            promiseText.classList.add("is-revealed");
            textObserver.disconnect(); // play once, then stay white
          }
        });
      }, { threshold: 0.35 });
      textObserver.observe(promiseText);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Logo carousel: slide one step left every 2.2s, 0.9s ease, loop.    */
  /* Clicking (or Enter/Space on) a surrounding brand centres it and    */
  /* pauses auto movement for 6 seconds.                                */
  /* ------------------------------------------------------------------ */
  var viewport = section.querySelector(".logo-carousel-viewport");
  var track = document.getElementById("logo-carousel-track");
  if (!viewport || !track) return;

  var originals = Array.prototype.slice.call(track.children);
  var setSize = originals.length;
  if (!setSize) return;

  // Repeat the set so wide screens stay filled and the loop is seamless.
  // Duplicates are aria-hidden, not focusable, with empty alt: each brand
  // is read once. They stay clickable, since the visible side tiles are
  // usually duplicates.
  var SETS = 5;
  for (var s = 1; s < SETS; s++) {
    originals.forEach(function (tile) {
      var clone = tile.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      clone.removeAttribute("aria-label");
      clone.tabIndex = -1;
      var img = clone.querySelector("img");
      if (img) img.alt = "";
      track.appendChild(clone);
    });
  }
  var tiles = Array.prototype.slice.call(track.children);

  // Start centred on BMW in the middle set, leaving room either side.
  var startIndex = setSize * 2 + 2;
  var index = startIndex;
  var pauseUntil = 0;
  var normaliseTimer = null;

  function tileStep() {
    var tile = tiles[0];
    var gap = parseFloat(window.getComputedStyle(track).columnGap) || 0;
    return tile.offsetWidth + gap;
  }

  function render(animate, distance) {
    var step = tileStep();
    var tileWidth = tiles[0].offsetWidth;
    var x = viewport.clientWidth / 2 - (index * step + tileWidth / 2);
    // Longer jumps (clicking a far brand) get a little more time so the
    // movement stays smooth instead of spinning.
    var duration = animate ? Math.min(0.9 + Math.max(0, (distance || 1) - 1) * 0.3, 1.8) : 0;
    if (!animate) track.classList.add("no-transition");
    track.style.transitionDuration = duration + "s";
    track.style.transform = "translateX(" + x + "px)";
    tiles.forEach(function (tile, i) {
      var d = Math.abs(i - index);
      var scale = d === 0 ? 1.5 : d === 1 ? 1 : d === 2 ? 0.88 : d === 3 ? 0.8 : 0.74;
      var opacity = d === 0 ? 1 : d === 1 ? 0.8 : d === 2 ? 0.55 : d === 3 ? 0.35 : 0.18;
      tile.style.transitionDuration = duration + "s";
      tile.style.transform = "scale(" + scale + ")";
      tile.style.opacity = String(opacity);
    });
    if (!animate) {
      void track.offsetWidth; // flush styles before transitions return
      track.classList.remove("no-transition");
    }
    return duration;
  }

  // After a move, shift the centre back into the middle set with no
  // transition. The logos are identical, so there is no visible jump.
  function scheduleNormalise(duration) {
    window.clearTimeout(normaliseTimer);
    normaliseTimer = window.setTimeout(function () {
      var shifted = false;
      while (index >= startIndex + setSize) { index -= setSize; shifted = true; }
      while (index < startIndex) { index += setSize; shifted = true; }
      if (shifted) render(false);
    }, duration * 1000 + 30);
  }

  function goTo(newIndex) {
    var distance = Math.abs(newIndex - index);
    if (!distance) return;
    index = newIndex;
    var duration = render(!reducedMotion, distance);
    scheduleNormalise(duration);
  }

  // Click / Enter / Space on a tile (buttons fire click for keyboard).
  // Pick the copy of that brand nearest the current centre, so selecting
  // a brand near either edge never spins the long way round.
  track.addEventListener("click", function (event) {
    var tile = event.target;
    while (tile && tile !== track && tiles.indexOf(tile) === -1) tile = tile.parentNode;
    if (!tile || tile === track) return;
    pauseUntil = Date.now() + 6000; // hold still, then auto movement resumes
    var brand = tiles.indexOf(tile) % setSize;
    var best = null;
    for (var candidate = brand; candidate < tiles.length; candidate += setSize) {
      if (best === null || Math.abs(candidate - index) < Math.abs(best - index)) best = candidate;
    }
    goTo(best);
  });

  render(false);

  var resizeTimer = null;
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () { render(false); }, 120);
  });

  if (reducedMotion) return; // still row, no auto sliding; clicks still centre

  var sectionVisible = false;
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { sectionVisible = entry.isIntersecting; });
    }, { threshold: 0.15 }).observe(section);
  } else {
    sectionVisible = true;
  }

  window.setInterval(function () {
    if (!sectionVisible || document.hidden) return; // pause off-screen / hidden tab
    if (Date.now() < pauseUntil) return; // pause after a brand was selected
    goTo(index + 1);
  }, 2200);
})();
