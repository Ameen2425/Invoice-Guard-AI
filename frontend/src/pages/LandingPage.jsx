import { useCallback } from 'react';
import { HeroSection } from '../components/landing/HeroSection';
import { LandingNavbar } from '../components/landing/LandingNavbar';
import {
  FAQAndCTASection,
  HowItWorksSection,
  LandingFooter,
  TrustAndFeaturesSection,
  WhyAndSecuritySection,
} from '../components/landing/LandingSections';
import { ProductShowcaseSection } from '../components/landing/ProductShowcaseSection';

export function LandingPage() {
  const handleScrollTo = useCallback((sectionId) => {
    if (!sectionId || sectionId === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  return (
    <div className="min-h-screen bg-white text-[#172B4D] antialiased">
      <LandingNavbar onScrollTo={handleScrollTo} />
      <main>
        <HeroSection onScrollTo={handleScrollTo} />
        <TrustAndFeaturesSection />
        <HowItWorksSection />
        <ProductShowcaseSection />
        <WhyAndSecuritySection />
        <FAQAndCTASection onScrollTo={handleScrollTo} />
      </main>
      <LandingFooter onScrollTo={handleScrollTo} />
    </div>
  );
}
