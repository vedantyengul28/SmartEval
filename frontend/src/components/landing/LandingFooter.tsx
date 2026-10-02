import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../ui/Logo';

const columns = [
{
  title: 'Product',
  links: [
  { label: 'How it works', href: '#how' },
  { label: 'Evaluation types', href: '#types' },
  { label: 'Bulk processing', href: '#bulk' },
  { label: 'Features', href: '#features' }]

},
{
  title: 'Platform',
  links: [
  { label: 'Teacher sign in', to: '/login' },
  { label: 'Student sign in', to: '/login' },
  { label: 'Create an account', to: '/register' }]

}];


export function LandingFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-muted">Smarter Evaluation. Better Feedback. AI-assisted evaluation with teachers always in control.</p>
        </div>
        {columns.map((col) =>
        <div key={col.title}>
            <h3 className="text-sm font-semibold text-ink">{col.title}</h3>
            <ul className="mt-4 space-y-2.5">
              {col.links.map((l) =>
            <li key={l.label}>
                  {'to' in l && l.to ?
              <Link to={l.to} className="text-sm text-ink-muted transition-colors hover:text-ink">
                      {l.label}
                    </Link> :

              <a href={'href' in l ? l.href : '#'} className="text-sm text-ink-muted transition-colors hover:text-ink">
                      {l.label}
                    </a>
              }
                </li>
            )}
            </ul>
          </div>
        )}
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-7xl px-5 py-5 text-xs text-ink-muted sm:px-8">© 2026 SmartEval. Final-year project — Computer Engineering.</p>
      </div>
    </footer>);

}