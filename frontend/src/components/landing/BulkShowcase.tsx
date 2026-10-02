import React from 'react';
import { motion } from 'framer-motion';
import { CheckIcon, FileTextIcon, LoaderCircleIcon } from 'lucide-react';

const stages = ['PDF uploaded', 'Pages extracted', 'Roll numbers detected', 'Student sheets grouped', 'OCR processing', 'AI evaluation', 'Ready for review'];
const stats = [
['Pages processed', '75 / 100'],
['Students identified', '22'],
['Needs manual review', '3'],
['Failed pages', '1']];


export function BulkShowcase() {
  return (
    <section id="bulk" className="scroll-mt-16 bg-navy-900 text-white">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:py-24">
        <div>
          <h2 className="font-serif text-[34px] font-semibold leading-tight tracking-tight sm:text-[40px]">One PDF for the whole class.</h2>
          <p className="mt-4 max-w-md text-[16px] leading-relaxed text-navy-300">
            Scan a stack of answer sheets into a single file. SmartEval splits the pages, reads roll numbers, groups each student's sheets and evaluates
            them — sending anything uncertain to a manual review queue instead of guessing.
          </p>
          <dl className="mt-10 grid max-w-md grid-cols-2 gap-x-8 gap-y-6">
            {stats.map(([label, value]) =>
            <div key={label} className="border-t border-white/10 pt-3">
                <dt className="text-xs text-navy-400">{label}</dt>
                <dd className="tabular mt-1 text-2xl font-semibold">{value}</dd>
              </div>
            )}
          </dl>
        </div>

        <div className="rounded-2xl border border-white/10 bg-navy-800/60 p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10">
              <FileTextIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Class_AnswerSheets.pdf</p>
              <p className="text-xs text-navy-400">DBMS Internal Assessment · 84.2 MB</p>
            </div>
            <span className="tabular text-2xl font-semibold">75%</span>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
            <motion.div
              className="h-full rounded-full bg-[#4FD1AE]"
              initial={{ width: 0 }}
              whileInView={{ width: '75%' }}
              viewport={{ once: true }}
              transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }} />
            
          </div>
          <ol className="mt-6 space-y-0">
            {stages.map((stage, i) => {
              const done = i < 4;
              const active = i === 4;
              return (
                <li key={stage} className="flex items-center gap-3 py-2 text-sm">
                  <span
                    className={
                    done ?
                    'flex h-5 w-5 items-center justify-center rounded-full bg-[#4FD1AE] text-navy-900' :
                    active ?
                    'flex h-5 w-5 items-center justify-center rounded-full border border-[#4FD1AE] text-[#4FD1AE]' :
                    'h-5 w-5 rounded-full border border-white/20'
                    }>
                    
                    {done && <CheckIcon className="h-3 w-3" aria-hidden="true" />}
                    {active && <LoaderCircleIcon className="h-3 w-3 animate-spin" aria-hidden="true" />}
                  </span>
                  <span className={done || active ? 'text-white' : 'text-navy-400'}>{stage}</span>
                  {active && <span className="ml-auto text-xs text-navy-300">Page 75 of 100</span>}
                </li>);

            })}
          </ol>
        </div>
      </div>
    </section>);

}