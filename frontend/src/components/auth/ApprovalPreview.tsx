import React from 'react';
import { motion } from 'framer-motion';
import { ArrowDownIcon, CircleCheckIcon, ScanSearchIcon } from 'lucide-react';

/** Product snippet for the auth screen: AI suggestion → teacher-approved result. */
export function ApprovalPreview() {
  const ease = [0.23, 1, 0.32, 1] as const;
  return (
    <div className="max-w-md" aria-hidden="true">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease, delay: 0.1 }}
        className="rounded-xl border border-dashed border-[#8C96F0]/50 bg-navy-800/60 p-4">
        
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#B4BBF7]">
            <ScanSearchIcon className="h-3.5 w-3.5" />
            AI suggestion · not final
          </span>
          <span className="text-navy-300">86% confidence</span>
        </div>
        <div className="mt-3 flex items-end justify-between">
          <div>
            <p className="text-[13px] text-navy-200">Rahul Patil · Explain normalization</p>
            <p className="mt-1 text-xs text-navy-400">Missing: 3NF explanation</p>
          </div>
          <p className="tabular text-2xl font-semibold text-[#B4BBF7]">
            8<span className="text-sm text-navy-400"> / 10</span>
          </p>
        </div>
      </motion.div>

      <div className="flex justify-center py-2 text-navy-500">
        <ArrowDownIcon className="h-4 w-4" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease, delay: 0.3 }}
        className="rounded-xl border border-white/15 bg-white p-4 text-ink">
        
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-ink">Teacher decision</span>
          <span className="inline-flex items-center gap-1 font-medium text-success">
            <CircleCheckIcon className="h-3.5 w-3.5" />
            Approved
          </span>
        </div>
        <div className="mt-3 flex items-end justify-between">
          <p className="max-w-[230px] text-[13px] leading-snug text-ink-soft">“Good grasp of 2NF. Define transitive dependency for 3NF.”</p>
          <p className="tabular text-2xl font-semibold text-ink">
            7.5<span className="text-sm text-ink-muted"> / 10</span>
          </p>
        </div>
      </motion.div>
    </div>);

}