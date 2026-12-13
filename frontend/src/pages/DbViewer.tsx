import { useState } from 'react';
import { DatabaseIcon, ShieldCheckIcon, LockIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { LiveDbPanel } from '../components/admin/LiveDbPanel';
import { Link } from '../navigation';

export function DbViewer() {
  const { user, login, isLoading: authLoading } = useAuth();
  const [email, setEmail] = useState('admin@radar.com');
  const [password, setPassword] = useState('AdminRadar2026!');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(email, password);
      toast.success('Authenticated for Live Database Viewer');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary-600 border-t-transparent" />
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="flex min-h-[75vh] items-center justify-center bg-paper px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-8 shadow-soft">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-100 text-primary-700">
            <DatabaseIcon className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-center font-display text-2xl font-bold text-ink">
            Live Database Viewer
          </h1>
          <p className="mt-1.5 text-center text-xs text-ink-500">
            Administrator authentication is required to inspect live SQLite tables.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-ink-700">Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-line bg-paper/50 px-3.5 py-2.5 text-sm text-ink focus:border-primary-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-700">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-line bg-paper/50 px-3.5 py-2.5 text-sm text-ink focus:border-primary-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-primary-600 py-3 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-60"
            >
              <LockIcon className="h-4 w-4" />
              <span>{submitting ? 'Signing in...' : 'Open Live Database'}</span>
            </button>
          </form>

          <p className="mt-4 text-center text-[11px] text-ink-500">
            Pre-configured admin: <code className="font-mono text-ink">admin@radar.com</code> /{' '}
            <code className="font-mono text-ink">AdminRadar2026!</code>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper pb-16">
      <div className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary-600 text-white">
              <DatabaseIcon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold text-ink">Radar Live Database Viewer</h1>
              <p className="text-xs text-ink-500">
                Real-time inspection of live SQLite tables (sensitive hashes redacted)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-primary-100 px-3 py-1 text-xs font-semibold text-primary-800">
              <ShieldCheckIcon className="h-3.5 w-3.5" />
              Admin Verified
            </span>
            <Link
              to="/admin"
              className="rounded-full border border-line px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-paper"
            >
              Admin Portal
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <LiveDbPanel />
      </div>
    </div>
  );
}
