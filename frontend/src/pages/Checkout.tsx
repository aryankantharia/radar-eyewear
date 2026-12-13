import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from '../navigation';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import type { Address, Order } from '../types/user';
import { AddressForm } from '../components/checkout/AddressForm';
import { PaymentForm } from '../components/checkout/PaymentForm';
import { OrderSummary } from '../components/checkout/OrderSummary';
import { OrderConfirmation } from '../components/checkout/OrderConfirmation';
import { orderTotals } from '../utils/checkout';
import { createOrder, orderPayload, type DemoPaymentToken } from '../utils/api';
import { currentSession } from '../utils/transport';

type Step = 'address' | 'payment' | 'confirmation';

const EMPTY_ADDRESS: Address = { fullName: '', line1: '', line2: '', city: '', state: '', postalCode: '', country: 'India' };

type CheckoutAttempt = {signature: string; id: string; storageKey: string};
async function savedAttempt(userId: string, payload: unknown): Promise<CheckoutAttempt> {
  if (!globalThis.crypto?.subtle || !crypto.randomUUID) throw new Error('Open Radar on localhost or HTTPS to place an order safely.');
  const bytes = new TextEncoder().encode(JSON.stringify({userId, payload}));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const signature = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
  const storageKey = `radar.checkout.attempt.v1.${userId}.${signature}`;
  try {
    const raw = sessionStorage.getItem(storageKey);
    let previous: {signature?: string;id?: string} | null = null;
    try { previous = raw ? JSON.parse(raw) : null; } catch { /* Replace malformed local metadata. */ }
    if (previous?.signature === signature && typeof previous.id === 'string' && /^[a-zA-Z0-9._:-]{8,128}$/.test(previous.id)) {
      return {signature, id: previous.id, storageKey};
    }
    const attempt = {signature, id: crypto.randomUUID(), storageKey};
    // Store only the opaque request ID and a hash, never the address or cart.
    sessionStorage.setItem(storageKey, JSON.stringify({signature, id: attempt.id}));
    return attempt;
  } catch {
    throw new Error('Enable site session storage before placing an order so retries remain safe.');
  }
}

function clearAttempt(attempt: CheckoutAttempt) {
  try {
    const saved = sessionStorage.getItem(attempt.storageKey);
    if (saved && (JSON.parse(saved) as {id?: string}).id === attempt.id) sessionStorage.removeItem(attempt.storageKey);
  } catch { /* The confirmed order is already safely committed on the server. */ }
}

export function Checkout() {
  const { lines, subtotal, clearCart } = useCart();
  const { user, addOrder, isLoading } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>('address');
  const [address, setAddress] = useState<Address>({ ...EMPTY_ADDRESS, fullName: user?.name ?? '' });
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const pending = useRef(false);
  const attempt = useRef<CheckoutAttempt | null>(null);
  const mounted = useRef(true);
  useEffect(() => {mounted.current=true;return ()=>{mounted.current=false;};}, []);
  const [error,setError]=useState<string|null>(null);
  useEffect(() => { if(!isLoading && lines.length === 0 && step !== 'confirmation') navigate('/cart', {replace: true}); }, [isLoading, lines.length, step, navigate]);

  const {shipping, tax, total} = orderTotals(subtotal);

  if (!isLoading && lines.length === 0 && step !== 'confirmation') {
    return null;
  }

  const handlePlaceOrder = async (paymentToken:DemoPaymentToken) => {
    if(pending.current || submitting) return;
    if (!user || isLoading) {setError('Sign in before placing your order.'); return;}
    const userId = user.id;
    pending.current=true;
    setError(null);
    setSubmitting(true);
    try {
      attempt.current = await savedAttempt(userId, orderPayload(lines, address, paymentToken));
      if (currentSession()?.id !== userId) throw new Error('Your session changed. Sign in again before ordering.');
      const order=await createOrder(lines,address,paymentToken,attempt.current.id);
      clearAttempt(attempt.current);
      attempt.current = null;
      if (currentSession()?.id !== userId) throw new Error('Your order was saved for the previous account. Sign in to that account to view it.');
      addOrder(order);
      clearCart();
      if(!mounted.current)return;
      setConfirmedOrder(order);
      setStep('confirmation');
    }catch(e){
      if(mounted.current)setError(e instanceof Error?e.message:'Could not save your order.');
      // Keep the same request ID on all failures, including uncertain 500/503s.
      // A changed canonical payload gets a new ID; successful orders clear it.
    }finally{pending.current=false;if(mounted.current)setSubmitting(false);}
  };

  if (isLoading || !user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <h1 className="font-display text-4xl text-ink">Checkout</h1>
        <p className="mt-2 text-sm text-ink-500">{isLoading ? 'Checking your session…' : 'Sign in to place your order and save it to your account.'}</p>
        {!isLoading && <Link to="/login?next=/checkout" className="mt-6 inline-block rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white hover:bg-ink-700">Sign in</Link>}
      </div>);
  }

  if (step === 'confirmation' && confirmedOrder) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <OrderConfirmation order={confirmedOrder} />
      </div>);

  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-display text-4xl text-ink">Checkout</h1>
      <p className="mt-2 text-sm text-ink-500">Review your details and complete your order.</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-error-100 p-4 text-sm text-error">{error}</p>}

      <div className="mt-8 flex items-center gap-2 text-xs font-medium text-ink-500">
        <span className={step === 'address' ? 'text-ink' : ''}>1. Address</span>
        <span className="h-px w-6 bg-line" />
        <span className={step === 'payment' ? 'text-ink' : ''}>2. Payment</span>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_340px]">
        <div className="rounded-2xl border border-line bg-surface p-6">
          {step === 'address' &&
          <AddressForm
            initial={{...address, fullName: address.fullName || user.name, email: address.email || user.email}}
            onSubmit={(a) => {
              setAddress(a);
              setStep('payment');
            }} />

          }
          {step === 'payment' &&
          <PaymentForm total={total} submitting={submitting} onBack={() => setStep('address')} onSubmit={handlePlaceOrder} />
          }
        </div>

        <OrderSummary lines={lines} subtotal={subtotal} shipping={shipping} tax={tax} total={total} />
      </div>
    </div>);

}
