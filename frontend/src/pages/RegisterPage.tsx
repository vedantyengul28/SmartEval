import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { LockIcon, MailIcon, UserIcon } from 'lucide-react';
import { toast } from 'sonner';
import { RoleSelector } from '../components/auth/RoleSelector';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Input';
import { useAuth } from '../contexts/AuthContext';
import { AuthLayout } from '../layouts/AuthLayout';
import type { UserRole } from '../types/user';
import { SELF_SERVICE_ROLES } from '../types/user';
import { cn } from '../utils/cn';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Errors = Partial<Record<'name' | 'email' | 'password' | 'confirm' | 'terms' | 'form', string>>;

function strengthOf(password: string): {score: number;label: string;} {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return { score, label: ['Too short', 'Weak', 'Fair', 'Good', 'Strong'][score] };
}

export function RegisterPage() {
  const { register, user } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState<UserRole>('teacher');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={`/${user.role}/dashboard`} replace />;

  const strength = strengthOf(password);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Errors = {};
    if (name.trim().length < 2) next.name = 'Enter your full name.';
    if (!EMAIL_RE.test(email)) next.email = 'Enter a valid email address.';
    if (password.length < 8) next.password = 'Use at least 8 characters.';
    if (confirm !== password) next.confirm = 'Passwords do not match.';
    if (!terms) next.terms = 'Please accept the terms to continue.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSubmitting(true);
    try {
      const created = await register({ name: name.trim(), email, password, role });
      toast.success('Account created', { description: 'You are now signed in to SmartEval.' });
      navigate(`/${created.role}/dashboard`, { replace: true });
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Registration failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <h1 className="font-serif text-[30px] font-semibold tracking-tight text-ink">Create your account</h1>
      <p className="mt-1.5 text-sm text-ink-muted">Teachers evaluate and approve. Students submit and view results.</p>

      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        <RoleSelector value={role} onChange={setRole} roles={SELF_SERVICE_ROLES} />
        {errors.form &&
        <p role="alert" className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger">
            {errors.form}
          </p>
        }
        <Field label="Full name" htmlFor="name" error={errors.name}>
          <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} invalid={!!errors.name} leftIcon={<UserIcon className="h-4 w-4" />} placeholder={role === 'teacher' ? 'Dr.P.P.Patil' : 'Vedant YEngul'} />
        </Field>
        <Field label="Institutional email" htmlFor="reg-email" error={errors.email}>
          <Input id="reg-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={!!errors.email} leftIcon={<MailIcon className="h-4 w-4" />} placeholder="you@college.edu" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password" htmlFor="reg-password" error={errors.password}>
            <Input id="reg-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} invalid={!!errors.password} leftIcon={<LockIcon className="h-4 w-4" />} />
          </Field>
          <Field label="Confirm password" htmlFor="reg-confirm" error={errors.confirm}>
            <Input id="reg-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} invalid={!!errors.confirm} />
          </Field>
        </div>
        {password &&
        <div className="flex items-center gap-3" aria-live="polite">
            <div className="grid flex-1 grid-cols-4 gap-1">
              {[1, 2, 3, 4].map((i) =>
            <span key={i} className={cn('h-1 rounded-full transition-colors duration-200', i <= strength.score ? strength.score >= 3 ? 'bg-success' : 'bg-warning' : 'bg-subtle')} />
            )}
            </div>
            <span className="text-xs text-ink-muted">{strength.label}</span>
          </div>
        }
        <div>
          <label className="flex cursor-pointer items-start gap-2 text-[13px] text-ink-soft">
            <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-line accent-accent" />
            I agree to the terms of use and understand that AI-generated marks are suggestions reviewed by teachers.
          </label>
          {errors.terms && <p className="mt-1.5 text-xs font-medium text-danger">{errors.terms}</p>}
        </div>
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={submitting}>
          Create {role} account
        </Button>
      </form>

      <p className="mt-8 text-sm text-ink-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-accent hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>);

}