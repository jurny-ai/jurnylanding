"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { useScrollProgress } from "@/hooks/use-scroll-progress";
import { usePrefersReducedMotion } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------
   How it works: a crowd on a blue stage.

   Your customers are dots. Scroll drives one 0 to 1 timeline:
     Connect  dots stream in from your data sources and gather into one crowd
     Test     the crowd splits through three doors, one per variant; behind
              each door the dots line up as a bar whose lime share is the
              variant's add-to-cart rate
     Ship     the losers dim and the winning door lights up
   The canvas draws the dots; labels, counters and copy are DOM laid over it
   from the same geometry, so they stay sharp and readable.
   ------------------------------------------------------------------------- */

const STEPS = [
  {
    n: "01",
    label: "Connect",
    title: "Connect your data.",
    body: "Analytics, session replays, reviews and surveys teach Jurny how your customers shop.",
  },
  {
    n: "02",
    label: "Test",
    title: "Show them every version.",
    body: "Jurny sends those customers through each version and counts who adds to cart.",
  },
  {
    n: "03",
    label: "Ship",
    title: "Ship the winner.",
    body: "You know which version wins before a single real visitor sees it.",
  },
];

const SOURCES = ["Analytics", "Session replay", "Reviews", "Surveys"];

/* Add-to-cart rate per variant drives the bars. The counters show lift over
   A, the control; B's lift matches the +0.6% in the sample result. */
const VARIANTS = [
  { key: "A", rate: 18.1, lift: null },
  { key: "B", rate: 23.0, lift: 0.6 },
  { key: "C", rate: 16.4, lift: -0.4 },
];
const WINNER = 1;
/* The lime share of each bar is the rate scaled up, so the difference between
   variants reads at a glance. The ratios between them are kept. */
const VISUAL_SCALE = 2.5;

/* Timeline, in scroll progress. */
const CONNECT = { start: 0.03, spread: 0.14, dur: 0.14 };
const TEST = { start: 0.36, spread: 0.16, dur: 0.12 };
const SHIP = { start: 0.74, end: 0.86 };

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const band = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const window2 = (v: number, a: number, b: number, c: number, d: number) => Math.min(band(v, a, b), 1 - band(v, c, d));

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---- Geometry ----------------------------------------------------------- */

interface Pt {
  x: number;
  y: number;
}
interface Geometry {
  portrait: boolean;
  sources: Pt[];
  sourceR: number;
  crowd: Pt & { r: number };
  doors: (Pt & { len: number })[];
  strips: { x0: number; x1: number; y0: number; y1: number }[];
  dot: number;
  count: number;
}

/** Everything is placed in stage pixels. Landscape flows left to right under
 *  the copy; portrait flows top to bottom. */
function geometry(W: number, H: number): Geometry {
  const portrait = W < H * 0.9;
  if (!portrait) {
    // Columns match the progress rail at the bottom (the max-w-7xl container,
    // three segments with a 20px gap), so each step's visual sits above its
    // segment: sources over Connect, the crowd over Test, results over Ship.
    const pad = W >= 640 ? 24 : 16;
    const Wi = Math.min(W - 2 * pad, 1280);
    const ox = (W - Wi) / 2;
    const gap = 20;
    const c = (Wi - 2 * gap) / 3;
    const col = (k: number) => ({ x0: ox + k * (c + gap), x1: ox + k * (c + gap) + c, mid: ox + k * (c + gap) + c / 2 });
    const [c1, c2, c3] = [col(0), col(1), col(2)];
    const ys = [0.37, 0.57, 0.77];
    // Ship group: door letter, door, strip, then the counter on the right.
    const doorX = c3.x0 + 40;
    const stripX0 = doorX + 25;
    const stripX1 = c3.x1 - 130;
    return {
      portrait,
      sources: SOURCES.map((_, k) => ({ x: c1.mid + 40, y: (0.375 + k * 0.13) * H })),
      sourceR: 0.035 * H,
      crowd: { x: c2.mid, y: 0.57 * H, r: Math.min(0.17 * H, c * 0.4) },
      doors: ys.map((y) => ({ x: doorX, y: y * H, len: 0.13 * H })),
      strips: ys.map((y) => ({ x0: stripX0, x1: stripX1, y0: (y - 0.055) * H, y1: (y + 0.055) * H })),
      dot: Math.max(2, Math.min(3, Wi / 500)),
      count: 540,
    };
  }
  const xs = [0.18, 0.5, 0.82];
  return {
    portrait,
    sources: SOURCES.map((_, k) => ({ x: (0.14 + k * 0.24) * W, y: 0.27 * H })),
    sourceR: 0.055 * W,
    crowd: { x: 0.5 * W, y: 0.43 * H, r: Math.min(0.24 * W, 0.105 * H) },
    doors: xs.map((x) => ({ x: x * W, y: 0.615 * H, len: 0.24 * W })),
    strips: xs.map((x) => ({ x0: (x - 0.12) * W, x1: (x + 0.12) * W, y0: 0.645 * H, y1: 0.8 * H })),
    dot: 2,
    count: 378,
  };
}

