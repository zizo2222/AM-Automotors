(() => {
  const VEHICLES = {
    "porsche-911-turbo-s": {
      name: "Porsche 911 Turbo S",
      subtitle: "2024 · Grand Touring Coupe (Sample)",
      image: "https://images.unsplash.com/photo-1594502184342-2e12f877aa73?auto=format&fit=crop&w=1200&q=85",
      alt: "Silver Porsche 911 Turbo S coupe parked outdoors under overcast skies",
      specs: [
        { label: "Model Year", value: "2024" },
        { label: "Body Style", value: "2-Door Coupe" },
        { label: "Status", value: "Sample Showcase" },
        { label: "Pricing", value: "Not Listed" }
      ]
    },
    "mercedes-amg-gt": {
      name: "Mercedes-AMG GT Black Series",
      subtitle: "2022 · Track Coupe (Sample)",
      image: "https://images.unsplash.com/photo-1627440829335-b42fba2a15dd?auto=format&fit=crop&w=1200&q=85",
      alt: "Matte black Mercedes-AMG GT sports car front profile against concrete silos",
      specs: [
        { label: "Model Year", value: "2022" },
        { label: "Body Style", value: "2-Door Coupe" },
        { label: "Status", value: "Sample Showcase" },
        { label: "Pricing", value: "Not Listed" }
      ]
    },
    "bmw-m4-competition": {
      name: "BMW M4 Competition",
      subtitle: "2024 · Performance Coupe (Sample)",
      image: "https://images.unsplash.com/photo-1617531653332-bd46c24f2068?auto=format&fit=crop&w=1200&q=85",
      alt: "Red BMW M4 Competition coupe parked outside a modern glass showroom",
      specs: [
        { label: "Model Year", value: "2024" },
        { label: "Body Style", value: "2-Door Coupe" },
        { label: "Status", value: "Sample Showcase" },
        { label: "Pricing", value: "Not Listed" }
      ]
    }
  };

  // Hero Video Respecting Reduced Motion
  const heroVideo = document.getElementById("hero-video");
  if (heroVideo) {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      heroVideo.pause();
      heroVideo.removeAttribute("autoplay");
    } else {
      heroVideo.play().catch(() => {
        // Autoplay may be blocked by browser policy; poster fallback stays visible.
      });
    }
  }

  // Sticky Header State
  const header = document.getElementById("site-header");
  const onScroll = () => {
    header.classList.toggle("scrolled", window.scrollY > 24);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  // Mobile Menu Toggle
  const menuToggle = document.getElementById("menu-toggle");
  const mobileMenu = document.getElementById("mobile-menu");

  const closeMobileMenu = () => {
    menuToggle.setAttribute("aria-expanded", "false");
    mobileMenu.hidden = true;
  };

  menuToggle.addEventListener("click", () => {
    const isExpanded = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!isExpanded));
    mobileMenu.hidden = isExpanded;
  });

  mobileMenu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeMobileMenu);
  });

  // Scroll Reveal Animations
  const revealItems = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    revealItems.forEach((item) => revealObserver.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  }

  // Active Navigation Highlight
  const sections = document.querySelectorAll("section[id]");
  const navLinks = document.querySelectorAll(".site-nav .nav-link[href^='#']");
  if ("IntersectionObserver" in window) {
    const navObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute("id");
            navLinks.forEach((link) => {
              link.classList.toggle("active", link.getAttribute("href") === `#${id}`);
            });
          }
        });
      },
      { threshold: 0.4 }
    );
    sections.forEach((section) => navObserver.observe(section));
  }

  // Vehicle Profile Modal
  const modal = document.getElementById("vehicle-modal");
  const modalImg = document.getElementById("modal-img");
  const modalTitle = document.getElementById("modal-title");
  const modalSubtitle = document.getElementById("modal-subtitle");
  const modalSpecs = document.getElementById("modal-specs");
  const modalClose = document.getElementById("modal-close");
  const modalDismiss = document.getElementById("modal-dismiss");
  let lastTrigger = null;

  const openModal = (vehicleId, trigger) => {
    const vehicle = VEHICLES[vehicleId];
    if (!vehicle) return;

    lastTrigger = trigger || null;
    // Sample cars: single photo, no video link.
    const thumbs = document.getElementById("modal-thumbs");
    if (thumbs) { thumbs.innerHTML = ""; thumbs.hidden = true; }
    const prev = document.getElementById("modal-prev");
    const next = document.getElementById("modal-next");
    if (prev) prev.hidden = true;
    if (next) next.hidden = true;
    const watch = document.getElementById("modal-watch");
    if (watch) { watch.removeAttribute("href"); watch.hidden = true; }
    modalImg.style.transform = "";
    modalImg.hidden = false;
    const mainFrame = modal.querySelector(".modal-main-frame");
    if (mainFrame) mainFrame.classList.remove("no-photo");
    modalImg.src = vehicle.image;
    modalImg.alt = vehicle.alt;
    modalTitle.textContent = vehicle.name;
    modalSubtitle.textContent = vehicle.subtitle;
    modalSpecs.innerHTML = vehicle.specs
      .map(
        (spec) => `
        <div>
          <dt class="modal-spec-label">${spec.label}</dt>
          <dd class="modal-spec-value">${spec.value}</dd>
        </div>`
      )
      .join("");

    modal.hidden = false;
    document.body.classList.add("modal-open");
    modalClose.focus();
  };

  const closeModal = () => {
    if (modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    if (lastTrigger) lastTrigger.focus();
  };

  document.querySelectorAll("[data-open-modal]").forEach((btn) => {
    btn.addEventListener("click", () => openModal(btn.dataset.openModal, btn));
  });

  modalClose.addEventListener("click", closeModal);
  modalDismiss.addEventListener("click", closeModal);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      const gallery = document.getElementById("photo-gallery");
      if (gallery && !gallery.hidden) return; // gallery handles its own Escape
      if (!modal.hidden) closeModal();
      if (!mobileMenu.hidden) closeMobileMenu();
    }
  });

  // Auto-Cycling Showroom Display in Location Card
  const showcase = document.getElementById("showroom-showcase");
  if (showcase) {
    const slides = Array.from(showcase.querySelectorAll(".showcase-slide"));
    const segments = Array.from(showcase.querySelectorAll(".progress-seg"));
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const INTERVAL_MS = 4500;
    let activeIndex = 0;

    const showSlide = (nextIndex) => {
      activeIndex = nextIndex;
      slides.forEach((slide, i) => {
        slide.classList.toggle("is-active", i === activeIndex);
      });
      segments.forEach((seg, i) => {
        seg.classList.remove("is-active", "is-complete");
        if (i < activeIndex) {
          seg.classList.add("is-complete");
        } else if (i === activeIndex) {
          // Force animation restart cleanly
          void seg.offsetWidth;
          seg.classList.add("is-active");
        }
      });
    };

    if (!reducedMotion && slides.length > 1) {
      window.setInterval(() => {
        showSlide((activeIndex + 1) % slides.length);
      }, INTERVAL_MS);
    }
  }

  // Copy Address Button
  const copyBtn = document.getElementById("copy-address-btn");
  const copyFeedback = document.getElementById("copy-feedback");
  const addressText =
    "Inside Chillout Auto Service, Gate 7, Abdel Hamid Badawy Extension, opposite the Military Academy, Cairo, Egypt.";

  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(addressText);
      copyFeedback.textContent = "Showroom address copied to clipboard.";
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = addressText;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "absolute";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      copyFeedback.textContent = "Showroom address copied to clipboard.";
    }

    window.setTimeout(() => {
      copyFeedback.textContent = "";
    }, 3500);
  });
})();
