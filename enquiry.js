/* AM Automotive — car enquiry form inside the vehicle popup.
   Works with both popup fillers: script.js (built-in sample cars) and
   inventory-public.js (cars saved from manage.html). The current car is
   read from the popup title/subtitle each time it opens or changes. */
(() => {
  const WHATSAPP_NUMBER = "201028242958";

  const modal = document.getElementById("vehicle-modal");
  const details = document.getElementById("modal-details");
  const form = document.getElementById("enquiry-form");
  const askBtn = document.getElementById("modal-ask");
  if (!modal || !details || !form || !askBtn) return;

  const modalTitle = document.getElementById("modal-title");
  const modalSubtitle = document.getElementById("modal-subtitle");
  const backBtn = document.getElementById("enquiry-back");
  const fields = {
    name: document.getElementById("enquiry-name"),
    phone: document.getElementById("enquiry-phone"),
    car: document.getElementById("enquiry-car"),
    otherCar: document.getElementById("enquiry-other-car"),
    type: document.getElementById("enquiry-type"),
    question: document.getElementById("enquiry-question")
  };
  const errors = {
    name: document.getElementById("enquiry-name-error"),
    phone: document.getElementById("enquiry-phone-error")
  };

  /* ---------- phone validation (Egyptian mobiles, Arabic digits ok) ---------- */
  function normalizeDigits(value) {
    return String(value || "")
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)) // Arabic-Indic
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)); // Eastern Arabic
  }

  function normalizeEgyptianMobile(value) {
    let digits = normalizeDigits(value).replace(/[\s\-()]/g, "");
    if (digits.startsWith("+20")) digits = "0" + digits.slice(3);
    else if (digits.startsWith("0020")) digits = "0" + digits.slice(4);
    else if (/^20(1[0125]\d{8})$/.test(digits)) digits = "0" + digits.slice(2);
    return digits;
  }

  function isValidEgyptianMobile(value) {
    return /^01[0125]\d{8}$/.test(normalizeEgyptianMobile(value));
  }

  function buildMessage(data) {
    const lines = [
      "Hello AM Automotive, I have an inquiry.",
      "Name: " + data.name,
      "Phone: " + data.phone,
      "Car: " + data.car
    ];
    if (data.otherCar) lines.push("Also interested in: " + data.otherCar);
    lines.push("Inquiry: " + data.type);
    if (data.question) lines.push("Question: " + data.question);
    return lines.join("\n");
  }

  // Exposed for local testing only; harmless in production.
  window.AMEnquiry = { normalizeEgyptianMobile, isValidEgyptianMobile, buildMessage };

  /* ---------- current car, from whichever file filled the popup ---------- */
  function currentCarName() {
    const title = (modalTitle.textContent || "").trim();
    const subtitle = (modalSubtitle.textContent || "").trim();
    const yearMatch = subtitle.match(/\b(19|20)\d{2}\b/);
    if (yearMatch && title && !title.startsWith(yearMatch[0])) {
      return yearMatch[0] + " " + title;
    }
    return title;
  }

  /* ---------- show details / show form ---------- */
  function setError(key, show) {
    if (errors[key]) errors[key].hidden = !show;
    if (fields[key]) fields[key].setAttribute("aria-invalid", show ? "true" : "false");
  }

  function resetForm() {
    form.reset();
    setError("name", false);
    setError("phone", false);
    fields.car.value = currentCarName();
  }

  function showDetails(focusAsk) {
    form.hidden = true;
    details.hidden = false;
    if (focusAsk) askBtn.focus();
  }

  function showForm() {
    fields.car.value = currentCarName();
    details.hidden = true;
    form.hidden = false;
    fields.name.focus();
  }

  askBtn.addEventListener("click", showForm);
  backBtn.addEventListener("click", () => showDetails(true));

  // Reset whenever the popup closes, opens, or another car is loaded into it.
  const resetToDetails = () => {
    resetForm();
    showDetails(false);
  };
  new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === "attributes" && m.attributeName === "hidden") resetToDetails();
    }
  }).observe(modal, { attributes: true, attributeFilter: ["hidden"] });
  new MutationObserver(() => {
    if (!modal.hidden) resetToDetails();
  }).observe(modalTitle, { childList: true, characterData: true, subtree: true });

  /* ---------- validation + WhatsApp ---------- */
  fields.name.addEventListener("input", () => setError("name", false));
  fields.phone.addEventListener("input", () => setError("phone", false));

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = fields.name.value.trim();
    const phoneRaw = fields.phone.value.trim();
    const nameOk = name.length > 0;
    const phoneOk = isValidEgyptianMobile(phoneRaw);
    setError("name", !nameOk);
    setError("phone", !phoneOk);
    if (!nameOk) { fields.name.focus(); return; }
    if (!phoneOk) { fields.phone.focus(); return; }

    const message = buildMessage({
      name,
      phone: normalizeEgyptianMobile(phoneRaw),
      car: fields.car.value.trim() || currentCarName(),
      otherCar: fields.otherCar.value.trim(),
      type: fields.type.value,
      question: fields.question.value.trim()
    });
    const url = "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(message);
    window.open(url, "_blank", "noopener");
  });

  /* ---------- keep keyboard focus inside the popup ---------- */
  modal.addEventListener("keydown", (event) => {
    if (event.key !== "Tab" || modal.hidden) return;
    const focusable = Array.from(
      modal.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
    ).filter((el) => !el.hidden && el.offsetParent !== null && !el.disabled);
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  // Escape-to-close is already handled in script.js.
})();