/* ---- Dots --------------------------------------------------------------- */

interface Dot {
  src: number;
  sa: number; // source offset, polar
  sr: number;
  ca: number; // crowd offset, polar, 0..1 of radius
  cr: number;
  v: number;
  k: number; // slot within its variant's bar; converters come first
  conv: boolean;
  s: number; // stagger 0..1
  dj: number; // where along the door it passes, -1..1
  phase: number;
}

function buildDots(n: number): { dots: Dot[]; perVariant: number[] } {
  const rnd = mulberry32(11);
  const perVariant = [0, 0, 0];
  for (let i = 0; i < n; i++) perVariant[i % 3]++;
  const thresholds = VARIANTS.map((v, i) => Math.round((perVariant[i] * v.rate * VISUAL_SCALE) / 100));
  const dots: Dot[] = [];
  for (let i = 0; i < n; i++) {
    const v = i % 3;
    const k = Math.floor(i / 3);
    dots.push({
      src: Math.floor(rnd() * SOURCES.length),
      sa: rnd() * Math.PI * 2,
      sr: Math.sqrt(rnd()),
      ca: i * 2.399963,
      cr: Math.min(1, Math.sqrt((i + 0.5) / n) + (rnd() - 0.5) * 0.06),
      v,
      k,
      conv: k < thresholds[v],
      s: rnd(),
      dj: rnd() * 2 - 1,
      phase: rnd() * Math.PI * 2,
    });
  }
  return { dots, perVariant };
}

function slotPosition(g: Geometry, v: number, k: number, m: number): Pt {
  const st = g.strips[v];
  if (!g.portrait) {
    const rows = 7;
    const cols = Math.ceil(m / rows);
    const col = Math.floor(k / rows);
    const row = k % rows;
    return { x: st.x0 + ((col + 0.5) * (st.x1 - st.x0)) / cols, y: st.y0 + ((row + 0.5) * (st.y1 - st.y0)) / rows };
  }
  const cols = 7;
  const rows = Math.ceil(m / cols);
  const row = Math.floor(k / cols);
  const col = k % cols;
  return { x: st.x0 + ((col + 0.5) * (st.x1 - st.x0)) / cols, y: st.y0 + ((row + 0.5) * (st.y1 - st.y0)) / rows };
}

function readRgb(css: string, fallback: [number, number, number]): [number, number, number] {
  const el = document.createElement("span");
  el.style.color = css;
  document.body.appendChild(el);
  const m = getComputedStyle(el).color.match(/\d+(\.\d+)?/g);
  el.remove();
  return m && m.length >= 3 ? [+m[0], +m[1], +m[2]] : fallback;
}

