"use client";

import { useEffect, useMemo, useRef, useState } from "react";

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
    body: "Only the likely winners get live traffic.",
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
const smooth = (t: number) => t * t * (3 - 2 * t);
/** band() with a smoothstep, so fades start and end without a visible edge. */
const sband = (v: number, a: number, b: number) => smooth(band(v, a, b));
const window2 = (v: number, a: number, b: number, c: number, d: number) => Math.min(sband(v, a, b), 1 - sband(v, c, d));
const TAU = Math.PI * 2;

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

/** Everything is placed in stage pixels, inside the free band between the
 *  step copy (top) and the progress rail (bottom), so it never runs into
 *  either however short the screen is. Landscape flows left to right;
 *  portrait flows top to bottom. */
function geometry(W: number, H: number, top: number, bottom: number): Geometry {
  const portrait = W < H * 0.9;
  const span = Math.max(1, bottom - top);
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
    // Leave room above the top bar for its legend.
    const cy = top + 14 + (span - 14) / 2;
    const s = span - 14;
    const ys = [-0.36, 0, 0.36].map((f) => cy + f * s);
    const half = 0.1 * s;
    // Ship group: door letter, door, strip, then the counter on the right.
    const doorX = c3.x0 + 40;
    const stripX0 = doorX + 25;
    const stripX1 = c3.x1 - 130;
    return {
      portrait,
      sources: SOURCES.map((_, k) => ({ x: c1.mid + 40, y: cy + (k - 1.5) * 0.236 * s })),
      sourceR: Math.min(0.064 * s, 30),
      crowd: { x: c2.mid, y: cy, r: Math.min(0.31 * s, c * 0.4) },
      doors: ys.map((y) => ({ x: doorX, y, len: 0.236 * s })),
      strips: ys.map((y) => ({ x0: stripX0, x1: stripX1, y0: y - half, y1: y + half })),
      dot: Math.max(2, Math.min(3, Wi / 500)),
      count: 540,
    };
  }

  // Portrait, top to bottom: sources row with labels, the crowd, the doors,
  // the bars, then counters (and the winner's check) under the bars.
  const xs = [0.18, 0.5, 0.82];
  const sourceR = Math.min(0.055 * W, 0.05 * span);
  const sourcesY = top + sourceR + 2;
  const sourcesEnd = sourcesY + sourceR + 26; // dots plus their label
  const stripsBottom = bottom - 64; // counter and check sit below the bars
  const stripsTop = stripsBottom - Math.min(140, 0.27 * span);
  const doorsY = stripsTop - 22;
  const crowdTop = sourcesEnd + 8;
  const crowdBottom = doorsY - 34; // clear of the door letters
  const crowdR = Math.max(24, Math.min(0.24 * W, (crowdBottom - crowdTop) / 2));
  return {
    portrait,
    sources: SOURCES.map((_, k) => ({ x: (0.14 + k * 0.24) * W, y: sourcesY })),
    sourceR,
    crowd: { x: 0.5 * W, y: (crowdTop + crowdBottom) / 2, r: crowdR },
    doors: xs.map((x) => ({ x: x * W, y: doorsY, len: 0.24 * W })),
    strips: xs.map((x) => ({ x0: (x - 0.12) * W, x1: (x + 0.12) * W, y0: stripsTop, y1: stripsBottom })),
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

/* ---- Scene: per-dot paths, precomputed once per stage size --------------- */

/* Every dot's colour is quantised to one of these levels so a frame is drawn
   as a few dozen batched fills instead of one fill per dot. */
const MIX_LEVELS = 12;
const ALPHA_LEVELS = 16;

interface Scene {
  dots: Dot[];
  /* Per dot, 8 numbers: source xy, crowd xy, door control point xy, slot xy. */
  track: Float32Array;
}

function buildScene(g: Geometry): Scene {
  const { dots, perVariant } = buildDots(g.count);
  const track = new Float32Array(dots.length * 8);
  dots.forEach((dot, i) => {
    const S = g.sources[dot.src];
    const sx = S.x + Math.cos(dot.sa) * dot.sr * g.sourceR;
    const sy = S.y + Math.sin(dot.sa) * dot.sr * g.sourceR;
    const cx = g.crowd.x + Math.cos(dot.ca) * dot.cr * g.crowd.r;
    const cy = g.crowd.y + Math.sin(dot.ca) * dot.cr * g.crowd.r;
    const d = g.doors[dot.v];
    const dx = g.portrait ? d.x + dot.dj * d.len * 0.4 : d.x;
    const dy = g.portrait ? d.y : d.y + dot.dj * d.len * 0.4;
    const E = slotPosition(g, dot.v, dot.k, perVariant[dot.v]);
    // Control point chosen so the curve passes exactly through the door at its
    // midpoint: one continuous path from crowd to slot, no stop at the door.
    const qx = 2 * dx - (cx + E.x) / 2;
    const qy = 2 * dy - (cy + E.y) / 2;
    track.set([sx, sy, cx, cy, qx, qy, E.x, E.y], i * 8);
  });
  return { dots, track };
}

function makePalette(lime: [number, number, number]) {
  const out: string[] = [];
  for (let m = 0; m <= MIX_LEVELS; m++) {
    const t = m / MIX_LEVELS;
    const r = Math.round(lerp(255, lime[0], t));
    const gg = Math.round(lerp(255, lime[1], t));
    const b = Math.round(lerp(255, lime[2], t));
    for (let a = 0; a <= ALPHA_LEVELS; a++) out.push(`rgba(${r},${gg},${b},${(a / ALPHA_LEVELS).toFixed(3)})`);
  }
  return out;
}

function draw(
  ctx: CanvasRenderingContext2D,
  g: Geometry,
  scene: Scene,
  buckets: number[][],
  palette: string[],
  lime: [number, number, number],
  p: number,
  time: number
) {
  const ship = sband(p, SHIP.start, SHIP.end);
  const doorsIn = sband(p, 0.34, 0.4);

  // Doors
  g.doors.forEach((d, i) => {
    const winner = i === WINNER;
    const lit = winner ? ship : 0;
    const alpha = doorsIn * (winner ? 1 : 1 - 0.7 * ship);
    if (alpha <= 0.001) return;
    const thick = 3 + lit * 3;
    ctx.fillStyle =
      lit > 0.01
        ? `rgba(${Math.round(lerp(255, lime[0], lit))},${Math.round(lerp(255, lime[1], lit))},${Math.round(lerp(255, lime[2], lit))},${alpha})`
        : `rgba(255,255,255,${alpha * 0.85})`;
    if (!g.portrait) ctx.fillRect(d.x - thick / 2, d.y - d.len / 2, thick, d.len);
    else ctx.fillRect(d.x - d.len / 2, d.y - thick / 2, d.len, thick);
  });

  for (const b of buckets) b.length = 0;
  const { dots, track } = scene;
  const wobbleT1 = time * 0.0013;
  const wobbleT2 = time * 0.0011;

  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i];
    const o = i * 8;
    const tc = ease(band(p, CONNECT.start + dot.s * CONNECT.spread, CONNECT.start + dot.s * CONNECT.spread + CONNECT.dur));
    let x = lerp(track[o], track[o + 2], tc);
    let y = lerp(track[o + 1], track[o + 3], tc);

    const t0 = TEST.start + dot.s * TEST.spread;
    const tt = band(p, t0, t0 + TEST.dur);
    if (tt > 0) {
      // Quadratic Bezier crowd -> door -> slot under a single ease.
      const e = ease(tt);
      const u = 1 - e;
      x = u * u * track[o + 2] + 2 * u * e * track[o + 4] + e * e * track[o + 6];
      y = u * u * track[o + 3] + 2 * u * e * track[o + 5] + e * e * track[o + 7];
    }

    // A little life while the dots wait, gone once they settle in a bar.
    if (time) {
      const amp = 1.3 * (1 - band(tt, 0, 0.15));
      if (amp > 0) {
        x += Math.sin(wobbleT1 + dot.phase) * amp;
        y += Math.cos(wobbleT2 + dot.phase * 1.3) * amp;
      }
    }

    const m = dot.conv ? sband(tt, 0.75, 1) : 0;
    let alpha = dot.conv ? 0.92 : lerp(0.92, 0.38, sband(tt, 0.6, 1));
    if (dot.v !== WINNER) alpha *= 1 - 0.78 * ship;

    const idx = Math.round(m * MIX_LEVELS) * (ALPHA_LEVELS + 1) + Math.round(alpha * ALPHA_LEVELS);
    buckets[idx].push(x, y);
  }

  const r = g.dot;
  for (let k = 0; k < buckets.length; k++) {
    const b = buckets[k];
    if (!b.length || k % (ALPHA_LEVELS + 1) === 0) continue;
    ctx.fillStyle = palette[k];
    ctx.beginPath();
    for (let j = 0; j < b.length; j += 2) {
      ctx.moveTo(b[j] + r, b[j + 1]);
      ctx.arc(b[j], b[j + 1], r, 0, TAU);
    }
    ctx.fill();
  }
}

