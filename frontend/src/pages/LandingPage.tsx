import React from 'react';
import { BulkShowcase } from '../components/landing/BulkShowcase';
import { CallToAction } from '../components/landing/CallToAction';
import { CollaborationSection } from '../components/landing/CollaborationSection';
import { EvaluationTypes } from '../components/landing/EvaluationTypes';
import { FeatureGrid } from '../components/landing/FeatureGrid';
import { Hero } from '../components/landing/Hero';
import { HowItWorks } from '../components/landing/HowItWorks';
import { LandingFooter } from '../components/landing/LandingFooter';
import { LandingNavbar } from '../components/landing/LandingNavbar';
import { ProgrammingShowcase } from '../components/landing/ProgrammingShowcase';
import { TrustSection } from '../components/landing/TrustSection';

export function LandingPage() {
  return (
    <div className="min-h-screen w-full bg-canvas">
      <LandingNavbar />
      <main>
        <Hero />
        <HowItWorks />
        <EvaluationTypes />
        <CollaborationSection />
        <BulkShowcase />
        <ProgrammingShowcase />
        <FeatureGrid />
        <TrustSection />
        <CallToAction />
      </main>
      <LandingFooter />
    </div>);

}