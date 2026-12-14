import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from '../navigation';
import { useAuth } from '../contexts/AuthContext';

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const next = search.get('next') === '/checkout' ? '/checkout' : '/account';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if(busy) return;
    setBusy(true);
    const result = await register(name, email, password);
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Something went wrong.');
      return;
    }
    navigate(next);
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-16 sm:px-6">
      <div className="flex items-center justify-center">
        <img
          src="/radar-logo.png"
          alt="Radar"
          className="h-9 w-auto object-contain"
        />
      </div>
      <h1 className="mt-6 text-center font-display text-3xl text-ink">Create your account</h1>
      <p className="mt-1 text-center text-sm text-ink-500">Create an account to track your orders.</p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-4">
        <p className="text-xs text-ink-500">Your account is stored securely on the server. Face profiles stay on this device.</p>
        {error && <p className="rounded-lg bg-error-100 px-3 py-2 text-xs text-error">{error}</p>}
        <label className="block">
          <span className="text-xs font-medium text-ink-500">Full name <span className="text-error">*</span></span>
          <input
            type="text"
            required
            placeholder="e.g. Aarav Patel"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-accent-600/40" />
          
        </label>
        <label className="block">
          <span className="text-xs font-medium text-ink-500">Email <span className="text-error">*</span></span>
          <input
            type="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-accent-600/40" />
          
        </label>
        <label className="block">
          <span className="text-xs font-medium text-ink-500">Password <span className="text-error">*</span></span>
          <input
            type="password"
            required
            minLength={10}
            maxLength={128}
            placeholder="Minimum 10 characters"
            title="Between 10 and 128 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-accent-600/40" />
          <div className="mt-1.5 flex items-center justify-between text-[11px]">
            <span className={
              password.length === 0
                ? 'text-ink-500'
                : password.length >= 10 && password.length <= 128
                  ? 'font-medium text-emerald-700'
                  : 'font-medium text-amber-700'
            }>
              {password.length === 0
                ? 'Must be 10–128 characters.'
                : password.length < 10
                  ? `Enter at least ${10 - password.length} more character${10 - password.length === 1 ? '' : 's'} (min 10).`
                  : password.length > 128
                    ? 'Password cannot exceed 128 characters.'
                    : '✓ Password length is valid.'}
            </span>
            <span className="font-mono text-ink-400">{password.length}/10+</span>
          </div>
        </label>
        <button type="submit" disabled={busy} className="inline-flex h-12 w-full items-center justify-center whitespace-nowrap rounded-full bg-ink px-6 text-sm font-semibold text-white hover:bg-ink-700 disabled:opacity-60">
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-500">
        Already have an account?{' '}
        <Link to={next === '/checkout' ? '/login?next=/checkout' : '/login'} className="font-medium text-accent-600 hover:underline">
          Sign in
        </Link>
      </p>
    </div>);

}
