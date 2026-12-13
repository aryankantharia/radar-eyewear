import { useEffect, useState } from 'react';
import { Link, useNavigate } from '../navigation';
import { LogOutIcon, ScanFaceIcon, TrashIcon, PackageIcon, UserIcon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useFaceProfile } from '../contexts/FaceProfileContext';
import { MONK_SCALE } from '../data/monkScale';
import { formatInr } from '../utils/currency';

export function Account() {
  const { user, logout, deleteAccount, isLoading, ordersLoading, orderError, refreshOrders } = useAuth();
  const { profile, clearProfile } = useFaceProfile();
  const navigate = useNavigate();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  useEffect(() => {if (user) void refreshOrders().catch(() => {});}, [user?.id, refreshOrders]);

  if (!user) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center sm:px-6">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ink/5">
          <UserIcon className="h-6 w-6 text-ink-500" />
        </div>
        <h1 className="mt-5 font-display text-3xl text-ink">{isLoading ? 'Loading your account…' : 'Sign in to view your account'}</h1>
        <p className="mt-2 text-sm text-ink-500">{isLoading ? 'Checking your saved session.' : 'Track orders and get faster checkout. Face profiles stay on this device.'}</p>
        {actionError && <p role="alert" className="mt-4 text-sm text-error">{actionError}</p>}
        {!isLoading && <div className="mt-6 flex gap-3">
          <Link to="/login" className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white hover:bg-ink-700">
            Sign in
          </Link>
          <Link to="/register" className="rounded-full border border-line px-6 py-3 text-sm font-semibold text-ink hover:bg-ink/5">
            Create account
          </Link>
        </div>}
      </div>);

  }

  const monkColor = profile ? MONK_SCALE.find((m) => m.level === profile.monkTone)?.hex : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-4xl text-ink">Hi, {user.name.split(' ')[0]}</h1>
          <p className="mt-1 text-sm text-ink-500">{user.email}</p>
        </div>
        <button
          disabled={busy}
          onClick={async () => {
            if (busy) return;
            setBusy(true);
            setActionError(null);
            try {await logout(); navigate('/');}
            catch (error) {setActionError(error instanceof Error ? error.message : 'Sign-out could not be confirmed. Please try again.');}
            finally {setBusy(false);}
          }}
          className="flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-ink/5">
          
          <LogOutIcon className="h-4 w-4" />
          Sign out
        </button>
      </div>
      {actionError && <p role="alert" className="mt-4 text-sm text-error">{actionError}</p>}

      <section className="mt-8 rounded-2xl border border-line bg-surface p-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <ScanFaceIcon className="h-4 w-4 text-scan-600" />
            Saved face profile
          </h2>
          {profile &&
          <button
            onClick={() => setConfirmingDelete(true)}
            className="flex items-center gap-1 text-xs font-medium text-error hover:underline">
            
              <TrashIcon className="h-3.5 w-3.5" />
              Delete
            </button>
          }
        </div>

        {profile ?
        <dl className="mt-4 grid grid-cols-2 gap-y-4 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs text-ink-500">Face shape</dt>
              <dd className="mt-0.5 font-medium capitalize text-ink">{profile.faceShape}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-500">Size</dt>
              <dd className="mt-0.5 font-medium capitalize text-ink">{profile.sizeCategory}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-500">Undertone</dt>
              <dd className="mt-0.5 font-medium capitalize text-ink">{profile.undertone}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-500">Skin tone</dt>
              <dd className="mt-1 flex items-center gap-2">
                {monkColor && <span className="h-3.5 w-3.5 rounded-full border border-black/10" style={{ backgroundColor: monkColor }} />}
                Monk {profile.monkTone}
              </dd>
            </div>
          </dl> :

        <div className="mt-4 flex items-center justify-between rounded-xl border border-dashed border-line p-4">
            <p className="text-sm text-ink-500">No face profile saved yet.</p>
            <Link to="/scan" className="text-sm font-medium text-scan-700 hover:underline">
              Scan now
            </Link>
          </div>
        }

        {confirmingDelete &&
        <div className="mt-4 flex items-center justify-between rounded-xl bg-error-100 p-3.5 text-sm text-error">
            <span>Delete your saved face profile? This can't be undone.</span>
            <div className="flex shrink-0 gap-2">
              <button onClick={() => setConfirmingDelete(false)} className="rounded-full px-3 py-1.5 text-xs font-medium hover:bg-black/5">
                Cancel
              </button>
              <button
              onClick={() => {
                clearProfile();
                setConfirmingDelete(false);
              }}
              className="rounded-full bg-error px-3 py-1.5 text-xs font-semibold text-white">
              
                Delete
              </button>
            </div>
          </div>
        }
      </section>

      <section className="mt-8 rounded-2xl border border-line bg-surface p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <PackageIcon className="h-4 w-4 text-ink-500" />
          Order history
        </h2>
        {orderError && <p role="alert" className="mt-4 text-sm text-error">{orderError} <button onClick={() => void refreshOrders().catch(() => {})} className="font-medium hover:underline">Try again</button></p>}
        {user.orders.length === 0 ?
        <p className="mt-4 text-sm text-ink-500">{ordersLoading ? 'Loading your orders…' : orderError ? 'Order history is currently unavailable.' : 'No orders yet.'}</p> :

        <ul className="mt-4 divide-y divide-line">
            {user.orders.map((order) =>
          <li key={order.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-medium text-ink">#{order.id}</p>
                  <p className="text-xs text-ink-500">
                    {new Date(order.createdAt).toLocaleDateString()} · {order.items.length} item{order.items.length > 1 ? 's' : ''}
                  </p>
                </div>
                <span className="text-sm font-semibold text-ink">{formatInr(order.total)}</span>
              </li>
          )}
          </ul>
        }
      </section>

      <section className="mt-8 rounded-2xl border border-error/30 bg-error-100/40 p-6">
        <h2 className="text-sm font-semibold text-error">Deactivate account</h2>
        <p className="mt-1 text-xs text-ink-500">Disables sign-in and clears your face profile from this device. Account details and submitted order records are retained on the server.</p>
        <button
          disabled={busy}
          onClick={async () => {
            if(busy || !window.confirm('Deactivate your account? You will no longer be able to sign in. Account details and order records are retained.')) return;
            setBusy(true);
            setActionError(null);
            try {
              await deleteAccount();
              clearProfile();
              navigate('/');
            } catch (error) {setActionError(error instanceof Error ? error.message : 'Account deactivation failed. Please try again.');}
            finally {setBusy(false);}
          }}
          className="mt-3 rounded-full border border-error px-4 py-2 text-xs font-semibold text-error hover:bg-error hover:text-white">
          
          Deactivate my account
        </button>
      </section>
    </div>);

}
