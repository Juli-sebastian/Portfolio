(() => {
  gsap.registerPlugin(ScrollTrigger);

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* ---------- Smooth scroll ---------- */
  let lenis = null;
  if (window.Lenis && !reduced) {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach((a) =>
      a.addEventListener("click", (e) => {
        const t = $(a.getAttribute("href"));
        if (!t) return;
        e.preventDefault();
        lenis.scrollTo(t, { offset: 0, duration: 1.4 });
      })
    );
  }

  /* ---------- Scroll progress ---------- */
  gsap.to(".progress span", {
    scaleX: 1, ease: "none",
    scrollTrigger: { trigger: document.body, start: "top top", end: "bottom bottom", scrub: 0.3 },
  });

  /* ---------- Split bio into words ---------- */
  const bio = $(".bio");
  bio.innerHTML = bio.textContent.trim().split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(" ");
  const words = $$(".w", bio);

  /* ---------- 01 Shoot: pinned story ---------- */
  const portrait = $(".portrait"), pImg = $(".portrait img");

  gsap.from(portrait, { clipPath: "inset(100% 0 0 0)", duration: 1.4, ease: "power4.inOut", delay: 0.2 });

  if (!reduced) {
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: ".shoot", start: "top top", end: "+=260%", pin: ".shoot-pin", scrub: 0.6,
        invalidateOnRefresh: true,
      },
    });
    // 1) Portrait wächst zum Vollbild, "Shoot." weicht aus
    tl.to(".availability, .scroll-hint", { opacity: 0, duration: 0.15 }, 0)
      .to(portrait, {
        width: () => innerWidth, height: () => innerHeight, borderRadius: 0, duration: 1,
      }, 0)
      .to(pImg, { scale: 1, duration: 1 }, 0)
      // 2) Bild wird dunkel, Bio leuchtet Wort für Wort auf
      .to(pImg, { filter: "grayscale(1) brightness(.28)", duration: 0.6 }, 1)
      .to(words, { opacity: 1, stagger: 0.05, duration: 0.2 }, 1.15)
      .to({}, { duration: 0.6 }); // kurze Pause am Ende
  } else {
    gsap.set(words, { opacity: 1 });
  }

  /* ---------- Gallery teaser ---------- */
  if (!reduced) {
    gsap.fromTo(".gallery-frame img", { yPercent: -8 }, {
      yPercent: 8, ease: "none",
      scrollTrigger: { trigger: ".gallery-frame", start: "top bottom", end: "bottom top", scrub: true },
    });
    gsap.from(".gallery-copy > *", {
      y: 40, opacity: 0, stagger: 0.12, duration: 1, ease: "power3.out",
      scrollTrigger: { trigger: ".gallery-copy", start: "top 80%" },
    });
  }

  /* ---------- 02 Build: horizontale Projekt-Galerie ---------- */
  const track = $(".track"), cards = $$(".card"), cur = $(".build-count .cur");
  $(".build-count .tot").textContent = String(cards.length).padStart(2, "0");
  const dist = () => Math.max(0, track.scrollWidth - innerWidth);

  gsap.to(track, {
    x: () => -dist(), ease: "none",
    scrollTrigger: {
      trigger: ".build-pin", start: "top top", end: () => "+=" + dist(),
      pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1,
      onUpdate: (s) => {
        const i = Math.round(s.progress * (cards.length - 1)) + 1;
        const v = String(i).padStart(2, "0");
        if (cur.textContent !== v) cur.textContent = v;
      },
    },
  });
  if (!reduced) {
    gsap.from(".build-head .mega", {
      yPercent: 40, opacity: 0, duration: 1, ease: "power3.out",
      scrollTrigger: { trigger: ".build", start: "top 70%" },
    });
  }

  /* ---------- 03 Ship: Hintergrund kippt auf Hell ---------- */
  if (!reduced) {
    gsap.to(document.documentElement, {
      "--bg": "rgb(241,238,230)", "--fg": "rgb(14,14,13)",
      "--muted": "rgba(14,14,13,.55)", "--line": "rgba(14,14,13,.18)",
      ease: "none",
      scrollTrigger: { trigger: ".ship", start: "top 85%", end: "top 25%", scrub: true },
    });
    gsap.from(".ship .cta, .ship-links", {
      y: 30, opacity: 0, stagger: 0.15, duration: 0.9, ease: "power3.out",
      scrollTrigger: { trigger: ".ship", start: "top 20%" },
    });
  }

  /* ---------- Projekt-Detailansicht ---------- */
  const PROJECTS = [
    { desc: "Der visuelle Elterngeld-Planer für Paare: live berechnen, wie viel Elterngeld es gibt, und keine Partnermonate mehr verschenken.",
      points: ["Live-Berechnung für beide Partner", "Vorausgefülltes PDF für die Antragstellung", "Aktuell als Demo- bzw. Beta-Version online"],
      tags: ["Web App", "Firebase"] },
    { desc: "Web-App für Reisegruppen: gemeinsame Ausgaben erfassen und am Ende fair aufteilen.",
      points: ["Ausgaben pro Reise festhalten", "Automatische Aufteilung zwischen allen Mitreisenden"],
      tags: ["Travel", "Expense Splitting"] },
    { desc: "Progressive Web App für einen 12-Wochen-Plan zum Muskelaufbau bei gleichzeitigem Fettabbau (Recomp): Bodyweight-Training, Ernährung und Fortschritt an einem Ort.",
      points: ["Training in drei Phasen mit Wochenübersicht", "Kalorien- und Makro-Rechner", "KI-generierter Wochenplan", "Fortschritt mit Messwerten und Fotos"],
      tags: ["Fitness", "PWA", "Workout Tracker"] },
    { desc: "Langzeit-Planer, der große Ziele in überschaubare Schritte übersetzt: von der Vision über Etappen bis zur Tagesansicht.",
      points: ["Vision als Ausgangspunkt", "Etappen für den Weg dorthin", "Ansicht „Heute“ für den nächsten Schritt"],
      tags: ["Langzeit-Planer", "Web App"] },
    { desc: "Layout-Werkzeug im Browser, um Zines zu gestalten und ohne Druckfehler als PDF auszugeben.",
      points: ["Formate A4, A5, US Letter und Quadrat", "Bilder, Text, Formen, Hilfslinien und Doppelseiten", "PDF-Export mit 3 mm Beschnitt, Schnittmarken und 300 DPI"],
      tags: ["Design Tool", "PDF Export", "Fabric.js"] },
    { desc: "Mein Foto-Portfolio: kommerzielle Hotelfotografie aus ganz Europa und KI-gestützte Konzept-Kampagnen.",
      points: ["Echte Aufträge und kreative Experimente", "Alben mit eigenem Admin-Bereich"],
      tags: ["Photography", "AI Images"] },
  ];
  const modal = $(".modal"), mPanel = $(".modal-panel"), mImg = $(".modal-media img");
  let idx = 0, lastFocus = null;

  const fill = (i) => {
    idx = (i + cards.length) % cards.length;
    const c = cards[idx], p = PROJECTS[idx];
    mImg.src = $("img", c).getAttribute("src");
    mImg.alt = $("h3", c).textContent;
    $("#m-no").textContent = String(idx + 1).padStart(2, "0");
    $("#m-tot").textContent = String(cards.length).padStart(2, "0");
    $("#m-title").textContent = $("h3", c).textContent;
    $(".modal-desc").textContent = p.desc;
    $(".modal-points").innerHTML = p.points.map((t) => `<li>${t}</li>`).join("");
    $(".modal-tags").innerHTML = p.tags.map((t) => `<span>${t}</span>`).join("");
    $("#m-link").href = c.href;
  };
  const swap = (i) => {
    gsap.to(".modal-info > *", { opacity: 0, y: 10, duration: 0.18, onComplete: () => {
      fill(i);
      gsap.fromTo(".modal-info > *", { opacity: 0, y: 16 }, { opacity: 1, y: 0, stagger: 0.05, duration: 0.5, ease: "power3.out" });
    } });
    gsap.fromTo(mImg, { scale: 1.08, opacity: 0.4 }, { scale: 1, opacity: 1, duration: 0.7, ease: "power3.out" });
  };
  const openModal = (i) => {
    lastFocus = document.activeElement;
    fill(i);
    modal.hidden = false;
    if (lenis) lenis.stop(); else document.documentElement.style.overflow = "hidden";
    gsap.fromTo(".modal-backdrop", { opacity: 0 }, { opacity: 1, duration: 0.4 });
    gsap.fromTo(mPanel, { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: "power3.out" });
    gsap.fromTo(mImg, { scale: 1.15 }, { scale: 1, duration: 1, ease: "power3.out" });
    gsap.fromTo(".modal-info > *", { opacity: 0, y: 20 }, { opacity: 1, y: 0, stagger: 0.07, duration: 0.6, delay: 0.15, ease: "power3.out" });
    $(".modal-close").focus({ preventScroll: true });
  };
  const closeModal = () => {
    if (modal.hidden) return;
    gsap.to(".modal-backdrop", { opacity: 0, duration: 0.3 });
    gsap.to(mPanel, { y: 40, opacity: 0, duration: 0.3, ease: "power2.in", onComplete: () => {
      modal.hidden = true;
      if (lenis) lenis.start(); else document.documentElement.style.overflow = "";
      if (lastFocus) lastFocus.focus({ preventScroll: true });
    } });
  };

  cards.forEach((c, i) => c.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // neuer Tab bleibt möglich
    e.preventDefault();
    openModal(i);
  }));
  $$("[data-close]", modal).forEach((el) => el.addEventListener("click", closeModal));
  $("[data-prev]", modal).addEventListener("click", () => swap(idx - 1));
  $("[data-next]", modal).addEventListener("click", () => swap(idx + 1));
  addEventListener("keydown", (e) => {
    if (modal.hidden) return;
    if (e.key === "Escape") closeModal();
    if (e.key === "ArrowRight") swap(idx + 1);
    if (e.key === "ArrowLeft") swap(idx - 1);
    if (e.key === "Tab") { // Fokus im Dialog halten
      const f = $$("button, a[href]", modal).filter((el) => el.offsetParent);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------- Cursor + magnetischer Button ---------- */
  if (fine) {
    const cursor = $(".cursor"), label = $("span", cursor);
    const cx = gsap.quickTo(cursor, "x", { duration: 0.4, ease: "power3" });
    const cy = gsap.quickTo(cursor, "y", { duration: 0.4, ease: "power3" });
    addEventListener("mousemove", (e) => { cx(e.clientX); cy(e.clientY); });
    $$("[data-cursor]").forEach((el) => {
      el.addEventListener("mouseenter", () => {
        label.textContent = el.dataset.cursor;
        cursor.classList.add("on");
        gsap.to(cursor, { scale: 1, duration: 0.4, ease: "back.out(1.6)" });
      });
      el.addEventListener("mouseleave", () => {
        gsap.to(cursor, { scale: 0, duration: 0.25, onComplete: () => cursor.classList.remove("on") });
      });
    });

    $$("[data-magnet]").forEach((el) => {
      const mx = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3" });
      const my = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3" });
      el.addEventListener("mousemove", (e) => {
        const r = el.getBoundingClientRect();
        mx((e.clientX - r.left - r.width / 2) * 0.3);
        my((e.clientY - r.top - r.height / 2) * 0.4);
      });
      el.addEventListener("mouseleave", () => { mx(0); my(0); });
    });
  }

  /* ---------- Berlin-Uhr ---------- */
  const clock = $("#clock");
  const tick = () => {
    clock.textContent = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }).format(new Date());
  };
  tick(); setInterval(tick, 15000);

  /* ---------- Chapter label in nav ---------- */
  const navNum = $(".nav-num"), navName = $(".nav-name");
  const setChapter = (num, name) => {
    if (navName.textContent === name) return;
    gsap.fromTo(".nav-chapter", { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: "power3.out" });
    navNum.textContent = num; navName.textContent = name;
  };
  [
    ["#shoot", "#build", "01", "Shoot"],
    ["#build", "#ship", "02", "Build"],
    ["#ship", null, "03", "Ship"],
  ].forEach(([from, to, num, name]) => {
    ScrollTrigger.create({
      trigger: from,
      start: from === "#shoot" ? "top top" : "top 60%",
      endTrigger: to || from,
      end: to ? "top 60%" : "max",
      onToggle: (s) => s.isActive && setChapter(num, name),
    });
  });

  addEventListener("load", () => ScrollTrigger.refresh());
})();
