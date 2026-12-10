import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { EyeIcon, EyeOffIcon, LockIcon, MailIcon } from 'lucide-react';
import { toast } from 'sonner';
import { ForgotPasswordDialog } from '../components/auth/ForgotPasswordDialog';
import { RoleSelector } from '../components/auth/RoleSelector';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Input';
import { useAuth } from '../contexts/AuthContext';
import { demoUsers } from '../data/mockData';
import { AuthLayout } from '../layouts/AuthLayout';
import type { UserRole } from '../types/user';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ROLE_LABELS: Record<UserRole, string> = {
  teacher: 'Teacher',
  student: 'Student',
  staff: 'Non-Teaching Staff',
  admin: 'Administrator',
};

interface FormErrors {
  email?: string;
  password?: string;
  form?: string;
}

export function LoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [role, setRole] = useState<UserRole>('teacher');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  if (user) return <Navigate to={`/${user.role}/dashboard`} replace />;

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!email.trim()) next.email = 'Email is required.';else
    if (!EMAIL_RE.test(email)) next.email = 'Enter a valid email address.';
    if (!password) next.password = 'Password is required.';else
    if (password.length < 6) next.password = 'Password must be at least 6 characters.';
    return next;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;
    setSubmitting(true);
    try {
      const signedIn = await login({ email, password, role, remember });
      toast.success(`Welcome back, ${signedIn.name.split(' ').slice(-1)[0]}`);
      const from = (location.state as {from?: string;} | null)?.from;
      navigate(from?.startsWith(`/${signedIn.role}`) ? from : `/${signedIn.role}/dashboard`, { replace: true });
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Sign in failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAccount = () => {
    setEmail(demoUsers[role].email);
    setPassword('demo1234');
    setErrors({});
  };

  return (
    <AuthLayout>
      <h1 className="font-serif text-[30px] font-semibold tracking-tight text-ink">Sign in</h1>
      <p className="mt-1.5 text-sm text-ink-muted">Choose your role to continue to SmartEval.</p>

      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <RoleSelector value={role} onChange={setRole} />

        {errors.form &&
        <p role="alert" className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger">
            {errors.form}
          </p>
        }

        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            invalid={!!errors.email}
            placeholder={role === 'student' ? 'roll.number@college.edu' : 'you@college.edu'}
            leftIcon={<MailIcon className="h-4 w-4" />} />
          
        </Field>

        <Field
          label="Password"
          htmlFor="password"
          error={errors.password}
          action={
          <button type="button" onClick={() => setForgotOpen(true)} className="text-xs font-medium text-accent hover:underline">
              Forgot password?
            </button>
          }>
          
          <Input
            id="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            invalid={!!errors.password}
            leftIcon={<LockIcon className="h-4 w-4" />}
            rightSlot={
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="rounded-md p-1.5 text-ink-muted hover:bg-subtle hover:text-ink">
              
                {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
              </button>
            } />
          
        </Field>

        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-soft">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 rounded border-line accent-accent" />
          Remember me on this device
        </label>

        <Button type="submit" variant="primary" size="lg" className="w-full" loading={submitting}>
          Sign in as {ROLE_LABELS[role]}
        </Button>

        <div className="rounded-lg border border-dashed border-line-strong px-3 py-2.5 text-[13px] text-ink-muted">
          Exploring the demo?{' '}
          <button type="button" onClick={fillDemoAccount} className="font-medium text-accent hover:underline">
            Fill in the {role} demo account
          </button>
        </div>
      </form>

      <p className="mt-8 text-sm text-ink-muted">
        New to SmartEval?{' '}
        <Link to="/register" className="font-medium text-accent hover:underline">
          Create an account
        </Link>
      </p>

      <ForgotPasswordDialog open={forgotOpen} onClose={() => setForgotOpen(false)} defaultEmail={email} />
    </AuthLayout>);

}