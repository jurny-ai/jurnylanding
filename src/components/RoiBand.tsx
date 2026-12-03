"use client";

import { useState } from "react";

import Reveal from "@/components/Reveal";

const HIT_RATE = 0.89;

/*
 * Visitors a test needs before it can call a winner: two arms of roughly 575K,
 * enough to detect a 3% relative lift on a 3% conversion rate at 80% power.
 * Test length follows from this and the site's traffic, with a two-week floor
 * so every test covers two full weekly cycles.
 */
const VISITORS_PER_TEST = 1_150_000;
const MIN_WEEKS = 2;

/* Revenue lost to losing tests, per year:
     annualRevenue × testsPerYear × unsuccessfulRate × negativeShare
     × (testDays / 365) × eligibleTraffic × variantAllocation × negativeRpvLift
   and the headline is the share of that Jurny recovers by calling losers
   before they run. The two 50% inputs are placeholders until we have data. */
const NEGATIVE_SHARE = 0.5; // of unsuccessful tests, the ones that actually hurt
const ELIGIBLE_TRAFFIC = 0.5; // share of site traffic that enters tests
const VARIANT_ALLOCATION = 0.5; // 50/50 split
const NEGATIVE_RPV_LIFT = 0.05; // how much worse a losing variant earns per visitor

const MONTHLY_VISITORS = [500e3, 1e6, 2.5e6, 5e6, 10e6, 25e6, 50e6];
const ANNUAL_REVENUE = [50e6, 100e6, 250e6, 500e6, 1e9, 2.5e9, 5e9, 10e9];

function compact(n: number) {
  if (n >= 1e9) return `${+(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${+(n / 1e6).toFixed(1)}M`;
  return `${Math.round(n / 1e3)}K`;
}

function money(n: number) {
  return `$${compact(n)}`;
}

interface SliderProps {
  id: string;
  label: string;
  display: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
  valueText?: string;
}

const Slider = ({ id, label, display, min, max, step, value, onChange, valueText }: SliderProps) => (
  <div className="flex flex-col gap-2">
    <label htmlFor={id} className="flex justify-between gap-4 text-sm text-foreground">
      <span>{label}</span>
      <span className="font-semibold tabular-nums">{display}</span>
    </label>
    <input
      id={id}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      aria-valuetext={valueText ?? display}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-primary"
    />
  </div>
);

const RoiBand = () => {
  const [tests, setTests] = useState(40);
  const [visitorsIdx, setVisitorsIdx] = useState(2); // 2.5M
  const [revenueIdx, setRevenueIdx] = useState(3); // $500M
  const [lose, setLose] = useState(80); // 20% of tests win

  const monthlyVisitors = MONTHLY_VISITORS[visitorsIdx];
  const annualRevenue = ANNUAL_REVENUE[revenueIdx];
  const weeklyVisitors = (monthlyVisitors * 12) / 52;
  const weeks = Math.max(MIN_WEEKS, Math.ceil(VISITORS_PER_TEST / weeklyVisitors));

  const testsPerYear = tests * 4;
  const unsuccessfulRate = lose / 100;
  const annualRevenueLost =
    annualRevenue *
    testsPerYear *
    unsuccessfulRate *
    NEGATIVE_SHARE *
    ((weeks * 7) / 365) *
    ELIGIBLE_TRAFFIC *
    VARIANT_ALLOCATION *
    NEGATIVE_RPV_LIFT;
  const recovered = annualRevenueLost * HIT_RATE;
  const caught = Math.round(testsPerYear * unsuccessfulRate * NEGATIVE_SHARE * HIT_RATE);
  // Every test called in a day instead of running its full length.
  const freed = Math.round(testsPerYear * (weeks - 0.2));

  return (
    <section
      id="roi"
      className="scroll-mt-14 bg-primary py-14 text-primary-foreground sm:scroll-mt-16 sm:py-20 lg:py-24"
    >
      <div className="container mx-auto px-4 sm:px-6">
        <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-2 lg:gap-14">
          <Reveal>
            <h2 className="flex flex-col gap-3">
              <span className="text-7xl font-medium leading-none tracking-[-0.05em] text-highlight tabular-nums sm:text-8xl xl:text-[8.5rem]">
                {money(recovered)}
              </span>
              <span className="text-2xl font-medium tracking-[-0.03em] sm:text-4xl">recovered every year</span>
            </h2>
            <dl className="mt-10 flex gap-12 sm:gap-16">
              {[
                { value: caught, label: "losing tests stopped" },
                { value: freed, label: "weeks of testing freed" },
              ].map((s) => (
                <div key={s.label} className="flex flex-col-reverse gap-1">
                  <dt className="text-sm text-white/80 sm:text-base">{s.label}</dt>
                  <dd className="text-5xl font-medium leading-none tracking-[-0.04em] tabular-nums sm:text-6xl">{s.value}</dd>
                </div>
              ))}
            </dl>
          </Reveal>

          <Reveal delay={100} asChild>
            <div className="flex flex-col gap-6 bg-background p-6 text-foreground sm:p-8">
              <Slider
                id="roi-tests"
                label="Tests per quarter"
                display={String(tests)}
                min={10}
                max={80}
                step={1}
                value={tests}
                onChange={setTests}
              />
              <Slider
                id="roi-visitors"
                label="Monthly visitors"
                display={compact(monthlyVisitors)}
                valueText={`${compact(monthlyVisitors)} visitors per month`}
                min={0}
                max={MONTHLY_VISITORS.length - 1}
                step={1}
                value={visitorsIdx}
                onChange={setVisitorsIdx}
              />
              <Slider
                id="roi-revenue"
                label="Annual revenue on the site"
                display={money(annualRevenue)}
                valueText={`${money(annualRevenue)} per year`}
                min={0}
                max={ANNUAL_REVENUE.length - 1}
                step={1}
                value={revenueIdx}
                onChange={setRevenueIdx}
              />
              <Slider
                id="roi-lose"
                label="Tests that lose or go flat"
                display={`${lose}%`}
                min={30}
                max={95}
                step={5}
                value={lose}
                onChange={setLose}
              />
              <p className="border-t border-border pt-4 text-sm text-muted-foreground">
                At this traffic, a live test takes about {weeks} {weeks === 1 ? "week" : "weeks"} to call.
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
};

export default RoiBand;
