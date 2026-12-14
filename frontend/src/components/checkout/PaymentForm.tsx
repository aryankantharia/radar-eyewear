import { useState } from 'react';
import { ShieldCheckIcon, ArrowLeftIcon } from 'lucide-react';
import { validateTestPayment } from '../../utils/checkout';
import type {DemoPaymentToken} from '../../utils/api';
import { formatInr } from '../../utils/currency';

interface PaymentFormProps {
  total: number;
  onBack: () => void;
  onSubmit: (token:DemoPaymentToken) => void;
  submitting: boolean;
}

export function PaymentForm({ total, onBack, onSubmit, submitting }: PaymentFormProps) {
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [expiry, setExpiry] = useState('12/28');
  const [cvc, setCvc] = useState('123');
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if(submitting) return;
        const declined=cardNumber.replace(/\s/g,'')==='4000000000000002';
        const problem = validateTestPayment(declined?'4242424242424242':cardNumber, expiry, cvc);
        setError(problem);
        if(problem) return;
        onSubmit(declined?'demo_decline':'demo_success');
      }}
      className="space-y-5">
      <p className="text-xs leading-relaxed text-ink-500">Demo only: use 4242 4242 4242 4242 for success or 4000 0000 0000 0002 for a decline. Never enter real card details.</p>
      {error && <p role="alert" className="rounded-lg bg-error-100 p-3 text-xs text-error">{error}</p>}
      
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-ink">Payment</h2>
        <span className="rounded-full bg-warning-100 px-2.5 py-1 text-[11px] font-semibold text-warning">Test mode</span>
      </div>

      <label className="block">
        <span className="text-xs font-medium text-ink-500">Card number <span className="text-error">*</span></span>
        <input
          type="text"
          required
          placeholder="4242 4242 4242 4242"
          value={cardNumber}
          onChange={(e) => setCardNumber(e.target.value)}
          className="mt-1.5 w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-sm text-ink placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-accent-600/40" />
        
      </label>
      <div className="grid grid-cols-2 gap-4">
        <label className="block">
          <span className="text-xs font-medium text-ink-500">Expiry <span className="text-error">*</span></span>
          <input
            type="text"
            required
            placeholder="MM/YY"
            value={expiry}
            onChange={(e) => setExpiry(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-sm text-ink placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-accent-600/40" />
          
        </label>
        <label className="block">
          <span className="text-xs font-medium text-ink-500">CVC <span className="text-error">*</span></span>
          <input
            type="text"
            required
            placeholder="123"
            value={cvc}
            onChange={(e) => setCvc(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-sm text-ink placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-accent-600/40" />
          
        </label>
      </div>

      <div className="flex items-center gap-1.5 text-xs text-ink-500">
        <ShieldCheckIcon className="h-3.5 w-3.5 text-success" />
        This is a simulated payment — no real charge is made.
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onBack}
          disabled={submitting}
          className="inline-flex h-12 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-line px-5 text-sm font-semibold text-ink hover:bg-ink/5">
          
          <ArrowLeftIcon className="h-4 w-4" />
          Back
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-12 flex-1 items-center justify-center whitespace-nowrap rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors duration-150 hover:bg-ink-700 disabled:opacity-60">
          
          {submitting ? 'Placing order…' : `Place order — ${formatInr(total)}`}
        </button>
      </div>
    </form>);

}
