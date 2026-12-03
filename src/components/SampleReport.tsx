import Reveal from "@/components/Reveal";

/*
 * Illustrative numbers. Replace with a real anonymised result before launch,
 * or confirm these are fine to show as a sample.
 */
const COHORTS = [
  { lift: "+1.8%", name: "Returning subscriber", negative: false },
  { lift: "+0.9%", name: "Gift buyer", negative: false },
  { lift: "+0.3%", name: "Comparison shopper", negative: false },
  { lift: "−0.7%", name: "First-time mobile", negative: true },
];

const ColumnLabel = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <h3 className={`text-sm font-bold uppercase tracking-[0.14em] ${className}`}>{children}</h3>
);

const CohortRow = ({ cohorts, className = "" }: { cohorts: typeof COHORTS; className?: string }) => (
  <dl className={`grid grid-cols-2 content-start gap-x-4 ${className}`}>
    {cohorts.map((c) => (
      <div key={c.name} className="flex flex-col-reverse gap-1">
        <dt className="text-sm text-muted-foreground">{c.name}</dt>
        <dd
          className={`text-4xl font-medium leading-none tracking-[-0.04em] ${
            c.negative ? "text-destructive-foreground" : "text-primary"
          }`}
        >
          {c.lift}
        </dd>
      </div>
    ))}
  </dl>
);

const SampleReport = () => {
  return (
    <section id="results" className="scroll-mt-14 bg-background py-14 sm:scroll-mt-16 sm:py-20">
      <div className="container mx-auto px-4 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <Reveal className="mb-8 sm:mb-10">
            <h2 className="text-3xl font-medium leading-[1.02] tracking-[-0.04em] text-foreground sm:text-5xl">
              The metrics that move, and why.
            </h2>
          </Reveal>

          <Reveal delay={100} asChild>
            <div className="border border-border bg-background">
              <p className="border-b border-border bg-secondary px-6 py-3 text-sm font-medium text-muted-foreground sm:px-8">
                Sticky add-to-cart vs. control
              </p>

              <div className="grid lg:grid-cols-3 lg:grid-rows-[auto_1fr_auto]">
                {/* What moves */}
                <div className="flex flex-col gap-5 bg-primary p-6 text-primary-foreground sm:p-8 lg:row-span-3 lg:grid lg:grid-rows-subgrid">
                  <div className="flex items-center justify-between gap-3">
                    <ColumnLabel className="text-white/85">Predicted lift</ColumnLabel>
                    <span className="border border-highlight px-2 py-0.5 text-[11px] font-bold tracking-[0.06em] text-highlight">
                      HIGH CONFIDENCE
                    </span>
                  </div>
                  <div>
                    <p className="text-6xl font-medium leading-none tracking-[-0.05em] text-highlight sm:text-7xl">
                      +0.6%
                    </p>
                    <p className="mt-2 text-sm text-white/85">add-to-cart rate</p>
                  </div>
                  <dl className="flex flex-col-reverse gap-0.5">
                    <dt className="text-xs text-white/85">revenue per visitor</dt>
                    <dd className="text-2xl font-medium tracking-[-0.03em]">+1.5%</dd>
                  </dl>
                </div>

                {/* Who it moves */}
                <div className="flex flex-col gap-5 border-b border-border p-6 sm:p-8 lg:border-b-0 lg:border-r lg:row-span-3 lg:grid lg:grid-rows-subgrid">
                  <ColumnLabel className="text-primary">Conversion by cohort</ColumnLabel>
                  <CohortRow cohorts={COHORTS.slice(0, 2)} />
                  <CohortRow cohorts={COHORTS.slice(2)}  />
                </div>

                {/* Why */}
                <div className="flex flex-col gap-5 p-6 sm:p-8 lg:row-span-3 lg:grid lg:grid-rows-subgrid">
                  <ColumnLabel className="text-destructive-foreground">Why first-time mobile leaves</ColumnLabel>
                  <blockquote className="self-start border-l-2 border-destructive-foreground pl-4 text-lg leading-[1.45] text-foreground">
                    &ldquo;The bar covers the size picker. Then checkout cleared my address.&rdquo;
                  </blockquote>
                  <ul className="flex flex-col gap-2.5 text-sm text-foreground">
                    <li className="flex items-center gap-2">
                      <span className="bg-destructive-foreground px-2 py-0.5 text-[11px] font-semibold tracking-[0.08em] text-white">
                        HIGH
                      </span>
                      Move bar above the fold on mobile
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="bg-muted px-2 py-0.5 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground">
                        MED
                      </span>
                      Keep address after autofill dismiss
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
};

export default SampleReport;
