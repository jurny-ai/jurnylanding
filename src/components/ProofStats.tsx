import Reveal from "@/components/Reveal";

const STATS = [
  { value: "1 day", label: "to a decision at a US enterprise retailer" },
  { value: "89%", label: "of test outcomes predicted correctly" },
  { value: "0", label: "real customers exposed" },
];

/**
 * The three headline numbers, on their own band below the advisors.
 * They sit in three columns and stack on mobile.
 */
const ProofStats = () => {
  return (
    <section className="bg-background pt-12 sm:pt-16">
      <div className="container mx-auto px-4 sm:px-6">
        <Reveal asChild>
          <dl className="mx-auto grid max-w-7xl sm:grid-cols-3">
            {STATS.map((stat, i) => (
              <div
                key={stat.label}
                className={`flex flex-col-reverse items-center justify-end gap-2 px-4 text-center ${
                  i > 0 ? "mt-10 sm:mt-0" : ""
                }`}
              >
                <dt className="max-w-[16rem] text-lg font-medium leading-snug tracking-tight text-foreground/70">
                  {stat.label}
                </dt>
                <dd className="text-6xl font-medium leading-none tracking-[-0.05em] text-primary sm:text-7xl">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
};

export default ProofStats;
