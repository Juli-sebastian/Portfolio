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

  /* ---------- Gallery: 3D-Karussell ---------- */
  const cf = $(".cf"), cfCards = $$(".cf-card"), N = cfCards.length;
  const lb = $(".lb"), lbStage = $(".lb-stage"), lbCap = $(".lb-cap");
  const state = { pos: 2 };
  let current = 2, dragging = false, moved = false, inView = false;

  const render = () => {
    const cw = cfCards[0].offsetWidth, gap = cw * (innerWidth < 800 ? 0.72 : 0.62);
    cfCards.forEach((el, i) => {
      const d = i - state.pos, ad = Math.abs(d);
      const rot = Math.max(-1, Math.min(1, d)) * -52 * Math.min(1, ad * 1.2 > 1 ? 1 : ad * 1.2);
      const x = d * gap + Math.sign(d) * Math.min(ad, 1) * cw * 0.34;
      const z = -Math.min(ad, 3) * 120 - (ad < 1 ? ad * 80 : 80);
      const s = 1 - Math.min(ad, 3) * 0.04;
      el.style.transform = `translate3d(calc(-50% + ${x}px), 0, ${z}px) rotateY(${rot}deg) scale(${s})`;
      el.style.opacity = Math.max(0, 1 - Math.max(0, ad - 0.4) * 0.34);
      el.style.zIndex = 100 - Math.round(ad * 10);
      el.style.pointerEvents = ad > 3.2 ? "none" : "auto";
      el.querySelector(".cf-cap").style.opacity = Math.max(0, 1 - ad * 1.1);
    });
    const c = Math.max(0, Math.min(N - 1, Math.round(state.pos)));
    if (c !== current) { current = c; }
    $("#cf-cur").textContent = String(current + 1).padStart(2, "0");
    syncVideo();
  };
  function syncVideo() {
    cfCards.forEach((el, i) => {
      const v = el.querySelector("video");
      if (!v) return;
      const on = i === current && inView && !reduced && lb.hidden;
      if (on && v.paused) v.play().catch(() => {});
      if (!on && !v.paused) v.pause();
    });
  }
  $("#cf-tot").textContent = String(N).padStart(2, "0");

  const goTo = (i, dur = 0.9) => {
    const t = Math.max(0, Math.min(N - 1, i));
    gsap.killTweensOf(state);
    if (reduced) { state.pos = t; render(); return; }
    gsap.to(state, { pos: t, duration: dur, ease: "power3.out", onUpdate: render });
  };

  // Einflug beim ersten Sichtkontakt
  state.pos = 2;
  render();
  if (!reduced) {
    ScrollTrigger.create({
      trigger: cf, start: "top 85%", once: true,
      onEnter: () => { state.pos = 0; render(); gsap.to(state, { pos: 2, duration: 1.8, ease: "power3.inOut", onUpdate: render }); },
    });
    gsap.set(cfCards, { opacity: 0 });
  }
  ScrollTrigger.create({ trigger: cf, start: "top bottom", end: "bottom top", onToggle: (s) => { inView = s.isActive; syncVideo(); } });
  addEventListener("resize", render);

  // Ziehen (Maus + Touch)
  let sx = 0, sp = 0, lastX = 0, lastT = 0, vel = 0;
  cf.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    gsap.killTweensOf(state);
    dragging = true; moved = false; sx = lastX = e.clientX; sp = state.pos; lastT = performance.now(); vel = 0;
    
  });
  cf.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - sx;
    if (e.pointerType === "mouse" && e.buttons === 0) { endDrag(); return; }
    if (!moved) {
      if (Math.abs(dx) <= 6) return;
      moved = true;
      cf.setPointerCapture(e.pointerId); cf.classList.add("drag");
    }
    const step = cfCards[0].offsetWidth * 0.55;
    state.pos = Math.max(-0.3, Math.min(N - 0.7, sp - dx / step));
    const now = performance.now(), dt = Math.max(1, now - lastT);
    vel = ((lastX - e.clientX) / step) / dt * 1000; lastX = e.clientX; lastT = now;
    render();
  });
  const endDrag = () => {
    if (!dragging) return;
    dragging = false; cf.classList.remove("drag");
    if (!moved) goTo(Math.round(state.pos), 0.4);
    if (moved) goTo(Math.round(state.pos + Math.max(-1.5, Math.min(1.5, vel * 0.25))), 0.8);
  };
  cf.addEventListener("pointerup", endDrag);
  cf.addEventListener("pointercancel", endDrag);

  // Klick: Seitenkarte holen, Mittelkarte öffnen
  cfCards.forEach((el, i) => {
    el.addEventListener("click", () => {
      if (moved) return;
      if (i === current) openLb(el); else goTo(i);
    });
    el.addEventListener("pointermove", () => {
      const lab = $(".cursor span"); if (lab) lab.textContent = i === current ? (el.dataset.video ? "Abspielen" : "Öffnen") : "Ansehen";
    });
  });
  cf.setAttribute("data-cursor", "Ziehen");

  $$("[data-cf]").forEach((b) => b.addEventListener("click", () => goTo(current + (b.dataset.cf === "next" ? 1 : -1))));
  addEventListener("keydown", (e) => {
    if (!lb.hidden) {
      if (e.key === "Escape") closeLb();
      if (e.key === "ArrowRight") showLb(shot + 1);
      if (e.key === "ArrowLeft") showLb(shot - 1);
      return;
    }
    if (!inView || !$(".modal").hidden) return;
    if (e.key === "Enter" && document.activeElement === cf) { e.preventDefault(); openLb(cfCards[current]); }
    if (e.key === "ArrowRight") goTo(current + 1);
    if (e.key === "ArrowLeft") goTo(current - 1);
  });
  // Horizontales Trackpad-Wischen
  let wheelAcc = 0, wheelLock = false;
  cf.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (wheelLock) return;
    wheelAcc += e.deltaX;
    if (Math.abs(wheelAcc) > 60) {
      goTo(current + (wheelAcc > 0 ? 1 : -1)); wheelAcc = 0; wheelLock = true;
      setTimeout(() => { wheelLock = false; }, 450);
    }
  }, { passive: false });

  // Großansicht: pro Album eine Bildstrecke
  let album = null, shot = 0;
  const lbPrev = $(".lb-prev"), lbNext = $(".lb-next");
  function showLb(i) {
    const d = album.dataset, n = d.video ? 1 : Number(d.count);
    shot = (i + n) % n;
    lbStage.innerHTML = d.video
      ? `<video src="${d.video}" controls autoplay loop muted playsinline></video>`
      : `<img src="${d.dir}/${String(shot + 1).padStart(2, "0")}.jpg" alt="${d.label}, Bild ${shot + 1}">`;
    const more = Number(d.total) > n
      ? ` · <a href="https://gallery-ruddy-six.vercel.app/" target="_blank" rel="noopener">alle ${d.total} in der Gallery</a>` : "";
    lbCap.innerHTML = `<span>${d.label} · ${d.meta}</span>` + (n > 1 ? `<span>${shot + 1} / ${n}${more}</span>` : "");
    lbPrev.hidden = lbNext.hidden = n < 2;
  }
  function openLb(el) {
    album = el;
    lb.hidden = false;
    showLb(0);
    syncVideo();
    if (lenis) lenis.stop(); else document.documentElement.style.overflow = "hidden";
    gsap.fromTo(".lb-backdrop", { opacity: 0 }, { opacity: 1, duration: 0.35 });
    gsap.fromTo(".lb-fig", { scale: 0.94, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: "power3.out" });
    $(".lb-close").focus({ preventScroll: true });
  }
  function closeLb() {
    if (lb.hidden) return;
    gsap.to(".lb-fig, .lb-backdrop", { opacity: 0, duration: 0.25, onComplete: () => {
      lb.hidden = true; lbStage.innerHTML = "";
      if (lenis) lenis.start(); else document.documentElement.style.overflow = "";
      cf.focus({ preventScroll: true });
      syncVideo();
    } });
  }
  $$("[data-lbclose]").forEach((el) => el.addEventListener("click", closeLb));
  lbPrev.addEventListener("click", () => showLb(shot - 1));
  lbNext.addEventListener("click", () => showLb(shot + 1));
  let swipeX = null;
  lbStage.addEventListener("pointerdown", (e) => { swipeX = e.clientX; });
  lbStage.addEventListener("pointerup", (e) => {
    if (swipeX !== null && Math.abs(e.clientX - swipeX) > 50 && !lbPrev.hidden) showLb(shot + (e.clientX < swipeX ? 1 : -1));
    swipeX = null;
  });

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
