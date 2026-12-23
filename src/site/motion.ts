/**
 * Scroll and pointer motion for the page: loader, smooth scroll, pinned
 * product chapters with hard clip-path wipes, line reveals, the manifesto
 * word highlight, the custom cursor and magnetic buttons.
 *
 * Everything here is progressive: the markup is readable without it, and
 * with prefers-reduced-motion only the static layout and still 3D remain.
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

import type { StageName, StageState } from "./three/stage";

const CHAPTERS: StageName[] = ["sonance", "vyron", "verixa"];
/** Share of a chapter's scroll spent wiping the next one in. */
const WIPE = 0.2;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

// Footer wordmark: scale the type so "JWT SMITH" fills the full width.
const fitFooter = () => {
  const box = document.querySelector<HTMLElement>(".footer-giant");
  const text = box?.querySelector<HTMLElement>("span");
  if (!box || !text) return;
  text.style.fontSize = "100px";
  const width = text.getBoundingClientRect().width;
  if (width > 0) text.style.fontSize = `${(100 * box.clientWidth) / width}px`;
};

export function initMotion(): () => void {
  const html = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobile = window.matchMedia("(max-width: 899px), (pointer: coarse)").matches;
  const abort = new AbortController();
  const signal = abort.signal;
  const cleanups: Array<() => void> = [() => abort.abort()];
  let disposed = false;

  const state: StageState = {
    hero: { p: 0, a: 0, v: true },
    sonance: { p: 0, a: 0, v: false },
    vyron: { p: 0, a: 0, v: false },
    verixa: { p: 0, a: 0, v: false },
  };

  const loader = document.querySelector<HTMLElement>(".loader");
  const hero = document.querySelector<HTMLElement>(".hero");

  fitFooter();
  window.addEventListener("resize", fitFooter, { signal });
  void document.fonts.ready.then(fitFooter);

  // The 3D code is a separate download, started after the page is interactive.
  const load3d = () => {
    import("./three/stage")
      .then((m) => {
        if (disposed) return;
        const stage = m.createStage(state, { mobile, still: reduced });
        cleanups.push(stage.dispose);
      })
      .catch((error: unknown) => console.error("3D stage failed to load", error));
  };

  const watch = (el: Element, onChange: (visible: boolean) => void, margin = "0px") => {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => onChange(e.isIntersecting)), {
      rootMargin: margin,
    });
    io.observe(el);
    cleanups.push(() => io.disconnect());
  };

  const dispose = () => {
    disposed = true;
    cleanups.forEach((fn) => fn());
  };

  /* ---------------- Static layout (reduced motion) ---------------- */
  if (reduced) {
    loader?.classList.add("gone");
    (["hero", ...CHAPTERS] satisfies StageName[]).forEach((name) => {
      state[name].a = 1;
      state[name].p = 0.6;
      const el = document.querySelector(`[data-stage="${name}"]`);
      if (el) watch(el, (v) => (state[name].v = v), "200px");
    });
    load3d();
    return dispose;
  }

  /* ---------------- Full motion ---------------- */
  html.classList.add("is-motion");
  cleanups.push(() => html.classList.remove("is-motion"));
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  const lenis = new Lenis({ lerp: 0.11 });
  lenis.on("scroll", () => ScrollTrigger.update());
  const raf = (time: number) => lenis.raf(time * 1000);
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);
  cleanups.push(() => {
    gsap.ticker.remove(raf);
    lenis.destroy();
  });

  // In-page links scroll smoothly.
  document.addEventListener(
    "click",
    (e) => {
      const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
      const id = link?.getAttribute("href") ?? "";
      const target = id.length > 1 ? document.querySelector<HTMLElement>(id) : null;
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { duration: 1.4 });
    },
    { signal },
  );

  const ctx = gsap.context(() => {
    // Loader: a simple counter, then the hero lines slide up and the letters land.
    const count = loader?.querySelector<HTMLElement>(".loader-count");
    const counter = { v: 0 };
    gsap.to(counter, {
      v: 100,
      duration: 1.3,
      ease: "power2.inOut",
      onUpdate: () => {
        if (count) count.textContent = String(Math.round(counter.v)).padStart(3, "0");
      },
      onComplete: () => {
        loader?.classList.add("done");
        hero?.classList.add("in");
        state.hero.a = 1;
      },
    });

    // Hero: big type drifts sideways as you scroll; the camera orbits with it.
    if (hero) {
      watch(hero, (v) => (state.hero.v = v));
      ScrollTrigger.create({
        trigger: hero,
        start: "top top",
        end: "bottom top",
        onUpdate: (self) => (state.hero.p = self.progress),
      });
      const drift = { trigger: hero, start: "top top", end: "bottom top", scrub: true };
      gsap.to(".hero-title .line:nth-child(1)", { xPercent: 5, ease: "none", scrollTrigger: drift });
      gsap.to(".hero-title .line:nth-child(3)", { xPercent: -5, ease: "none", scrollTrigger: drift });
    }

    // Section headings drift slightly; lines reveal from behind their mask.
    gsap.utils.toArray<HTMLElement>("[data-drift]").forEach((el) => {
      gsap.fromTo(
        el,
        { xPercent: 3 },
        { xPercent: -3, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } },
      );
    });
    const reveal = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add("in")),
      { threshold: 0.15 },
    );
    document.querySelectorAll("main [data-reveal], footer [data-reveal]").forEach((el) => {
      if (!el.closest(".hero") && !el.closest(".chapter")) reveal.observe(el);
    });
    cleanups.push(() => reveal.disconnect());

    // Product chapters: one pinned stage, 200vh of scroll per chapter.
    const wrap = document.querySelector<HTMLElement>(".chapters");
    const panels = gsap.utils.toArray<HTMLElement>(".chapter");
    if (wrap && panels.length === CHAPTERS.length) {
      let total = 0;
      let enter = 0;
      let inView = false;
      const typed = [false, false, false];

      const apply = () => {
        CHAPTERS.forEach((name, i) => {
          const panel = panels[i];
          if (!panel) return;
          const start = i - WIPE;
          const wipe = i === 0 ? 1 : clamp01((total - start) / WIPE);
          // Hard wipes, never fades: a circle for Vyron, a diagonal for Verixa.
          if (i === 1) {
            panel.style.clipPath = wipe >= 1 ? "none" : `circle(${(wipe * 150).toFixed(2)}vmax at 72% 58%)`;
          } else if (i === 2) {
            const x = 120 - 140 * wipe;
            panel.style.clipPath =
              wipe >= 1 ? "none" : `polygon(${x.toFixed(2)}% 0, 100% 0, 100% 100%, ${(x + 20).toFixed(2)}% 100%)`;
          }
          panel.style.visibility = wipe > 0 ? "visible" : "hidden";
          const covered = i < CHAPTERS.length - 1 && total >= i + 1;
          const s = state[name];
          s.v = inView && wipe > 0 && !covered;
          s.a = i === 0 ? clamp01(enter * 1.5) : clamp01((total - start) / (WIPE + 0.08));
          s.p = clamp01((total - start) / (1 + WIPE));

          // The object arrives first; the headline types in late.
          const now = total - i > (i === 0 ? 0.1 : 0.2);
          if (now === typed[i]) return;
          typed[i] = now;
          panel.classList.toggle("typed", now);
          const num = panel.querySelector<HTMLElement>(".chapter-num b");
          if (now && num) {
            const roll = { v: 0 };
            gsap.to(roll, {
              v: i + 1,
              duration: 0.7,
              ease: "steps(" + String((i + 1) * 3) + ")",
              onUpdate: () => (num.textContent = String(Math.ceil(roll.v)).padStart(2, "0")),
            });
          }
        });
      };

      watch(wrap, (v) => {
        inView = v;
        apply();
      });
      ScrollTrigger.create({
        trigger: wrap,
        start: "top bottom",
        end: "top top",
        onUpdate: (self) => {
          enter = self.progress;
          apply();
        },
      });
      ScrollTrigger.create({
        trigger: wrap,
        start: "top top",
        end: () => `+=${window.innerHeight * 2 * CHAPTERS.length}`,
        pin: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          total = self.progress * CHAPTERS.length;
          apply();
        },
      });
      apply();
      cleanups.push(() =>
        panels.forEach((p) => {
          p.style.clipPath = "";
          p.style.visibility = "";
          p.classList.remove("typed");
        }),
      );
    }

    // Manifesto: words switch on one by one as the paragraph crosses the screen.
    const words = gsap.utils.toArray<HTMLElement>(".manifesto .w");
    if (words.length > 0) {
      ScrollTrigger.create({
        trigger: ".manifesto p",
        start: "top 82%",
        end: "bottom 48%",
        onUpdate: (self) => {
          const on = Math.round(self.progress * words.length);
          words.forEach((w, i) => w.classList.toggle("on", i < on));
        },
      });
    }

    // Footer wordmark rises into place.
    gsap.fromTo(
      ".footer-giant span",
      { yPercent: 28 },
      {
        yPercent: 0,
        ease: "none",
        scrollTrigger: { trigger: ".footer", start: "top bottom", end: "bottom bottom", scrub: true },
      },
    );
  });
  cleanups.push(() => ctx.revert());

  /* ---------------- Pointer: cursor and magnetic buttons ---------------- */
  const cursor = document.querySelector<HTMLElement>(".cursor");
  if (cursor && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const label = cursor.querySelector("span");
    const xTo = gsap.quickTo(cursor, "x", { duration: 0.22, ease: "power3" });
    const yTo = gsap.quickTo(cursor, "y", { duration: 0.22, ease: "power3" });
    window.addEventListener(
      "pointermove",
      (e) => {
        cursor.classList.add("on");
        xTo(e.clientX);
        yTo(e.clientY);
        const hit = e.target instanceof Element ? e.target.closest("[data-cursor]") : null;
        const text = hit?.getAttribute("data-cursor") ?? "";
        cursor.classList.toggle("big", text !== "");
        if (label && text !== "") label.textContent = text;
      },
      { signal, passive: true },
    );

    document.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((el) => {
      el.addEventListener(
        "pointermove",
        (e) => {
          const r = el.getBoundingClientRect();
          gsap.to(el, {
            x: (e.clientX - r.left - r.width / 2) * 0.3,
            y: (e.clientY - r.top - r.height / 2) * 0.4,
            duration: 0.3,
          });
        },
        { signal },
      );
      el.addEventListener(
        "pointerleave",
        () => {
          gsap.to(el, { x: 0, y: 0, duration: 0.7, ease: "elastic.out(1, 0.4)" });
        },
        { signal },
      );
    });
  }

  load3d();
  return dispose;
}
