"use client";

import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import Reveal from "@/components/Reveal";
import { track } from "@/lib/analytics";

const ClosingCta = () => {
  return (
    <section id="demo" className="scroll-mt-14 bg-background pb-14 sm:scroll-mt-16 sm:pb-20">
      <div className="container mx-auto px-4 sm:px-6">
        <Reveal className="mx-auto flex max-w-7xl flex-col items-center gap-7 bg-primary px-6 py-14 text-center sm:px-12 sm:py-[4.5rem]">
          <h2 className="text-4xl font-medium leading-[1.02] tracking-[-0.045em] text-highlight sm:text-6xl">
            Bring a test.
            <br />
            We&rsquo;ll call the winner.
          </h2>
          <Button
            size="lg"
            className="h-auto w-full justify-center rounded-none border border-white bg-white px-8 py-4 text-sm font-bold text-primary hover:bg-white/90 sm:w-auto"
            asChild
          >
            <a
              href="https://calendly.com/jurny-ai/new-meeting"
              onClick={() => track("cta_clicked", { location: "closing_cta", label: "Book a Demo" })}
            >
              Book a Demo
              <ArrowRight className="ml-2 h-4 w-4" />
            </a>
          </Button>
        </Reveal>
      </div>
    </section>
  );
};

export default ClosingCta;
