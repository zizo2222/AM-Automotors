/* AM Automotive — dual-format interactive image cropper (manage page).
   Plain JS, no libraries. Two independent crops per photo:
   card (4:3, showroom cards) and profile (2:3, vehicle popup).
   Crop setting { x, y, zoom }: x/y are 0..1 fractions of the available
   pan slack, zoom >= 1 relative to cover-fit, so the frame is always
   fully covered (no empty space) by construction. */
(function () {
  "use strict";

  var FORMATS = {
    card: { aspect: 4 / 3, maxW: 1200, maxH: 900, label: "SHOWROOM CARD" },
    profile: { aspect: 2 / 3, maxW: 900, maxH: 1350, label: "VEHICLE PROFILE" }
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function normalizeSetting(s) {
    s = s || {};
    var num = function (v, d) { return Number.isFinite(Number(v)) ? Number(v) : d; };
    return {
      x: clamp(num(s.x, 0.5), 0, 1),
      y: clamp(num(s.y, 0.5), 0, 1),
      zoom: clamp(num(s.zoom, 1), 1, 3)
    };
  }

  // Source-pixel rectangle shown inside the frame.
  function cropRect(imgW, imgH, aspect, setting) {
    var s = normalizeSetting(setting);
    var baseW, baseH;
    if (imgW / imgH > aspect) { baseH = imgH; baseW = imgH * aspect; }
    else { baseW = imgW; baseH = imgW / aspect; }
    var w = baseW / s.zoom;
    var h = baseH / s.zoom;
    return {
      left: s.x * (imgW - w),
      top: s.y * (imgH - h),
      width: w,
      height: h
    };
  }

  // Drag: dx/dy are stage pixels the pointer moved; frameW is the frame
  // width in stage pixels. Dragging the image right moves the crop
  // window left over the source.
  function panSetting(imgW, imgH, aspect, setting, dx, dy, frameW) {
    var s = normalizeSetting(setting);
    var rect = cropRect(imgW, imgH, aspect, s);
    var scale = frameW / rect.width; // stage px per source px
    var slackX = imgW - rect.width;
    var slackY = imgH - rect.height;
    if (slackX > 0) s.x = clamp(s.x - (dx / scale) / slackX, 0, 1);
    if (slackY > 0) s.y = clamp(s.y - (dy / scale) / slackY, 0, 1);
    return s;
  }

  // Zoom by factor, keeping the source point under frame fraction
  // (fx, fy) fixed where possible.
  function zoomSetting(imgW, imgH, aspect, setting, factor, fx, fy) {
    var s = normalizeSetting(setting);
    fx = fx == null ? 0.5 : fx;
    fy = fy == null ? 0.5 : fy;
    var before = cropRect(imgW, imgH, aspect, s);
    var anchorX = before.left + fx * before.width;
    var anchorY = before.top + fy * before.height;
    s.zoom = clamp(s.zoom * factor, 1, 3);
    var after = cropRect(imgW, imgH, aspect, s);
    var slackX = imgW - after.width;
    var slackY = imgH - after.height;
    if (slackX > 0) s.x = clamp((anchorX - fx * after.width) / slackX, 0, 1);
    if (slackY > 0) s.y = clamp((anchorY - fy * after.height) / slackY, 0, 1);
    return s;
  }

  function outputSize(rect, format) {
    var f = FORMATS[format];
    var scale = Math.min(f.maxW / rect.width, f.maxH / rect.height, 1);
    return {
      width: Math.max(1, Math.round(rect.width * scale)),
      height: Math.max(1, Math.round(rect.height * scale))
    };
  }

  // Initial settings for a photo: saved crops win; otherwise derive
  // from the legacy adjust (rotated photos start centred cover-fit,
  // since the cropper has no rotation).
  function initialSettings(photo) {
    var crops = (photo && photo.crops) || {};
    var a = (photo && photo.adjust) || {};
    var legacy = (!a.rotate)
      ? { x: clamp(0.5 - (a.x || 0) / 100, 0, 1),
          y: clamp(0.5 - (a.y || 0) / 100, 0, 1),
          zoom: clamp(a.zoom || 1, 1, 3) }
      : { x: 0.5, y: 0.5, zoom: 1 };
    return {
      card: normalizeSetting(crops.card || legacy),
      profile: normalizeSetting(crops.profile || legacy)
    };
  }

  function generateCrop(img, format, setting) {
    var f = FORMATS[format];
    var rect = cropRect(img.naturalWidth, img.naturalHeight, f.aspect, setting);
    var out = outputSize(rect, format);
    var canvas = document.createElement("canvas");
    canvas.width = out.width;
    canvas.height = out.height;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(img, rect.left, rect.top, rect.width, rect.height,
      0, 0, out.width, out.height);
    return canvas.toDataURL("image/jpeg", 0.88);
  }

  /* ---------------- Modal UI ---------------- */
  var els = null;
  var state = null;
  var loadToken = 0;
  var errorReturnFocus = null;
  var isOpen = false;

  function defaultSetting() {
    return { x: 0.5, y: 0.5, zoom: 1 };
  }

  function buildEls() {
    if (els) return els;
    var root = document.getElementById("cropper-modal");
    if (!root) return null;
    els = {
      root: root,
      stage: root.querySelector(".cropper-stage"),
      img: root.querySelector(".cropper-img"),
      frame: root.querySelector(".cropper-frame"),
      tabs: Array.prototype.slice.call(root.querySelectorAll(".cropper-tab")),
      slider: root.querySelector(".cropper-zoom"),
      reset: root.querySelector(".cropper-reset"),
      save: root.querySelector(".cropper-save"),
      cancel: root.querySelector(".cropper-cancel"),
      error: root.querySelector(".cropper-error")
    };
    wire();
    return els;
  }

  function frameBox() {
    var stage = els.stage;
    var sw = stage.clientWidth, sh = stage.clientHeight;
    var aspect = FORMATS[state.format].aspect;
    var w = Math.min(sw * 0.84, sh * 0.9 * aspect);
    var h = w / aspect;
    return { left: (sw - w) / 2, top: (sh - h) / 2, width: w, height: h };
  }

  function render() {
    if (!state || !state.img) return;
    var img = state.img;
    var setting = state.settings[state.format];
    var rect = cropRect(img.naturalWidth, img.naturalHeight,
      FORMATS[state.format].aspect, setting);
    var box = frameBox();
    var scale = box.width / rect.width;
    els.frame.style.left = box.left + "px";
    els.frame.style.top = box.top + "px";
    els.frame.style.width = box.width + "px";
    els.frame.style.height = box.height + "px";
    els.img.style.width = (img.naturalWidth * scale) + "px";
    els.img.style.height = (img.naturalHeight * scale) + "px";
    els.img.style.left = (box.left - rect.left * scale) + "px";
    els.img.style.top = (box.top - rect.top * scale) + "px";
    els.slider.value = String(setting.zoom);
    els.tabs.forEach(function (tab) {
      var active = tab.dataset.format === state.format;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
      tab.tabIndex = active ? 0 : -1;
    });
  }

  function setFormat(format) {
    if (!FORMATS[format]) return;
    state.format = format;
    render();
  }

  function close() {
    loadToken += 1; // Invalidate any in-flight async image loads.
    isOpen = false;
    els.root.hidden = true;
    document.body.classList.remove("cropper-open");
    if (els.save) els.save.disabled = false;
    if (els.reset) els.reset.disabled = false;
    if (els.slider) els.slider.disabled = false;
    var back = (state && state.returnFocus) || errorReturnFocus;
    state = null;
    errorReturnFocus = null;
    if (back && back.focus) back.focus();
  }

  function resetCurrentFormat() {
    if (!state) return;
    state.settings[state.format] = defaultSetting();
    render();
  }

  function wire() {
    var pointers = new Map();
    var lastPinch = 0;

    els.stage.addEventListener("pointerdown", function (event) {
      if (!state) return;
      els.stage.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      els.stage.classList.add("dragging");
    });
    els.stage.addEventListener("pointermove", function (event) {
      if (!state || !pointers.has(event.pointerId)) return;
      var prev = pointers.get(event.pointerId);
      var dx = event.clientX - prev.x;
      var dy = event.clientY - prev.y;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2) {
        var pts = Array.from(pointers.values());
        var dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinch > 0 && dist > 0) {
          var box = frameBox();
          var midX = (pts[0].x + pts[1].x) / 2;
          var midY = (pts[0].y + pts[1].y) / 2;
          var stageRect = els.stage.getBoundingClientRect();
          state.settings[state.format] = zoomSetting(
            state.img.naturalWidth, state.img.naturalHeight,
            FORMATS[state.format].aspect, state.settings[state.format],
            dist / lastPinch,
            clamp((midX - stageRect.left - box.left) / box.width, 0, 1),
            clamp((midY - stageRect.top - box.top) / box.height, 0, 1));
          render();
        }
        lastPinch = dist;
        return;
      }
      lastPinch = 0;
      state.settings[state.format] = panSetting(
        state.img.naturalWidth, state.img.naturalHeight,
        FORMATS[state.format].aspect, state.settings[state.format],
        dx, dy, frameBox().width);
      render();
    });
    var endPointer = function (event) {
      pointers.delete(event.pointerId);
      if (pointers.size < 2) lastPinch = 0;
      if (pointers.size === 0) els.stage.classList.remove("dragging");
    };
    els.stage.addEventListener("pointerup", endPointer);
    els.stage.addEventListener("pointercancel", endPointer);

    els.stage.addEventListener("wheel", function (event) {
      if (!state) return;
      event.preventDefault();
      var box = frameBox();
      var stageRect = els.stage.getBoundingClientRect();
      var factor = Math.exp(-event.deltaY * 0.0015);
      state.settings[state.format] = zoomSetting(
        state.img.naturalWidth, state.img.naturalHeight,
        FORMATS[state.format].aspect, state.settings[state.format], factor,
        clamp((event.clientX - stageRect.left - box.left) / box.width, 0, 1),
        clamp((event.clientY - stageRect.top - box.top) / box.height, 0, 1));
      render();
    }, { passive: false });

    els.slider.addEventListener("input", function () {
      if (!state) return;
      var current = state.settings[state.format].zoom;
      var target = Number(els.slider.value);
      if (current > 0 && target !== current) {
        state.settings[state.format] = zoomSetting(
          state.img.naturalWidth, state.img.naturalHeight,
          FORMATS[state.format].aspect, state.settings[state.format],
          target / current, 0.5, 0.5);
        render();
      }
    });

    els.tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { setFormat(tab.dataset.format); });
      tab.addEventListener("keydown", function (event) {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        event.preventDefault();
        var next = els.tabs[(i + (event.key === "ArrowRight" ? 1 : els.tabs.length - 1)) % els.tabs.length];
        setFormat(next.dataset.format);
        next.focus();
      });
    });

    if (els.reset) {
      els.reset.addEventListener("click", resetCurrentFormat);
    }

    els.cancel.addEventListener("click", close);
    els.root.addEventListener("click", function (event) {
      if (event.target === els.root) close();
    });
    document.addEventListener("keydown", function (event) {
      if (!isOpen || els.root.hidden) return;
      if (event.key === "Escape") { event.stopPropagation(); close(); return; }
      if (event.key === "Tab") {
        var focusable = Array.prototype.slice.call(
          els.root.querySelectorAll("button, input")).filter(function (el) {
            return !el.disabled && el.tabIndex >= 0 && el.offsetParent !== null;
          });
        if (!focusable.length) return;
        var first = focusable[0], last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault(); first.focus();
        }
      }
    });
    window.addEventListener("resize", function () { if (state) render(); });

    els.save.addEventListener("click", function () {
      if (!state) return;
      els.error.hidden = true;
      var result;
      try {
        result = {
          card: generateCrop(state.img, "card", state.settings.card),
          profile: generateCrop(state.img, "profile", state.settings.profile),
          crops: {
            card: normalizeSetting(state.settings.card),
            profile: normalizeSetting(state.settings.profile)
          }
        };
      } catch (err) {
        // e.g. a remote image the browser will not let canvas read.
        els.error.textContent = "Could not generate the cropped copies from this image. " +
          "Upload the photo from your device and try again — nothing was changed.";
        els.error.hidden = false;
        return;
      }
      var onSave = state.onSave;
      close();
      if (onSave) onSave(result);
    });
  }

  // photo: normalized photo object. onSave({card, profile, crops}).
  function open(photo, onSave, returnFocus) {
    if (!buildEls()) return;
    var token = ++loadToken;
    var opener = returnFocus || document.activeElement;
    errorReturnFocus = opener;
    els.error.hidden = true;
    var img = new Image();
    // Allow canvas export for CORS-enabled remote images; data URLs
    // (device uploads) are unaffected.
    if (/^https?:/i.test(photo.src)) img.crossOrigin = "anonymous";
    img.onload = function () {
      if (token !== loadToken) return; // Stale async load; ignore.
      state = {
        img: img,
        format: "card",
        settings: initialSettings(photo),
        onSave: onSave,
        returnFocus: opener
      };
      isOpen = true;
      els.img.src = photo.src;
      els.img.hidden = false;
      els.frame.hidden = false;
      if (els.save) els.save.disabled = false;
      if (els.reset) els.reset.disabled = false;
      if (els.slider) els.slider.disabled = false;
      els.root.hidden = false;
      document.body.classList.add("cropper-open");
      render();
      var active = els.tabs.filter(function (t) { return t.dataset.format === "card"; })[0];
      if (active) active.focus();
    };
    img.onerror = function () {
      if (token !== loadToken) return; // Stale async load; ignore.
      // Retry without CORS so at least the editor can display it;
      // saving may then report the canvas limitation.
      if (img.crossOrigin) {
        img.crossOrigin = null;
        img.src = photo.src;
        return;
      }
      state = null;
      isOpen = true;
      els.img.removeAttribute("src");
      els.img.hidden = true;
      els.frame.hidden = true;
      if (els.save) els.save.disabled = true;
      if (els.reset) els.reset.disabled = true;
      if (els.slider) els.slider.disabled = true;
      els.root.hidden = false;
      document.body.classList.add("cropper-open");
      els.error.textContent = "Could not load this photo for cropping.";
      els.error.hidden = false;
      if (els.cancel) els.cancel.focus();
    };
    img.src = photo.src;
  }

  var api = {
    FORMATS: FORMATS,
    cropRect: cropRect,
    panSetting: panSetting,
    zoomSetting: zoomSetting,
    defaultSetting: defaultSetting,
    outputSize: outputSize,
    initialSettings: initialSettings,
    normalizeSetting: normalizeSetting,
    open: open,
    resetCurrentFormat: resetCurrentFormat
  };
  if (typeof window !== "undefined") window.AMCropper = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