/* ---- Overlays: rendered once, then updated directly each frame ----------- */

interface OverlayRefs {
  sources: (HTMLElement | null)[];
  crowd: HTMLElement | null;
  doors: (HTMLElement | null)[];
  letters: (HTMLElement | null)[];
  counters: (HTMLElement | null)[];
  values: (HTMLElement | null)[];
  check: HTMLElement | null;
  legend: HTMLElement | null;
  segments: (HTMLElement | null)[];
}

const emptyOverlayRefs = (): OverlayRefs => ({
  sources: [],
  crowd: null,
  doors: [],
  letters: [],
  counters: [],
  values: [],
  check: null,
  legend: null,
  segments: [],
});

/** Writes only when the value changed, so idle frames touch no styles. */
function setStyle(el: HTMLElement | null, prop: "opacity" | "transform", v: string) {
  if (el && el.style[prop] !== v) el.style[prop] = v;
}
const op = (v: number) => (v <= 0.001 ? "0" : v >= 0.999 ? "1" : v.toFixed(3));

function applyOverlays(o: OverlayRefs, p: number) {
  const sourcesIn = 1 - sband(p, 0.06, 0.2);
  const crowdLabel = window2(p, 0.16, 0.24, 0.29, 0.33);
  const doorsIn = sband(p, 0.34, 0.4);
  const count = band(p, 0.44, 0.64);
  const countIn = sband(count, 0, 0.08);
  const ship = sband(p, SHIP.start, SHIP.end);
  const lit = ship > 0.5;

  o.sources.forEach((el) => setStyle(el, "opacity", op(sourcesIn)));
  setStyle(o.crowd, "opacity", op(crowdLabel));

  VARIANTS.forEach((v, i) => {
    const winner = i === WINNER;
    setStyle(o.doors[i], "opacity", op(doorsIn * (winner ? 1 : 1 - 0.65 * ship)));
    setStyle(o.counters[i], "opacity", op(countIn));
    const value = o.values[i];
    if (value && v.lift !== null) {
      const shown = Math.abs(v.lift * ease(count)).toFixed(1);
      const text = shown === "0.0" ? "0.0%" : `${v.lift < 0 ? "−" : "+"}${shown}%`;
      if (value.textContent !== text) value.textContent = text;
    }
    if (winner) {
      for (const el of [o.letters[i], value]) {
        el?.classList.toggle("text-highlight", lit);
        el?.classList.toggle("text-white", !lit);
      }
    }
  });

  setStyle(o.check, "opacity", op(ship));
  setStyle(o.check, "transform", `scale(${ship.toFixed(3)})`);
  setStyle(o.legend, "opacity", op(doorsIn * countIn));

  const segments = [band(p, 0, 0.34), band(p, 0.34, 0.68), band(p, 0.68, 0.9)];
  o.segments.forEach((el, i) => setStyle(el, "transform", `scaleX(${segments[i].toFixed(4)})`));
}

