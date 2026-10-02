import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightIcon } from 'lucide-react';
import { buttonStyles } from '../ui/Button';

export function CallToAction() {
  return (
    <section className="px-5 py-20 sm:px-8 lg:py-24">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 rounded-2xl bg-navy-900 px-8 py-12 text-white sm:px-12 lg:flex-row lg:items-center">
        <div>
          <h2 className="font-serif text-[30px] font-semibold leading-tight sm:text-[36px]">Spend your time on feedback, not on checking.</h2>
          <p className="mt-3 max-w-xl text-[15px] text-navy-300">Set up your first assessment in minutes. Teachers stay in control from the first answer to the published result.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/register" className={buttonStyles({ variant: 'accent', size: 'lg' })}>
            Get Started
            <ArrowRightIcon className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link to="/login" className={buttonStyles({ size: 'lg', className: 'border-white/20 bg-transparent text-white shadow-none hover:border-white/40 hover:bg-white/5' })}>
            Open the demo
          </Link>
        </div>
      </div>
    </section>);

}