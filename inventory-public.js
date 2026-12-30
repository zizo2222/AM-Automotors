/* AM Automotive — homepage local preview (frontend-only test phase)
   If this browser has locally saved cars (from manage.html), render the
   published ones into the existing collection grid using the existing
   card/modal design. Otherwise leave the hardcoded sample cards as-is. */
(() => {
  const inv = window.AMLocalInventory;
  if (!inv) return;

  const grid = document.querySelector(".vehicle-grid");
  const notice = document.querySelector(".sample-notice p");
  const modal = document.getElementById("vehicle-modal");
  if (!grid || !modal) return;

  const modalImg = document.getElementById("modal-img");
  const modalTitle = document.getElementById("modal-title");
  const modalSubtitle = document.getElementById("modal-subtitle");
  const modalSpecs = document.getElementById("modal-specs");
  const modalEyebrow = modal.querySelector(".modal-body .eyebrow");
  const modalDisclaimer = modal.querySelector(".modal-disclaimer");
  const modalMedia = modal.querySelector(".modal-media");
  const modalThumbs = document.getElementById("modal-thumbs");
  const modalPrev = document.getElementById("modal-prev");
  const modalNext = document.getElementById("modal-next");
  const modalWatch = document.getElementById("modal-watch");
  let activeCar = null;
  let activePhotoIndex = 0;
  const gallery = document.getElementById("photo-gallery");
  const galleryImg = document.getElementById("gallery-img");
  const galleryCounter = document.getElementById("gallery-counter");
  let galleryPhotos = [];
  let galleryIndex = 0;
  let galleryReturnFocus = null;

  function statusLabel(status) {
    return { available: "Available", reserved: "Reserved", sold: "Sold" }[status] || status;
  }

  function buildCard(car) {
    const article = document.createElement("article");
    article.className = "vehicle-card reveal is-visible";
    article.dataset.vehicleId = car.id;

    const mediaBtn = document.createElement("button");
    mediaBtn.type = "button";
    mediaBtn.className = "vehicle-media-btn";
    mediaBtn.setAttribute("aria-label", "Preview details for " + car.title);

    const media = document.createElement("div");
    media.className = "vehicle-media";
    if (car.photos && car.photos[0]) {
      const img = document.createElement("img");
      const cover = inv.photoDisplay(car.photos[0], "card");
      img.src = cover.src;
      img.style.transform = cover.transform;
      img.alt = car.title;
      img.className = "vehicle-img";
      img.loading = "lazy";
      media.appendChild(img);
    } else {
      const placeholder = document.createElement("span");
      placeholder.className = "vehicle-no-photo";
      placeholder.textContent = "No photo yet";
      media.appendChild(placeholder);
    }

    if (car.sample) {
      const tag = document.createElement("span");
      tag.className = "sample-tag";
      tag.textContent = "Sample";
      media.appendChild(tag);
    } else if (car.status === "reserved" || car.status === "sold") {
      const tag = document.createElement("span");
      tag.className = "sample-tag";
      tag.textContent = statusLabel(car.status);
      media.appendChild(tag);
    }
    mediaBtn.appendChild(media);
    article.appendChild(mediaBtn);

    const body = document.createElement("div");
    body.className = "vehicle-body";

    const meta = document.createElement("div");
    meta.className = "vehicle-meta";
    const year = document.createElement("span");
    year.className = "vehicle-year";
    year.textContent = car.year || "";
    const divider = document.createElement("span");
    divider.className = "meta-divider";
    divider.setAttribute("aria-hidden", "true");
    divider.textContent = "/";
    const category = document.createElement("span");
    category.className = "vehicle-category";
    category.textContent = [car.make, car.model].filter(Boolean).join(" ");
    meta.append(year, divider, category);
    body.appendChild(meta);

    const name = document.createElement("h3");
    name.className = "vehicle-name";
    name.textContent = car.title;
    body.appendChild(name);

    const footer = document.createElement("div");
    footer.className = "vehicle-footer";
    const status = document.createElement("span");
    status.className = "vehicle-status";
    status.textContent = car.sample
      ? "Sample Inventory"
      : statusLabel(car.status) + " · " + inv.formatPrice(car.price);
    const action = document.createElement("button");
    action.type = "button";
    action.className = "card-action";
    action.innerHTML = 'View Profile <span aria-hidden="true">→</span>';
    footer.append(status, action);
    body.appendChild(footer);
    article.appendChild(body);

    mediaBtn.addEventListener("click", () => openModal(car));
    action.addEventListener("click", () => openModal(car));
    return article;
  }

  function showMainPhoto(car, index) {
    const total = car.photos.length;
    if (!total) return;
    activePhotoIndex = (index + total) % total;
    const photo = inv.normalizePhoto(car.photos[activePhotoIndex]);
    if (!photo) return;
    const display = inv.photoDisplay(photo, "profile");
    modalImg.src = display.src;
    modalImg.style.transform = display.transform;
    if (modalThumbs) {
      const thumbIndex = total > 5 && activePhotoIndex >= 4 ? 4 : activePhotoIndex;
      Array.from(modalThumbs.children).forEach((thumb, i) => {
        thumb.classList.toggle("is-active", i === thumbIndex);
      });
    }
  }

  if (modalPrev) {
    modalPrev.addEventListener("click", () => {
      if (activeCar && activeCar.photos.length > 1) showMainPhoto(activeCar, activePhotoIndex - 1);
    });
  }
  if (modalNext) {
    modalNext.addEventListener("click", () => {
      if (activeCar && activeCar.photos.length > 1) showMainPhoto(activeCar, activePhotoIndex + 1);
    });
  }

  function renderGallery() {
    const photo = inv.normalizePhoto(galleryPhotos[galleryIndex]);
    if (!photo) return;
    // Fullscreen gallery always shows the complete original photograph.
    galleryImg.src = photo.src;
    galleryImg.style.transform = "";
    galleryImg.alt = "Car photo " + (galleryIndex + 1) + " of " + galleryPhotos.length;
    galleryCounter.textContent = (galleryIndex + 1) + " / " + galleryPhotos.length;
  }

  function openGallery(car, startIndex, trigger) {
    if (!gallery) return;
    galleryPhotos = inv.normalizePhotos(car.photos);
    galleryIndex = Math.max(0, Math.min(startIndex, galleryPhotos.length - 1));
    galleryReturnFocus = trigger || null;
    renderGallery();
    gallery.hidden = false;
    document.getElementById("gallery-close").focus();
  }

  function closeGallery() {
    if (!gallery || gallery.hidden) return;
    gallery.hidden = true;
    if (galleryReturnFocus) galleryReturnFocus.focus();
  }

  if (gallery) {
    document.getElementById("gallery-close").addEventListener("click", closeGallery);
    document.getElementById("gallery-prev").addEventListener("click", () => {
      galleryIndex = (galleryIndex - 1 + galleryPhotos.length) % galleryPhotos.length;
      renderGallery();
    });
    document.getElementById("gallery-next").addEventListener("click", () => {
      galleryIndex = (galleryIndex + 1) % galleryPhotos.length;
      renderGallery();
    });
    gallery.addEventListener("click", (event) => {
      if (event.target === gallery) closeGallery();
    });
    document.addEventListener("keydown", (event) => {
      if (gallery.hidden) return;
      if (event.key === "Escape") { event.stopPropagation(); closeGallery(); }
      if (event.key === "ArrowLeft") document.getElementById("gallery-prev").click();
      if (event.key === "ArrowRight") document.getElementById("gallery-next").click();
      if (event.key === "Tab") {
        const focusable = Array.from(gallery.querySelectorAll("button"));
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    }, true);
  }

  function openModal(car) {
    car.photos = inv.normalizePhotos(car.photos);
    activeCar = car;
    activePhotoIndex = 0;
    const hasMany = car.photos.length > 1;
    if (modalPrev) modalPrev.hidden = !hasMany;
    if (modalNext) modalNext.hidden = !hasMany;
    const mainFrame = modal.querySelector(".modal-main-frame");
    if (car.photos[0]) {
      modalImg.hidden = false;
      if (mainFrame) mainFrame.classList.remove("no-photo");
      modalImg.src = inv.photoDisplay(car.photos[0], "profile").src;
    } else {
      modalImg.hidden = true;
      modalImg.removeAttribute("src");
      if (mainFrame) mainFrame.classList.add("no-photo");
    }
    modalImg.style.transform = inv.photoDisplay(car.photos[0], "profile").transform;
    modalImg.alt = car.title;
    modalTitle.textContent = car.title;
    modalSubtitle.textContent = [car.year, car.make, car.model].filter(Boolean).join(" · ") +
      (car.sample ? " (Sample)" : "");

    if (modalWatch) {
      const url = String(car.videoUrl || "").trim();
      if (url && inv.isValidVideoUrl(url)) {
        modalWatch.href = url;
        modalWatch.hidden = false;
      } else {
        modalWatch.removeAttribute("href");
        modalWatch.hidden = true;
      }
    }

    if (modalEyebrow) {
      modalEyebrow.innerHTML = '<span class="accent-bar" aria-hidden="true"></span>' +
        (car.sample ? "Sample Inventory Entry" : "Local Preview — Saved in This Browser Only");
    }
    if (modalDisclaimer) {
      modalDisclaimer.textContent = car.sample
        ? "This vehicle is shown as an editorial sample only. No pricing, reservation, or live showroom availability is represented."
        : (car.description || "Local preview listing saved in this browser only.");
    }

    const specs = [
      { label: "Model Year", value: car.year || "—" },
      { label: "Make", value: car.make || "—" },
      { label: "Model", value: car.model || "—" },
      { label: "Status", value: car.sample ? "Sample Showcase" : statusLabel(car.status) },
      { label: "Pricing", value: car.sample ? "Not Listed" : inv.formatPrice(car.price) }
    ];
    modalSpecs.innerHTML = "";
    specs.forEach((spec) => {
      const row = document.createElement("div");
      const dt = document.createElement("dt");
      dt.className = "modal-spec-label";
      dt.textContent = spec.label;
      const dd = document.createElement("dd");
      dd.className = "modal-spec-value";
      dd.textContent = spec.value;
      row.append(dt, dd);
      modalSpecs.appendChild(row);
    });

    // Thumbnails beside the large photo: at most 5. If there are more,
    // the 5th is faded with "+N" and opens the all-photos gallery.
    if (modalThumbs) {
      modalThumbs.innerHTML = "";
      const total = car.photos.length;
      modalThumbs.hidden = total <= 1;
      if (total > 1) {
        const shown = Math.min(5, total);
        for (let i = 0; i < shown; i++) {
          const isMore = total > 5 && i === 4;
          const thumbBtn = document.createElement("button");
          thumbBtn.type = "button";
          thumbBtn.className = "modal-thumb" + (isMore ? " modal-thumb-more" : "") +
            (i === 0 ? " is-active" : "");
          thumbBtn.setAttribute("aria-label", isMore
            ? "View all " + total + " photos"
            : "Show photo " + (i + 1) + " of " + total);
          const thumb = document.createElement("img");
          const thumbDisplay = inv.photoDisplay(car.photos[i], "profile");
          thumb.src = thumbDisplay.src;
          thumb.alt = "";
          thumb.style.transform = thumbDisplay.transform;
          thumbBtn.appendChild(thumb);
          if (isMore) {
            const count = document.createElement("span");
            count.className = "modal-thumb-more-count";
            count.textContent = "+" + (total - 5);
            thumbBtn.appendChild(count);
            thumbBtn.addEventListener("click", () => openGallery(car, i, thumbBtn));
          } else {
            thumbBtn.addEventListener("click", () => showMainPhoto(car, i));
          }
          modalThumbs.appendChild(thumbBtn);
        }
      }
    }

    modal.hidden = false;
    document.body.classList.add("modal-open");
    const closeBtn = document.getElementById("modal-close");
    if (closeBtn) closeBtn.focus();
  }

  (async () => {
    let cars;
    try {
      cars = await inv.listCars();
    } catch (err) {
      return; // IndexedDB unavailable: keep hardcoded sample cards.
    }
    if (!cars || cars.length === 0) {
      // Cars were saved before and all deleted: show an empty
      // collection, not the hardcoded sample cards again.
      if (inv.hasSeeded && inv.hasSeeded()) {
        grid.innerHTML = "";
        if (notice) {
          notice.innerHTML = "<strong>Local preview</strong> — saved in this browser only. " +
            "No cars yet. Add a car in the local manage page.";
        }
      }
      return;
    }
    if (inv.markSeeded) inv.markSeeded();

    const published = cars.filter((car) => car.status !== "draft");
    if (published.length === 0) {
      if (notice) {
        notice.innerHTML = "<strong>Local preview</strong> — saved in this browser only. " +
          "No published cars yet; drafts stay hidden. Add or publish a car in the local manage page.";
      }
      grid.innerHTML = "";
      return;
    }

    grid.innerHTML = "";
    published.forEach((car) => grid.appendChild(buildCard(car)));

    if (notice) {
      notice.innerHTML = "<strong>Local preview</strong> — saved in this browser only. " +
        "These cars come from the local manage page on this device, not live showroom stock.";
    }
  })();
})();
