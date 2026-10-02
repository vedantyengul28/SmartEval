import React, { type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ApprovalPreview } from '../components/auth/ApprovalPreview';
import { Logo } from '../components/ui/Logo';

/** Split-screen layout for sign-in and registration. */
export function AuthLayout({ children }: {children: ReactNode;}) {
  return (
    <div className="flex min-h-screen w-full bg-surface">
      <div className="flex w-full flex-col px-6 py-8 sm:px-10 lg:w-[52%] lg:px-16">
        <Link to="/" className="self-start rounded-md" aria-label="SmartEval home">
          <Logo />
        </Link>
        <main className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">{children}</main>
        <p className="text-xs text-ink-muted">© 2026 SmartEval · AI-assisted evaluation with teachers always in control.</p>
      </div>

      <aside className="hidden flex-1 flex-col justify-between bg-navy-900 p-12 text-white lg:flex">
        <div>
          <p className="text-sm font-medium text-[#4FD1AE]">Smarter Evaluation. Better Feedback.</p>
          <h2 className="mt-4 max-w-md font-serif text-[34px] font-semibold leading-tight">
            The AI suggests.
            <br />
            You decide.
          </h2>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-navy-300">
            Every mark SmartEval proposes waits for a teacher's approval before a student ever sees it.
          </p>
        </div>
        <ApprovalPreview />
        <ol className="flex items-center gap-3 text-[13px] text-navy-300">
          {['Automate', 'Assist', 'Verify', 'Approve'].map((step, i) =>
          <li key={step} className="flex items-center gap-3">
              <span className={i === 3 ? 'font-medium text-white' : ''}>{step}</span>
              {i < 3 && <span aria-hidden="true" className="text-navy-500">→</span>}
            </li>
          )}
        </ol>
      </aside>
    </div>);

}