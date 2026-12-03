import Header from "@/components/Header";
import Hero from "@/components/Hero";
import Advisors from "@/components/Advisors";
import ProofStats from "@/components/ProofStats";
import SampleReport from "@/components/SampleReport";
import RoiBand from "@/components/RoiBand";
import HowItWorks from "@/components/HowItWorks";
import AccuracyLadder from "@/components/AccuracyLadder";
import FAQ from "@/components/FAQ";
import ClosingCta from "@/components/ClosingCta";
import Footer from "@/components/Footer";
import ScrollTracker from "@/components/ScrollTracker";

export default function Home() {
  return (
    // overflow-x-clip, not overflow-x-hidden: `hidden` on one axis forces the
    // other axis to `auto`, which makes this div a scroll container and stops
    // the pinned panel in HowItWorks from ever sticking. `clip` contains
    // the same overflow without creating a scrollport.
    <div className="min-h-screen bg-background overflow-x-clip">
      <Header />
      <Hero />
      <Advisors />
      <ProofStats />
      <SampleReport />
      <HowItWorks />
      <RoiBand />
      <AccuracyLadder />
      <FAQ />
      <ClosingCta />
      <Footer />
      <ScrollTracker />
    </div>
  );
}
