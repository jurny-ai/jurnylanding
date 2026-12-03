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
      "No. Jurny decides which ideas deserve live traffic. You keep testing, but only the variants likely to win, so your test calendar goes to the ideas that matter.",
  },
  {
    question: "How accurate are the predictions?",
    answer:
      "Across clients so far, Jurny predicts whether a test will win or lose 89% of the time. Before you rely on it, we check it against tests you\u2019ve already run. Every prediction comes with a confidence level, so you know which calls to trust and which to run live.",
  },
  {
    question: "What data do you need?",
    answer:
      "We start with a minimum set of data, so you see results fast. Each source you add, from analytics and session replay to past A/B test results, reviews and support tickets, makes the model more accurate.",
  },
  {
    question: "Where do the cohorts come from?",
    answer:
      "Your own segments. We build cohorts the way your team already cuts results: new vs. repeat, guest vs. signed-in, traffic source, device, loyalty tier. Each cohort is sized to your real traffic, so results reflect your actual customer mix.",
  },
  {
    question: "Does Jurny actually use the product, or just analyze screens?",
    answer:
      "It uses the product. Jurny\u2019s model of your customer population browses your site the way your customers would: it searches, picks sizes, adds to cart and checks out, in the control and the variant independently. That\u2019s how it can tell you where a step breaks and who it breaks for, not just that it broke.",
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