function draw(
  ctx: CanvasRenderingContext2D,
  g: Geometry,
  dots: Dot[],
  perVariant: number[],
  p: number,
  time: number,
  lime: [number, number, number]
) {
  const ship = band(p, SHIP.start, SHIP.end);
  const doorsIn = band(p, 0.34, 0.4);

  // Doors
  g.doors.forEach((d, i) => {
    const winner = i === WINNER;
    const lit = winner ? ship : 0;
    const alpha = doorsIn * (winner ? 1 : 1 - 0.7 * ship);
    if (alpha <= 0) return;
    const thick = 3 + lit * 3;
    ctx.fillStyle = lit > 0.01
      ? `rgba(${Math.round(lerp(255, lime[0], lit))},${Math.round(lerp(255, lime[1], lit))},${Math.round(lerp(255, lime[2], lit))},${alpha})`
      : `rgba(255,255,255,${alpha * 0.85})`;
    if (!g.portrait) ctx.fillRect(d.x - thick / 2, d.y - d.len / 2, thick, d.len);
    else ctx.fillRect(d.x - d.len / 2, d.y - thick / 2, d.len, thick);
  });

  for (const dot of dots) {
    const S = g.sources[dot.src];
    const sx = S.x + Math.cos(dot.sa) * dot.sr * g.sourceR;
    const sy = S.y + Math.sin(dot.sa) * dot.sr * g.sourceR;
    const cx = g.crowd.x + Math.cos(dot.ca) * dot.cr * g.crowd.r;
    const cy = g.crowd.y + Math.sin(dot.ca) * dot.cr * g.crowd.r;

    const tc = ease(band(p, CONNECT.start + dot.s * CONNECT.spread, CONNECT.start + dot.s * CONNECT.spread + CONNECT.dur));
    let x = lerp(sx, cx, tc);
    let y = lerp(sy, cy, tc);

    const t0 = TEST.start + dot.s * TEST.spread;
    const tt = band(p, t0, t0 + TEST.dur);
    if (tt > 0) {
      const d = g.doors[dot.v];
      const dx = g.portrait ? d.x + dot.dj * d.len * 0.4 : d.x;
      const dy = g.portrait ? d.y : d.y + dot.dj * d.len * 0.4;
      const E = slotPosition(g, dot.v, dot.k, perVariant[dot.v]);
      if (tt < 0.5) {
        const e = ease(tt * 2);
        x = lerp(cx, dx, e);
        y = lerp(cy, dy, e);
      } else {
        const e = ease((tt - 0.5) * 2);
        x = lerp(dx, E.x, e);
        y = lerp(dy, E.y, e);
      }
    }

    // A little life while the dots are waiting, gone once they settle in a bar.
    const amp = time ? 1.3 * (1 - band(tt, 0, 0.15)) : 0;
    if (amp) {
      x += Math.sin(time * 0.0013 + dot.phase) * amp;
      y += Math.cos(time * 0.0011 + dot.phase * 1.3) * amp;
    }

    const m = dot.conv ? band(tt, 0.75, 1) : 0;
    let alpha = 0.92;
    if (!dot.conv) alpha = lerp(0.92, 0.38, band(tt, 0.6, 1));
    if (dot.v !== WINNER) alpha *= 1 - 0.78 * ship;

    const r = Math.round(lerp(255, lime[0], m));
    const gg = Math.round(lerp(255, lime[1], m));
    const b = Math.round(lerp(255, lime[2], m));
    ctx.fillStyle = `rgba(${r},${gg},${b},${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, g.dot, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ---- Stage -------------------------------------------------------------- */

function useSize(ref: React.RefObject<HTMLElement>) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ w: Math.round(width), h: Math.round(height) });
    });
    ro.observe(node);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

function CrowdCanvas({ progress, size, animate }: { progress: number; size: { w: number; h: number }; animate: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const target = useRef(progress);
  target.current = progress;

  const g = useMemo(() => (size.w && size.h ? geometry(size.w, size.h) : null), [size.w, size.h]);
  const built = useMemo(() => (g ? buildDots(g.count) : null), [g]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !g || !built) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size.w * dpr;
    canvas.height = size.h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const lime = readRgb("hsl(var(--highlight))", [195, 240, 61]);
    let raf = 0;
    let visible = false;

    // Progress arrives already eased (useEasedProgress), so the canvas draws
    // it as is and stays in step with the DOM labels and counters.
    const frame = (time: number) => {
      raf = 0;
      ctx.clearRect(0, 0, size.w, size.h);
      draw(ctx, g, built.dots, built.perVariant, target.current, time, lime);
      if (visible) raf = requestAnimationFrame(frame);
    };

    if (!animate) {
      ctx.clearRect(0, 0, size.w, size.h);
      draw(ctx, g, built.dots, built.perVariant, target.current, 0, lime);
      return;
    }

    // Only animate while the stage is on screen.
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(canvas);
    return () => {
      io.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [g, built, size.w, size.h, animate]);

  return <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />;
}

function Overlays({ g, p }: { g: Geometry; p: number }) {
  const sourcesIn = 1 - band(p, 0.06, 0.2);
  const crowdLabel = window2(p, 0.16, 0.24, 0.29, 0.33);
  const doorsIn = band(p, 0.34, 0.4);
  const count = band(p, 0.44, 0.64);
  const ship = band(p, SHIP.start, SHIP.end);

  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {/* Data sources */}
      {!g.portrait ? (
        g.sources.map((s, k) => (
          <p
            key={SOURCES[k]}
            className="absolute -translate-y-1/2 whitespace-nowrap text-right text-sm font-semibold text-white/80"
            style={{ right: `calc(100% - ${s.x - g.sourceR - 14}px)`, top: s.y, opacity: sourcesIn }}
          >
            {SOURCES[k]}
          </p>
        ))
      ) : (
        g.sources.map((s, k) => (
          <p
            key={SOURCES[k]}
            className="absolute -translate-x-1/2 whitespace-nowrap text-center text-xs font-semibold text-white/80"
            style={{ left: s.x, top: s.y + g.sourceR + 10, opacity: sourcesIn }}
          >
            {SOURCES[k]}
          </p>
        ))
      )}

      {/* The crowd */}
      <p
        className="absolute -translate-x-1/2 whitespace-nowrap text-xs font-bold uppercase tracking-[0.14em] text-white"
        style={{ left: g.crowd.x, top: g.crowd.y + g.crowd.r + 14, opacity: crowdLabel }}
      >
        Your customers
      </p>

      {/* Doors and counters */}
      {VARIANTS.map((v, i) => {
        const d = g.doors[i];
        const st = g.strips[i];
        const winner = i === WINNER;
        const dim = winner ? 1 : 1 - 0.65 * ship;
        const letterStyle = g.portrait
          ? { left: d.x, top: d.y - 30, transform: "translateX(-50%)" }
          : { left: d.x - 36, top: d.y, transform: "translateY(-50%)" };
        const rateStyle = g.portrait
          ? { left: (st.x0 + st.x1) / 2, top: st.y1 + 6, transform: "translateX(-50%)" }
          : { left: st.x1 + 18, top: d.y, transform: "translateY(-50%)" };
        return (
          <div key={v.key} style={{ opacity: doorsIn * dim }}>
            <p
              className={cn(
                "absolute text-2xl font-medium tracking-[-0.03em]",
                winner && ship > 0.5 ? "text-highlight" : "text-white"
              )}
              style={letterStyle}
            >
              {v.key}
            </p>
            <div
              className={cn("absolute flex items-center gap-2 whitespace-nowrap", g.portrait && "flex-col gap-0.5")}
              style={{ ...rateStyle, opacity: band(count, 0, 0.08) }}
            >
              <span
                className={cn(
                  "font-medium tabular-nums tracking-[-0.03em]",
                  g.portrait ? "text-lg" : "text-3xl",
                  winner && ship > 0.5 ? "text-highlight" : "text-white",
                  v.lift === null && "text-xs font-bold uppercase tracking-[0.12em] text-white/70 sm:text-sm"
                )}
              >
                {v.lift === null
                  ? "Control"
                  : `${v.lift < 0 ? "\u2212" : "+"}${Math.abs(v.lift * count).toFixed(1)}%`}
              </span>
              {winner && (
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-highlight"
                  style={{ transform: `scale(${ship})`, opacity: ship }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="text-highlight-foreground">
                    <path d="M5 12l5 5 9-10" />
                  </svg>
                </span>
              )}
            </div>
          </div>
        );
      })}

      {/* Legend for the bars */}
      <p
        className="absolute whitespace-nowrap text-xs font-semibold text-white/70"
        style={
          g.portrait
            ? { left: 16, top: g.strips[0].y1 + 46, opacity: doorsIn * count }
            : { left: g.strips[0].x0, top: g.strips[0].y0 - 30, opacity: doorsIn * count }
        }
      >
        <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-highlight align-middle" />
        added to cart
      </p>
    </div>
  );
}

function StepCopy({ active }: { active: number }) {
  const step = STEPS[active];
  return (
    <p key={step.n} className="crowd-label text-balance text-lg leading-snug text-white/90 sm:text-2xl sm:leading-snug">
      {step.body}
    </p>
  );
}

function Rail({ p, active }: { p: number; active: number }) {
  const segments = [band(p, 0, 0.34), band(p, 0.34, 0.68), band(p, 0.68, 0.9)];
  return (
    <ol className="flex w-full gap-3 sm:gap-5">
      {STEPS.map((s, i) => (
        <li key={s.n} className="min-w-0 flex-1">
          <div className="h-1.5 bg-white/20">
            <div className="h-full origin-left bg-highlight" style={{ transform: `scaleX(${segments[i]})` }} />
          </div>
          <p
            className={cn(
              "mt-3 whitespace-nowrap text-base font-medium tracking-[-0.02em] transition-colors duration-300 sm:text-xl",
              active === i ? "text-white" : "text-white/50"
            )}
          >
            {s.label}
          </p>
        </li>
      ))}
    </ol>
  );
}

function Stage({ p, animate }: { p: number; animate: boolean }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const size = useSize(stageRef);
  const g = useMemo(() => (size.w && size.h ? geometry(size.w, size.h) : null), [size.w, size.h]);
  const active = p < 0.34 ? 0 : p < 0.68 ? 1 : 2;

  return (
    <div ref={stageRef} className="relative h-full w-full overflow-hidden">
      <CrowdCanvas progress={p} size={size} animate={animate} />
      {g && <Overlays g={g} p={p} />}

      <div className="container relative mx-auto px-4 pt-8 sm:px-6 sm:pt-12">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-medium leading-[1.02] tracking-[-0.04em] text-white sm:text-5xl">
              From idea to winner.
            </h2>
            <div className="mt-3 min-h-[4.5rem] sm:mt-5">
              <StepCopy active={active} />
            </div>
          </div>
        </div>
      </div>

      <div className="container absolute inset-x-0 bottom-0 mx-auto px-4 pb-6 sm:px-6 sm:pb-10">
        <div className="mx-auto max-w-7xl">
          <Rail p={p} active={active} />
        </div>
      </div>
    </div>
  );
}

/**
 * Eases raw scroll progress toward its target with a time-based exponential,
 * so it glides the same at 60Hz and 120Hz and wheel ticks never show as jumps.
 * One eased value drives the canvas and every DOM overlay, keeping them in sync.
 * The loop stops once it has settled.
 */
function useEasedProgress(target: number, enabled: boolean, tau = 140) {
  const [value, setValue] = useState(target);
  const current = useRef(target);
  const goal = useRef(target);
  const raf = useRef(0);
  goal.current = target;

  useEffect(() => {
    if (!enabled) {
      current.current = target;
      setValue(target);
      return;
    }
    if (raf.current) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 64);
      last = now;
      const k = 1 - Math.exp(-dt / tau);
      const next = current.current + (goal.current - current.current) * k;
      const done = Math.abs(goal.current - next) < 0.0005;
      current.current = done ? goal.current : next;
      setValue(current.current);
      raf.current = done ? 0 : requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, [target, enabled, tau]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return value;
}

const HowItWorks = () => {
  const reducedMotion = usePrefersReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const pinned = mounted && !reducedMotion;
  const raw = useScrollProgress(wrapRef, pinned);
  const p = useEasedProgress(raw, pinned);

  return (
    <section id="how" className="scroll-mt-14 bg-primary text-primary-foreground sm:scroll-mt-16">
      {pinned ? (
        <div ref={wrapRef} className="relative h-[360vh]">
          <div className="sticky top-14 h-[calc(100svh-3.5rem)] sm:top-16 sm:h-[calc(100svh-4rem)]">
            <Stage p={p} animate />
          </div>
        </div>
      ) : (
        // No pinning before hydration or under reduced motion: one still frame
        // at the finished state, with all three steps written out below it.
        <div>
          <div className="h-[640px]">
            <Stage p={0.9} animate={false} />
          </div>
          <div className="container mx-auto px-4 pb-14 sm:px-6 sm:pb-20">
            <ol className="mx-auto grid max-w-7xl gap-8 border-t border-white/25 pt-8 sm:grid-cols-3">
              {STEPS.map((s) => (
                <li key={s.n}>
                  <p className="text-sm font-bold tabular-nums text-highlight">{s.n}</p>
                  <h3 className="mt-1.5 text-2xl font-medium tracking-[-0.035em] text-white">{s.title}</h3>
                  <p className="mt-1.5 text-base text-white/80">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
};

export default HowItWorks;
