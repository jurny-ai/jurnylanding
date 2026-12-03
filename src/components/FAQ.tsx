"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import Reveal from "@/components/Reveal";

const faqs = [
  {
    question: "Does this replace live A/B testing?",
    answer:
      "It changes what goes into it. Jurny tests every variant in a day, so the losers are cut before any real customer sees them. Ship the winner straight away, or confirm it with a live test on that one variant.",
  },
  {
    question: "How accurate is a directional prediction?",
    answer:
      "Directional means Jurny calls which variant wins and roughly how far apart they are, not an exact conversion rate. We calibrate against tests you have already run, so you can see how the model performed on your own history before you rely on it for the next one.",
  },
  {
    question: "What data do you need?",
    answer:
      "Whatever you already have. Analytics, session replays, reviews and surveys are the usual starting points, and order history, support tickets, interviews and past test results help too. More data sharpens the model, but one or two sources is enough to start.",
  },
  {
    question: "Where do the cohorts come from?",
    answer:
      "Your own data. Jurny groups customers by how they actually behave, not from a stock list of personas, and you can add the segments your team already reports on.",
  },
  {
    question: "Does Jurny actually use the product, or just analyze screens?",
    answer:
      "It uses the product. Each simulated customer clicks through your live site, staging build or prototype trying to get something done, like picking a size or checking out, and every finding links to the session that produced it.",
  },
];

const FAQ = () => {
  return (
    <section id="faq" className="scroll-mt-14 bg-background py-14 sm:scroll-mt-16 sm:py-20" aria-labelledby="faq-title">
      <div className="container mx-auto px-4 sm:px-6">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.58fr_1.42fr] lg:gap-16">
            <Reveal>
              <h2
                id="faq-title"
                className="max-w-sm text-3xl font-medium leading-[1.02] tracking-[-0.04em] text-foreground sm:text-5xl"
              >
                Frequently asked questions
              </h2>
            </Reveal>

            <Reveal delay={100} className="border-t border-border">
              <Accordion type="single" collapsible>
                {faqs.map((faq) => (
                  <AccordionItem key={faq.question} value={faq.question}>
                    <AccordionTrigger className="py-5 text-left text-base font-semibold leading-snug text-foreground hover:no-underline sm:py-6 sm:text-lg [&>svg]:shrink-0">
                      {faq.question}
                    </AccordionTrigger>
                    <AccordionContent className="pb-5 pr-2 text-base leading-relaxed text-foreground/65 sm:pb-6 sm:pr-8">
                      {faq.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </Reveal>
        </div>
      </div>
    </section>
  );
};

export default FAQ;
