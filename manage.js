/* AM Automotive — local manage page logic (frontend-only test phase) */
(() => {
  const inv = window.AMLocalInventory;
  const $ = (id) => document.getElementById(id);

  const els = {
    message: $("message"),
    list: $("car-list"),
    listLoading: $("list-loading"),
    listEmpty: $("list-empty"),
    addCar: $("add-car"),
    editor: $("editor-panel"),
    editorHeading: $("editor-heading"),
    dirtyFlag: $("dirty-flag"),
    form: $("car-form"),
    title: $("f-title"),
    make: $("f-make"),
    model: $("f-model"),
    year: $("f-year"),
    status: $("f-status"),
    price: $("f-price"),
    description: $("f-description"),
    video: $("f-video"),
    photosInput: $("f-photos"),
    photoList: $("photo-list"),
    photoStatus: $("photo-status"),
    formError: $("form-error"),
    cancel: $("cancel-edit"),
    deleteBtn: $("delete-car")
  };

  let cars = [];
  let editingId = null;      // id of car being edited, null = new car
  let savedSnapshot = null;  // last saved state of the open editor
  let draftPhotos = [];      // working photo list in the editor
  let dirty = false;

  function showMessage(text, kind) {
    els.message.textContent = text;
    els.message.className = "message" + (kind ? " " + kind : "");
    els.message.hidden = !text;
    if (text) els.message.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function setDirty(value) {
    dirty = value;
    els.dirtyFlag.hidden = !value;
  }

  function statusLabel(status) {
    return { draft: "Draft", available: "Available", reserved: "Reserved", sold: "Sold" }[status] || status;
  }

  function renderList() {
    els.listLoading.hidden = true;
    els.listEmpty.hidden = cars.length > 0;
    els.list.innerHTML = "";
    cars.forEach((car) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "car-item" + (car.id === editingId ? " selected" : "");
      btn.setAttribute("aria-label", "Edit " + car.title);

      if (car.photos && car.photos[0]) {
        // Wrapper clips the zoom/rotate transform to the thumbnail box.
        const wrap = document.createElement("span");
        wrap.className = "car-thumb-wrap";
        const img = document.createElement("img");
        img.className = "car-thumb";
        const cover = inv.photoDisplay(car.photos[0], "card");
        img.src = cover.src;
        img.style.transform = cover.transform;
        img.alt = "";
        img.loading = "lazy";
        wrap.appendChild(img);
        btn.appendChild(wrap);
      } else {
        const empty = document.createElement("span");
        empty.className = "car-thumb car-thumb-empty";
        empty.textContent = "No photo";
        btn.appendChild(empty);
      }

      const main = document.createElement("span");
      main.className = "car-item-main";
      const title = document.createElement("span");
      title.className = "car-item-title";
      title.textContent = car.title + (car.sample ? " (Sample)" : "");
      const meta = document.createElement("span");
      meta.className = "car-item-meta";
      meta.textContent = [car.year, car.make, car.model, inv.formatPrice(car.price)]
        .filter(Boolean).join(" · ");
      main.append(title, meta);
      btn.appendChild(main);

      const badge = document.createElement("span");
      badge.className = "status-badge status-" + car.status;
      badge.textContent = statusLabel(car.status);
      btn.appendChild(badge);

      btn.addEventListener("click", () => selectCar(car.id));
      li.appendChild(btn);
      els.list.appendChild(li);
    });
  }

  function renderPhotos() {
    els.photoList.innerHTML = "";
    draftPhotos = inv.normalizePhotos(draftPhotos);
    draftPhotos.forEach((photo, index) => {
      const item = document.createElement("div");
      item.className = "photo-item";

      // Click the thumbnail to open the dual-format cropper.
      const thumbBtn = document.createElement("button");
      thumbBtn.type = "button";
      thumbBtn.className = "photo-thumb-btn";
      thumbBtn.setAttribute("aria-label",
        "Crop photo " + (index + 1) + " for showroom card and vehicle profile");
      const display = inv.photoDisplay(photo, "card");
      const img = document.createElement("img");
      img.src = display.src;
      img.alt = "";
      img.draggable = false;
      img.style.transform = display.transform;
      const hint = document.createElement("span");
      hint.className = "photo-thumb-hint";
      hint.textContent = "Crop";
      thumbBtn.append(img, hint);
      thumbBtn.addEventListener("click", () => {
        if (!window.AMCropper) return;
        window.AMCropper.open(draftPhotos[index], (result) => {
          draftPhotos[index] = inv.normalizePhoto({
            ...draftPhotos[index],
            card: result.card,
            profile: result.profile,
            crops: result.crops
          });
          setDirty(true);
          renderPhotos();
          els.photoStatus.textContent =
            "Crop saved for photo " + (index + 1) + ". Remember to save changes.";
        }, thumbBtn);
      });
      item.appendChild(thumbBtn);

      const main = document.createElement("div");
      main.className = "photo-item-main";
      const label = document.createElement("span");
      label.className = index === 0 ? "cover-label" : "muted small";
      label.textContent = index === 0 ? "Main photo" : "Photo " + (index + 1);
      main.appendChild(label);

      const statusRow = document.createElement("div");
      statusRow.className = "photo-crop-status";
      statusRow.setAttribute("aria-label", "Photo " + (index + 1) + " crop status");
      const hasOriginal = Boolean(photo.src);
      const hasCard = Boolean(photo.card || (photo.crops && photo.crops.card));
      const hasProfile = Boolean(photo.profile || (photo.crops && photo.crops.profile));
      [
        { text: "Original", ready: hasOriginal },
        { text: "Card", ready: hasCard },
        { text: "Profile", ready: hasProfile }
      ].forEach((entry) => {
        const chip = document.createElement("span");
        chip.className = "crop-chip" + (entry.ready ? " is-ready" : "");
        chip.textContent = entry.text;
        chip.title = entry.text + (entry.ready ? " ready" : " not created yet");
        statusRow.appendChild(chip);
      });
      main.appendChild(statusRow);

      if (index !== 0) {
        const makeMain = document.createElement("button");
        makeMain.type = "button";
        makeMain.className = "btn btn-ghost photo-tool";
        makeMain.textContent = "Make main";
        makeMain.setAttribute("aria-label", "Make photo " + (index + 1) + " the main photo");
        makeMain.addEventListener("click", () => {
          const [moved] = draftPhotos.splice(index, 1);
          draftPhotos.unshift(moved);
          setDirty(true); renderPhotos();
        });
        main.appendChild(makeMain);
      }
      item.appendChild(main);

      const controls = document.createElement("div");
      controls.className = "photo-controls";
      const up = document.createElement("button");
      up.type = "button"; up.className = "icon-btn"; up.textContent = "↑";
      up.setAttribute("aria-label", "Move photo " + (index + 1) + " up");
      up.disabled = index === 0;
      up.addEventListener("click", () => movePhoto(index, -1));
      const down = document.createElement("button");
      down.type = "button"; down.className = "icon-btn"; down.textContent = "↓";
      down.setAttribute("aria-label", "Move photo " + (index + 1) + " down");
      down.disabled = index === draftPhotos.length - 1;
      down.addEventListener("click", () => movePhoto(index, 1));
      const remove = document.createElement("button");
      remove.type = "button"; remove.className = "icon-btn remove"; remove.textContent = "✕";
      remove.setAttribute("aria-label", "Delete photo " + (index + 1));
      remove.addEventListener("click", () => {
        draftPhotos.splice(index, 1);
        setDirty(true);
        renderPhotos();
      });
      controls.append(up, down, remove);
      item.appendChild(controls);
      els.photoList.appendChild(item);
    });
  }

  function movePhoto(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= draftPhotos.length) return;
    const [moved] = draftPhotos.splice(index, 1);
    draftPhotos.splice(target, 0, moved);
    setDirty(true);
    renderPhotos();
  }

  function fillForm(car) {
    els.title.value = car.title || "";
    els.make.value = car.make || "";
    els.model.value = car.model || "";
    els.year.value = car.year || "";
    els.status.value = car.status || "draft";
    els.price.value = car.price === null || car.price === undefined ? "" : car.price;
    els.description.value = car.description || "";
    els.video.value = car.videoUrl || "";
    draftPhotos = inv.normalizePhotos(car.photos);
    renderPhotos();
    els.formError.hidden = true;
    els.photoStatus.textContent = "";
  }

  function openEditor(car, isNew) {
    editingId = isNew ? null : car.id;
    savedSnapshot = isNew ? null : JSON.parse(JSON.stringify(car));
    els.editorHeading.textContent = isNew ? "Add a car" : "Edit car";
    els.deleteBtn.hidden = isNew;
    fillForm(car);
    setDirty(false);
    els.editor.hidden = false;
    renderList();
    els.editor.scrollIntoView({ behavior: "smooth", block: "start" });
    els.title.focus({ preventScroll: true });
  }

  function closeEditor() {
    editingId = null;
    savedSnapshot = null;
    draftPhotos = [];
    setDirty(false);
    els.editor.hidden = true;
    renderList();
  }

  function confirmDiscard() {
    if (!dirty) return true;
    return window.confirm("You have unsaved changes. Discard them?");
  }

  function selectCar(id) {
    if (id === editingId) return;
    if (!confirmDiscard()) return;
    const car = cars.find((c) => c.id === id);
    if (car) openEditor(car, false);
  }

  async function refreshList() {
    cars = await inv.listCars();
    renderList();
  }

  function readForm() {
    const car = {
      id: editingId || undefined,
      title: els.title.value.trim(),
      make: els.make.value.trim(),
      model: els.model.value.trim(),
      year: els.year.value === "" ? null : Number(els.year.value),
      price: els.price.value === "" ? null : Number(els.price.value),
      description: els.description.value.trim(),
      videoUrl: els.video.value.trim(),
      status: els.status.value,
      sample: savedSnapshot ? Boolean(savedSnapshot.sample) : false,
      photos: [...draftPhotos],
      createdAt: savedSnapshot ? savedSnapshot.createdAt : undefined
    };
    // An edited sample becomes a real listing (price/status shown on
    // the homepage); drop the untouched sample boilerplate text too.
    car.sample = inv.resolveSampleFlag(savedSnapshot, car);
    if (savedSnapshot && savedSnapshot.sample && !car.sample &&
        car.description === String(savedSnapshot.description || "").trim() &&
        /sample/i.test(car.description)) {
      car.description = "";
    }
    return car;
  }

  function validate(car) {
    if (!car.title) return "Please add a title.";
    if (!car.make) return "Please add the make.";
    if (!car.model) return "Please add the model.";
    if (!car.year || car.year < 1950 || car.year > 2100) return "Please add a valid year.";
    if (!inv.isValidVideoUrl(car.videoUrl)) {
      return "The video link must be a full https:// link (YouTube, Instagram or TikTok), or leave it empty.";
    }
    if (car.price !== null && (Number.isNaN(car.price) || car.price < 0)) {
      return "Price cannot be negative. Leave it empty for “Ask for price”.";
    }
    return null;
  }

  // Downscale/compress uploads so IndexedDB stays small.
  function processPhoto(file) {
    return new Promise((resolve, reject) => {
      if (!file.type.startsWith("image/")) {
        reject(new Error(file.name + " is not an image."));
        return;
      }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const maxSide = 1600;
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(inv.normalizePhoto(canvas.toDataURL("image/jpeg", 0.82)));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Could not read " + file.name + "."));
      };
      img.src = url;
    });
  }

  els.photosInput.addEventListener("change", async () => {
    const files = [...els.photosInput.files];
    els.photosInput.value = "";
    if (!files.length) return;
    els.photoStatus.textContent = "Adding " + files.length + " photo(s)…";
    const errors = [];
    for (const file of files) {
      try {
        draftPhotos.push(await processPhoto(file));
      } catch (err) {
        errors.push(err.message);
      }
    }
    setDirty(true);
    renderPhotos();
    els.photoStatus.textContent = errors.length
      ? errors.join(" ")
      : "Photos added. Remember to save changes.";
  });

  els.form.addEventListener("input", () => setDirty(true));

  els.form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const car = readForm();
    const error = validate(car);
    if (error) {
      els.formError.textContent = error;
      els.formError.hidden = false;
      return;
    }
    els.formError.hidden = true;
    try {
      const saved = await inv.saveCar(car);
      await refreshList();
      editingId = saved.id;
      savedSnapshot = JSON.parse(JSON.stringify(saved));
      els.editorHeading.textContent = "Edit car";
      els.deleteBtn.hidden = false;
      setDirty(false);
      renderList();
      showMessage(
        "Saved “" + saved.title + "” in this browser only." +
        (saved.status === "draft"
          ? " It is a draft, so it will not show on the homepage."
          : " Open the homepage in this browser to preview it."),
        "success"
      );
    } catch (err) {
      const full = err && (err.name === "QuotaExceededError" ||
        /quota|storage.*full|exceeded/i.test(String(err.message || "")));
      els.formError.textContent = full
        ? "Browser storage is full, so this car could not be saved. Your previously saved version is unchanged and everything you typed is still here. Delete some photos or other cars, then save again."
        : "Could not save: " + err.message + " Your previously saved version is unchanged and your changes are still in the form.";
      els.formError.hidden = false;
      showMessage(els.formError.textContent, "error");
    }
  });

  els.cancel.addEventListener("click", () => {
    if (savedSnapshot) {
      fillForm(savedSnapshot);
      setDirty(false);
      showMessage("Changes cancelled. The saved version is unchanged.", "");
    } else {
      if (!confirmDiscard()) return;
      closeEditor();
      showMessage("New car cancelled. Nothing was saved.", "");
    }
  });

  els.deleteBtn.addEventListener("click", async () => {
    if (!editingId) return;
    const car = cars.find((c) => c.id === editingId);
    const name = car ? car.title : "this car";
    if (!window.confirm("Delete “" + name + "” from this browser? This cannot be undone.")) return;
    try {
      await inv.deleteCar(editingId);
      closeEditor();
      await refreshList();
      showMessage("Deleted “" + name + "” from this browser.", "success");
    } catch (err) {
      showMessage("Could not delete: " + err.message, "error");
    }
  });

  els.addCar.addEventListener("click", () => {
    if (!confirmDiscard()) return;
    openEditor(
      { title: "", make: "", model: "", year: "", price: null, description: "", videoUrl: "", status: "available", photos: [] },
      true
    );
  });

  window.addEventListener("beforeunload", (event) => {
    if (dirty) {
      event.preventDefault();
      event.returnValue = "";
    }
  });

  (async () => {
    try {
      await inv.seedIfEmpty();
      await refreshList();
    } catch (err) {
      els.listLoading.hidden = true;
      showMessage(
        "Local storage is unavailable (" + err.message + "). " +
        "Open this page through a local server (not as a file) in a normal browser window.",
        "error"
      );
    }
  })();
})();
