import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRightIcon } from 'lucide-react';
import { buttonStyles } from '../ui/Button';
import { HeroPreview } from './HeroPreview';

export function Hero() {
  const ease = [0.23, 1, 0.32, 1] as const;
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div className="mx-auto max-w-7xl px-5 pb-16 pt-14 sm:px-8 lg:pb-24 lg:pt-20">
        <div className="grid items-end gap-8 lg:grid-cols-12 lg:gap-12">
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease }}
            className="font-serif text-[44px] font-semibold leading-[1.04] tracking-tight text-ink sm:text-[56px] lg:col-span-7 lg:text-[68px]">
            
            Evaluate Smarter.
            <br />
            <span className="text-accent">Give Better Feedback.</span>
          </motion.h1>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease, delay: 0.08 }}
            className="lg:col-span-5 lg:pb-2">
            
            <p className="text-[17px] leading-relaxed text-ink-soft">
              SmartEval combines OCR, semantic AI evaluation and automated programming assessment to reduce repetitive checking while keeping
              teachers in control.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/register" className={buttonStyles({ variant: 'primary', size: 'lg' })}>
                Get Started
                <ArrowRightIcon className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a href="#how" className={buttonStyles({ variant: 'secondary', size: 'lg' })}>
                Explore Platform
              </a>
            </div>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease, delay: 0.16 }}
          className="mt-14 lg:mt-16">
          
          <HeroPreview />
        </motion.div>
      </div>
    </section>);

}