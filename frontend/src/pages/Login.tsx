import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from '../navigation';
import { useAuth } from '../contexts/AuthContext';

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const next = search.get('next') === '/checkout' ? '/checkout' : '/account';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if(busy) return;
    setBusy(true);
    const result = await login(email, password);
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
      <h1 className="mt-6 text-center font-display text-3xl text-ink">Welcome back</h1>
      <p className="mt-1 text-center text-sm text-ink-500">Sign in to see your account and order history.</p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-4">
        <p className="rounded-xl bg-warning-100 p-3 text-xs text-ink-700">Sign in with your Radar account. Your face profile stays on this device.</p>
        {error && <p className="rounded-lg bg-error-100 px-3 py-2 text-xs text-error">{error}</p>}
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
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-accent-600/40" />
          <p className={`mt-1.5 text-[11px] ${
            password.length > 0 && password.length < 10
              ? 'font-medium text-amber-700'
              : password.length >= 10
                ? 'font-medium text-emerald-700'
                : 'text-ink-500'
          }`}>
            {password.length > 0 && password.length < 10
              ? `Password must be at least 10 characters (${password.length}/10).`
              : password.length >= 10
                ? '✓ Password meets minimum length.'
                : 'Password must be at least 10 characters.'}
          </p>
        </label>
        <button type="submit" disabled={busy} className="inline-flex h-12 w-full items-center justify-center whitespace-nowrap rounded-full bg-ink px-6 text-sm font-semibold text-white hover:bg-ink-700 disabled:opacity-60">
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-500">
        New to Radar?{' '}
        <Link to={next === '/checkout' ? '/register?next=/checkout' : '/register'} className="font-medium text-accent-600 hover:underline">
          Create an account
        </Link>
      </p>
      <p className="mt-2 text-center text-xs text-ink-300">
        Or{' '}
        <Link to="/shop" className="underline hover:text-ink-500">
          continue browsing as a guest
        </Link>
      </p>
    </div>);

}