/* Everything animated starts hidden; the first frame sets real values. */
const HIDDEN = { opacity: 0 } as const;

function Overlays({ g, refs }: { g: Geometry; refs: OverlayRefs }) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {/* Data sources */}
      {g.sources.map((s, k) => (
        <p
          key={SOURCES[k]}
          ref={(el) => {
            refs.sources[k] = el;
          }}
          className={cn(
            "absolute whitespace-nowrap font-semibold text-white/80",
            g.portrait ? "-translate-x-1/2 text-center text-xs" : "-translate-y-1/2 text-right text-sm"
          )}
          style={
            g.portrait
              ? { ...HIDDEN, left: s.x, top: s.y + g.sourceR + 10 }
              : { ...HIDDEN, right: `calc(100% - ${s.x - g.sourceR - 14}px)`, top: s.y }
          }
        >
          {SOURCES[k]}
        </p>
      ))}

      {/* The crowd */}
      <p
        ref={(el) => {
          refs.crowd = el;
        }}
        className="absolute -translate-x-1/2 whitespace-nowrap text-xs font-bold uppercase tracking-[0.14em] text-white"
        style={{ ...HIDDEN, left: g.crowd.x, top: g.crowd.y + g.crowd.r + 14 }}
      >
        Your customers
      </p>

      {/* Doors and counters */}
      {VARIANTS.map((v, i) => {
        const d = g.doors[i];
        const st = g.strips[i];
        const winner = i === WINNER;
        const letterStyle = g.portrait
          ? { left: d.x, top: d.y - 30, transform: "translateX(-50%)" }
          : { left: d.x - 36, top: d.y, transform: "translateY(-50%)" };
        const rateStyle = g.portrait
          ? { ...HIDDEN, left: (st.x0 + st.x1) / 2, top: st.y1 + 6, transform: "translateX(-50%)" }
          : { ...HIDDEN, left: st.x1 + 18, top: d.y, transform: "translateY(-50%)" };
        return (
          <div
            key={v.key}
            ref={(el) => {
              refs.doors[i] = el;
            }}
            style={HIDDEN}
          >
            <p
              ref={(el) => {
                refs.letters[i] = el;
              }}
              className="absolute text-2xl font-medium tracking-[-0.03em] text-white"
              style={letterStyle}
            >
              {v.key}
            </p>
            <div
              ref={(el) => {
                refs.counters[i] = el;
              }}
              className={cn("absolute flex items-center gap-2 whitespace-nowrap", g.portrait && "flex-col gap-0.5")}
              style={rateStyle}
            >
              <span
                ref={(el) => {
                  refs.values[i] = el;
                }}
                className={cn(
                  "font-medium tabular-nums tracking-[-0.03em]",
                  v.lift === null
                    ? "text-xs font-bold uppercase tracking-[0.12em] text-white/70 sm:text-sm"
                    : cn(g.portrait ? "text-lg" : "text-3xl", "text-white")
                )}
              >
                {v.lift === null ? "Control" : "+0.0%"}
              </span>
              {winner && (
                <span
                  ref={(el) => {
                    refs.check = el;
                  }}
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-highlight"
                  style={{ opacity: 0, transform: "scale(0)" }}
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
        ref={(el) => {
          refs.legend = el;
        }}
        className="absolute whitespace-nowrap text-xs font-semibold text-white/70"
        style={
          g.portrait
            ? { ...HIDDEN, left: 16, top: g.strips[0].y1 + 46 }
            : { ...HIDDEN, left: g.strips[0].x0, top: g.strips[0].y0 - 30 }
        }
      >
        <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-highlight align-middle" />
        added to cart
      </p>
    </div>
  );
}

/** All three sentences share one grid cell, so the block is always as tall as
 *  the longest one and the stage below never shifts when the step changes. */
function StepCopy({ active }: { active: number }) {
  return (
    <div className="grid">
      {STEPS.map((step, i) => (
        <p
          key={step.n}
          aria-hidden={i !== active}
          className={cn(
            "col-start-1 row-start-1 text-balance text-lg leading-snug text-white/90 sm:text-2xl sm:leading-snug",
            i === active ? "crowd-label" : "invisible"
          )}
        >
          {step.body}
        </p>
      ))}
    </div>
  );
}

function Rail({ active, refs }: { active: number; refs: OverlayRefs }) {
  return (
    <ol className="flex w-full gap-3 sm:gap-5">
      {STEPS.map((s, i) => (
        <li key={s.n} className="min-w-0 flex-1">
          <div className="h-1.5 bg-white/20">
            <div
              ref={(el) => {
                refs.segments[i] = el;
              }}
              className="h-full origin-left bg-highlight"
              style={{ transform: "scaleX(0)" }}
            />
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

/* ---- Stage -------------------------------------------------------------- */

/* How quickly the animation catches up with the scrollbar, in ms. Lower is
   snappier, higher is floatier. Time based, so 60Hz and 120Hz feel the same. */
const FOLLOW_MS = 130;
/* Past this point every dot has left the crowd and stopped wobbling, so a
   settled frame is identical to the last one and the loop can sleep. */
const STILL_FROM = TEST.start + TEST.spread + TEST.dur * 0.15;

interface Layout {
  w: number;
  h: number;
  top: number; // free band for the animation, in stage pixels
  bottom: number;
}

/** Stage size plus the free band between the copy and the rail. */
function useLayout(
  stageRef: React.RefObject<HTMLElement>,
  copyRef: React.RefObject<HTMLElement>,
  railRef: React.RefObject<HTMLElement>
) {
  const [layout, setLayout] = useState<Layout>({ w: 0, h: 0, top: 0, bottom: 0 });
  useEffect(() => {
    const stage = stageRef.current;
    const copy = copyRef.current;
    const rail = railRef.current;
    if (!stage || !copy || !rail) return;
    const measure = () => {
      const s = stage.getBoundingClientRect();
      const next = {
        w: Math.round(s.width),
        h: Math.round(s.height),
        top: Math.round(copy.getBoundingClientRect().bottom - s.top + 20),
        bottom: Math.round(rail.getBoundingClientRect().top - s.top - 12),
      };
      setLayout((prev) =>
        prev.w === next.w && prev.h === next.h && prev.top === next.top && prev.bottom === next.bottom ? prev : next
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    [stage, copy, rail].forEach((el) => ro.observe(el));
    return () => ro.disconnect();
  }, [stageRef, copyRef, railRef]);
  return layout;
}

/**
 * One requestAnimationFrame loop does all the work, in order: read the scroll
 * position, ease toward it, draw the canvas, update the overlays. Nothing goes
 * through React per frame; React only re-renders when the active step changes.
 * With `wrapRef` unset the stage is drawn once at its finished state.
 */
function Stage({ wrapRef }: { wrapRef?: React.RefObject<HTMLDivElement> }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const size = useLayout(stageRef, copyRef, railRef);
  const g = useMemo(
    () => (size.w && size.h && size.bottom > size.top ? geometry(size.w, size.h, size.top, size.bottom) : null),
    [size.w, size.h, size.top, size.bottom]
  );
  const scene = useMemo(() => (g ? buildScene(g) : null), [g]);
  const refs = useRef<OverlayRefs>(emptyOverlayRefs()).current;
  const [active, setActive] = useState(wrapRef ? 0 : 2);
  const activeRef = useRef(active);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage || !g || !scene) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size.w * dpr);
    canvas.height = Math.round(size.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const lime = readRgb("hsl(var(--highlight))", [195, 240, 61]);
    const palette = makePalette(lime);
    const buckets: number[][] = palette.map(() => []);

    const render = (p: number, time: number) => {
      ctx.clearRect(0, 0, size.w, size.h);
      draw(ctx, g, scene, buckets, palette, lime, p, time);
      applyOverlays(refs, p);
      const a = p < 0.34 ? 0 : p < 0.68 ? 1 : 2;
      if (a !== activeRef.current) {
        activeRef.current = a;
        setActive(a);
      }
    };

    const wrap = wrapRef?.current;
    if (!wrap) {
      render(0.9, 0);
      return;
    }

    // Scroll geometry, cached so the loop reads only window.scrollY. Measured
    // against the pinned stage itself (svh based), so the mobile URL bar
    // showing and hiding never makes progress jump.
    const pinned = stage.parentElement ?? stage;
    let wrapTop = 0;
    let travel = 1;
    let pinTop = 0;
    const measure = () => {
      wrapTop = wrap.getBoundingClientRect().top + window.scrollY;
      pinTop = parseFloat(getComputedStyle(pinned).top) || 0;
      travel = Math.max(1, wrap.offsetHeight - pinned.offsetHeight);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    ro.observe(wrap);
    window.addEventListener("resize", measure);

    const target = () => clamp01((window.scrollY + pinTop - wrapTop) / travel);

    let eased = target();
    let last = 0;
    let raf = 0;
    let visible = false;

    const frame = (now: number) => {
      const dt = last ? Math.min(now - last, 64) : 16;
      last = now;
      const goal = target();
      eased += (goal - eased) * (1 - Math.exp(-dt / FOLLOW_MS));
      const settled = Math.abs(goal - eased) < 0.0001;
      if (settled) eased = goal;
      render(eased, now);
      // Sleep once nothing on screen is moving; the next scroll wakes it.
      const asleep = settled && eased >= STILL_FROM;
      raf = visible && !asleep ? requestAnimationFrame(frame) : 0;
    };
    const wake = () => {
      if (visible && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    };
    window.addEventListener("scroll", wake, { passive: true });

    render(eased, 0);

    // Only run while the stage is on screen. Coming back into view snaps to
    // the current position rather than replaying from where it was left.
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) {
        eased = target();
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(stage);

    return () => {
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", wake);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [g, scene, size.w, size.h, wrapRef, refs]);

  return (
    <div ref={stageRef} className="relative h-full w-full overflow-hidden [contain:layout_paint]">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      {g && <Overlays g={g} refs={refs} />}

      <div ref={copyRef} className="container relative mx-auto px-4 pt-8 sm:px-6 sm:pt-12">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-medium leading-[1.02] tracking-[-0.04em] text-white sm:text-5xl">
              From idea to winner.
            </h2>
            <div className="mt-3 sm:mt-5">
              <StepCopy active={active} />
            </div>
          </div>
        </div>
      </div>

      <div ref={railRef} className="container absolute inset-x-0 bottom-0 mx-auto px-4 pb-6 sm:px-6 sm:pb-10">
        <div className="mx-auto max-w-7xl">
          <Rail active={active} refs={refs} />
        </div>
      </div>
    </div>
  );
}

const HowItWorks = () => {
  const reducedMotion = usePrefersReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const pinned = mounted && !reducedMotion;

  return (
    <section id="how" className="scroll-mt-14 bg-primary text-primary-foreground sm:scroll-mt-16">
      {pinned ? (
        <div ref={wrapRef} className="relative h-[360vh]">
          <div className="sticky top-14 h-[calc(100svh-3.5rem)] sm:top-16 sm:h-[calc(100svh-4rem)]">
            <Stage wrapRef={wrapRef} />
          </div>
        </div>
      ) : (
        // No pinning before hydration or under reduced motion: one still frame
        // at the finished state, with all three steps written out below it.
        <div>
          <div className="h-[640px]">
            <Stage />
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
