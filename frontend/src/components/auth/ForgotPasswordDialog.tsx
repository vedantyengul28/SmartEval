import React, { useEffect, useState, type FormEvent } from 'react';
import { MailIcon } from 'lucide-react';
import { toast } from 'sonner';
import { authApi } from '../../services/authApi';
import { Button } from '../ui/Button';
import { Field, Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordDialog({ open, onClose, defaultEmail }: {open: boolean;onClose: () => void;defaultEmail: string;}) {
  const [email, setEmail] = useState(defaultEmail);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (open) {
      setEmail(defaultEmail);
      setError(null);
    }
  }, [open, defaultEmail]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email)) {
      setError('Enter a valid email address.');
      return;
    }
    setSending(true);
    try {
      const { message } = await authApi.requestPasswordReset(email);
      toast.success('Check your inbox', { description: message });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset link.');
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Reset your password" description="We'll email you a link to choose a new password.">
      <form onSubmit={submit} className="space-y-4 pb-2" noValidate>
        <Field label="Email" htmlFor="reset-email" error={error}>
          <Input id="reset-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={!!error} leftIcon={<MailIcon className="h-4 w-4" />} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={sending}>
            Send reset link
          </Button>
        </div>
      </form>
    </Modal>);

}