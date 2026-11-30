"use client";

import { useEffect, useRef, useState } from "react";

import Reveal from "@/components/Reveal";

/**
 * Prediction accuracy after each training step, against a 50% coin flip.
 * The axis runs 0 to 100, so bar height is the accuracy itself and the
 * coin flip line sits at exactly half the plot height.
 */
const STEPS = [
  { label: "Qwen3.5\u20114B untrained", value: 63, bar: "bg-primary/30" },
  { label: "+ public data", value: 75, bar: "bg-primary/70" },
  { label: "+ first-party customer data", value: 88, bar: "bg-primary" },
];

const TICKS = [0, 25, 50, 75, 100];
const COIN_FLIP = 50;

const AccuracyLadder = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [grown, setGrown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setGrown(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setGrown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="accuracy"
      className="scroll-mt-14 border-b border-border bg-background py-14 sm:scroll-mt-16 sm:py-20"
    >
      <div className="container mx-auto px-4 sm:px-6">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:gap-16">
          <Reveal>
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-primary">
              Model accuracy
            </p>
            <h2 className="max-w-md text-3xl font-medium leading-[1.02] tracking-[-0.04em] text-foreground sm:text-5xl">
              Each training step raised accuracy.
            </h2>
          </Reveal>

          <div ref={ref} className="w-full lg:max-w-2xl lg:justify-self-end">
            <figure
              role="img"
              aria-label="Outcome prediction accuracy across all clients: Qwen3.5-4B untrained 63%, trained on public data 75%, trained on first-party customer data 88%. Coin flip is 50%."
              className="flex"
            >
              {/* Y axis ticks */}
              <div className="relative mr-3 h-64 w-8 shrink-0 sm:h-80" aria-hidden="true">
                {TICKS.map((t) => (
                  <span
                    key={t}
                    className="absolute right-0 translate-y-1/2 text-xs tabular-nums text-foreground/40"
                    style={{ bottom: `${t}%` }}
                  >
                    {t}%
                  </span>
                ))}
              </div>

              <div className="mr-12 min-w-0 flex-1">
                <div className="relative h-64 sm:h-80">
                  {/* Gridlines */}
                  {TICKS.map((t) => (
                    <div
                      key={t}
                      aria-hidden="true"
                      className={`absolute inset-x-0 border-t ${
                        t === 0 ? "border-foreground/25" : "border-border/70"
                      }`}
                      style={{ bottom: `${t}%` }}
                    />
                  ))}

                  <div className="absolute inset-0 grid grid-cols-3 gap-6 px-2 sm:gap-14 sm:px-4">
                    {STEPS.map((step, i) => (
                      <div key={step.label} className="relative flex h-full flex-col justify-end">
                        <div
                          className={`${step.bar} origin-bottom transition-transform duration-700 ease-out motion-reduce:transition-none`}
                          style={{
                            height: `${step.value}%`,
                            transform: grown ? "scaleY(1)" : "scaleY(0)",
                            transitionDelay: `${i * 150}ms`,
                          }}
                        />
                        <span
                          className={`absolute inset-x-0 text-center text-2xl font-medium tabular-nums tracking-[-0.03em] transition-opacity duration-500 motion-reduce:transition-none sm:text-4xl ${
                            i === STEPS.length - 1 ? "text-primary" : "text-foreground"
                          }`}
                          style={{
                            bottom: `calc(${step.value}% + 0.375rem)`,
                            opacity: grown ? 1 : 0,
                            transitionDelay: `${i * 150 + 450}ms`,
                          }}
                        >
                          {step.value}%
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Coin flip reference, drawn over the bars */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-foreground/50"
                    style={{ bottom: `${COIN_FLIP}%` }}
                  >
                    <span className="absolute left-full top-0 -translate-y-1/2 pl-2 text-xs font-semibold leading-tight text-foreground/60">
                      Coin
                      <br />
                      flip
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-6 px-2 pt-3 sm:gap-14 sm:px-4">
                  {STEPS.map((step) => (
                    <p
                      key={step.label}
                      className="text-center text-xs font-semibold leading-snug text-foreground/65 sm:text-sm"
                    >
                      {step.label}
                    </p>
                  ))}
                </div>
              </div>
            </figure>
          </div>
        </div>
      </div>
    </section>
  );
};

export default AccuracyLadder;
