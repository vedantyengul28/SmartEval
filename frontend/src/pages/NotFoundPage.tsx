import React from 'react';
import { Link } from 'react-router-dom';
import { buttonStyles } from '../components/ui/Button';
import { Logo } from '../components/ui/Logo';
import { useAuth } from '../contexts/AuthContext';

export function NotFoundPage() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-canvas px-6 text-center">
      <Logo />
      <p className="mt-10 font-mono text-sm text-ink-muted">404</p>
      <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">This page doesn't exist</h1>
      <p className="mt-2 max-w-sm text-sm text-ink-muted">The link may be outdated, or the page may have moved.</p>
      <Link to={user ? `/${user.role}/dashboard` : '/'} className={buttonStyles({ variant: 'primary', className: 'mt-6' })}>
        {user ? 'Back to dashboard' : 'Back to home'}
      </Link>
    </div>);

}