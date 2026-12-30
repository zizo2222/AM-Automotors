/* AM Automotive — local inventory (frontend-only test phase)
   Persists cars in IndexedDB in this browser only.
   No backend, no auth, no external service. */
(() => {
  const DB_NAME = "am-automotive-local";
  const DB_VERSION = 1;
  const STORE = "cars";

  const SEED_CARS = [
    {
      id: "porsche-911-turbo-s",
      title: "Porsche 911 Turbo S",
      make: "Porsche",
      model: "911 Turbo S",
      year: 2024,
      price: null,
      description: "Grand Touring Coupe. Editorial sample entry.",
      status: "available",
      sample: true,
      photos: [
        "https://images.unsplash.com/photo-1594502184342-2e12f877aa73?auto=format&fit=crop&w=1200&q=85"
      ]
    },
    {
      id: "mercedes-amg-gt",
      title: "Mercedes-AMG GT Black Series",
      make: "Mercedes-AMG",
      model: "GT Black Series",
      year: 2022,
      price: null,
      description: "Track Coupe. Editorial sample entry.",
      status: "available",
      sample: true,
      photos: [
        "https://images.unsplash.com/photo-1627440829335-b42fba2a15dd?auto=format&fit=crop&w=1200&q=85"
      ]
    },
    {
      id: "bmw-m4-competition",
      title: "BMW M4 Competition",
      make: "BMW",
      model: "M4 Competition",
      year: 2024,
      price: null,
      description: "Performance Coupe. Editorial sample entry.",
      status: "available",
      sample: true,
      photos: [
        "https://images.unsplash.com/photo-1617531653332-bd46c24f2068?auto=format&fit=crop&w=1200&q=85"
      ]
    }
  ];

  let dbPromise = null;

  function openDb() {
    if (!("indexedDB" in window)) {
      return Promise.reject(new Error("IndexedDB is not available in this browser."));
    }
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE)) {
            db.createObjectStore(STORE, { keyPath: "id" });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    }
    return dbPromise;
  }

  function run(mode, operation) {
    return openDb().then(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(STORE, mode);
          const store = tx.objectStore(STORE);
          let result;
          const request = operation(store);
          if (request) {
            request.onsuccess = () => { result = request.result; };
            request.onerror = () => reject(request.error);
          }
          tx.oncomplete = () => resolve(result);
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error || new Error("Transaction aborted."));
        })
    );
  }

  // Photos were plain data-URL strings, then { src, adjust }.
  // Now: { src (original), card, profile (cropped data URLs),
  //        crops: { card: {x,y,zoom}, profile: {x,y,zoom} }, adjust (legacy) }.
  // All fields optional; old records load unchanged.
  function normalizeCrop(c) {
    if (!c || typeof c !== "object") return null;
    const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
    return {
      x: Math.max(0, Math.min(1, num(c.x, 0.5))),
      y: Math.max(0, Math.min(1, num(c.y, 0.5))),
      zoom: Math.max(1, Math.min(3, num(c.zoom, 1)))
    };
  }

  function normalizePhoto(photo) {
    if (!photo) return null;
    if (typeof photo === "string") {
      return { src: photo, adjust: { x: 0, y: 0, zoom: 1, rotate: 0 } };
    }
    const a = photo.adjust || {};
    const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
    const out = {
      src: String(photo.src || ""),
      adjust: {
        x: Math.max(-60, Math.min(60, num(a.x, 0))),
        y: Math.max(-60, Math.min(60, num(a.y, 0))),
        zoom: Math.max(1, Math.min(3, num(a.zoom, 1))),
        rotate: num(a.rotate, 0)
      }
    };
    if (photo.card) out.card = String(photo.card);
    if (photo.profile) out.profile = String(photo.profile);
    const crops = {};
    const cc = normalizeCrop(photo.crops && photo.crops.card);
    const cp = normalizeCrop(photo.crops && photo.crops.profile);
    if (cc) crops.card = cc;
    if (cp) crops.profile = cp;
    if (cc || cp) out.crops = crops;
    return out;
  }

  function normalizePhotos(photos) {
    return (Array.isArray(photos) ? photos : [])
      .map(normalizePhoto)
      .filter((p) => p && p.src);
  }

  // CSS transform that reproduces the owner's legacy framing inside an
  // overflow-hidden frame. Extra scale keeps the frame covered when rotated.
  function photoTransform(photo) {
    const p = normalizePhoto(photo);
    if (!p) return "";
    const { x, y, zoom, rotate } = p.adjust;
    const rad = (rotate * Math.PI) / 180;
    const a = 4 / 3; // frame aspect the adjustment was made in
    const cover = Math.max(
      (a * Math.abs(Math.cos(rad)) + Math.abs(Math.sin(rad))) / a,
      a * Math.abs(Math.sin(rad)) + Math.abs(Math.cos(rad))
    );
    return "translate(" + x + "%, " + y + "%) scale(" + (zoom * cover).toFixed(4) +
      ") rotate(" + rotate + "deg)";
  }

  // What to display for a format ("card" | "profile"): the generated
  // cropped image when present (no transform needed), otherwise the
  // original with the legacy adjust transform as fallback.
  function photoDisplay(photo, format) {
    const p = normalizePhoto(photo);
    if (!p) return { src: "", transform: "" };
    if (format && p[format]) return { src: p[format], transform: "" };
    return { src: p.src, transform: photoTransform(p) };
  }

  const ALLOWED_VIDEO_HOSTS = [
    "youtube.com",
    "youtu.be",
    "instagram.com",
    "tiktok.com"
  ];

  function isValidVideoUrl(value) {
    if (!value) return true; // optional
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== "https:") return false;
      const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
      return ALLOWED_VIDEO_HOSTS.some(
        (allowed) => host === allowed || host.endsWith("." + allowed)
      );
    } catch (e) {
      return false;
    }
  }

  function normalize(car) {
    const now = new Date().toISOString();
    return {
      id: car.id || ("car-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8)),
      title: String(car.title || "").trim(),
      make: String(car.make || "").trim(),
      model: String(car.model || "").trim(),
      year: Number(car.year) || null,
      price: car.price === null || car.price === undefined || car.price === "" ? null : Number(car.price),
      description: String(car.description || "").trim(),
      status: ["draft", "available", "reserved", "sold"].includes(car.status) ? car.status : "draft",
      sample: Boolean(car.sample),
      photos: normalizePhotos(car.photos),
      videoUrl: String(car.videoUrl || "").trim(),
      createdAt: car.createdAt || now,
      updatedAt: now
    };
  }

  // Remember that seeding already happened, so deleting every car
  // does not bring the sample cars back on the next manage visit.
  const SEEDED_KEY = "am-automotive-seeded-v1";
  function hasSeeded() {
    try { return window.localStorage.getItem(SEEDED_KEY) === "1"; }
    catch (e) { return false; }
  }
  function markSeeded() {
    try { window.localStorage.setItem(SEEDED_KEY, "1"); } catch (e) { /* ignore */ }
  }

  function sameCrop(a, b) {
    if (!a && !b) return true;
    if (!a || !b) return false;
    return a.x === b.x && a.y === b.y && a.zoom === b.zoom;
  }

  function sameAdjust(a, b) {
    if (!a && !b) return true;
    if (!a || !b) return false;
    return a.x === b.x && a.y === b.y && a.zoom === b.zoom && a.rotate === b.rotate;
  }

  // Fast string comparison that avoids JSON.stringify on large base64 data URLs.
  function sameDataRef(a, b) {
    if (a === b) return true;
    if (!a || !b || a.length !== b.length) return false;
    if (a.length <= 256) return a === b;
    return a.slice(0, 64) === b.slice(0, 64) && a.slice(-64) === b.slice(-64);
  }

  function photosEqual(listA, listB) {
    const a = normalizePhotos(listA);
    const b = normalizePhotos(listB);
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      const pa = a[i];
      const pb = b[i];
      if (!sameDataRef(pa.src, pb.src)) return false;
      if (!sameDataRef(pa.card || "", pb.card || "")) return false;
      if (!sameDataRef(pa.profile || "", pb.profile || "")) return false;
      if (!sameAdjust(pa.adjust, pb.adjust)) return false;
      const ca = pa.crops || {};
      const cb = pb.crops || {};
      if (!sameCrop(ca.card, cb.card) || !sameCrop(ca.profile, cb.profile)) return false;
    }
    return true;
  }

  // Editing a sample car (price, status, photos, ...) turns it into a
  // real listing; saving it unchanged keeps it labelled Sample.
  function resolveSampleFlag(snapshot, car) {
    if (!snapshot || !snapshot.sample) return Boolean(car.sample);
    const fields = ["title", "make", "model", "year", "price",
      "description", "status", "videoUrl"];
    const norm = (c, f) => {
      const v = c[f];
      if (f === "year" || f === "price") return v === "" || v == null ? null : Number(v);
      return String(v || "").trim();
    };
    const changed = fields.some((f) => norm(snapshot, f) !== norm(car, f)) ||
      !photosEqual(snapshot.photos, car.photos);
    return !changed;
  }

  async function seedIfEmpty() {
    const existing = await run("readonly", (store) => store.getAll());
    if (existing && existing.length > 0) { markSeeded(); return existing; }
    if (hasSeeded()) return [];
    const now = new Date().toISOString();
    const seeds = SEED_CARS.map((car, i) => ({
      ...car,
      createdAt: now,
      updatedAt: now,
      sortOrder: i
    }));
    await run("readwrite", (store) => {
      seeds.forEach((car) => store.put(car));
      return null;
    });
    markSeeded();
    return seeds;
  }

  async function listCars() {
    const cars = (await run("readonly", (store) => store.getAll())) || [];
    // Migrate old saved cars on read: string photos -> objects, no video link.
    cars.forEach((car) => {
      car.photos = normalizePhotos(car.photos);
      car.videoUrl = String(car.videoUrl || "");
    });
    return cars.sort((a, b) =>
      String(a.createdAt || "").localeCompare(String(b.createdAt || "")) ||
      String(a.title).localeCompare(String(b.title))
    );
  }

  function getCar(id) {
    return run("readonly", (store) => store.get(id));
  }

  async function saveCar(car) {
    const record = normalize(car);
    if (car.createdAt) record.createdAt = car.createdAt;
    await run("readwrite", (store) => store.put(record));
    return record;
  }

  function deleteCar(id) {
    return run("readwrite", (store) => store.delete(id));
  }

  function formatPrice(price) {
    if (price === null || price === undefined || price === "") return "Ask for price";
    return "EGP " + Number(price).toLocaleString("en-EG");
  }

  window.AMLocalInventory = {
    seedIfEmpty,
    listCars,
    getCar,
    saveCar,
    deleteCar,
    formatPrice,
    normalizePhoto,
    normalizePhotos,
    photoTransform,
    photoDisplay,
    normalizeCrop,
    isValidVideoUrl,
    hasSeeded,
    markSeeded,
    resolveSampleFlag
  };
})();
