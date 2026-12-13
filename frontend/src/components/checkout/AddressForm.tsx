import { useState } from 'react';
import { Link } from '../../navigation';
import { InfoIcon } from 'lucide-react';
import type { Address } from '../../types/user';
import { useAuth } from '../../contexts/AuthContext';

interface AddressFormProps {
  initial: Address;
  onSubmit: (address: Address) => void;
}

export function AddressForm({ initial, onSubmit }: AddressFormProps) {
  const { isAuthenticated } = useAuth();
  const [address, setAddress] = useState<Address>(initial);
  const [error, setError] = useState<string | null>(null);

  const update = (field: keyof Address, value: string) => setAddress((prev) => ({ ...prev, [field]: value }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if([address.fullName,address.line1,address.city,address.state].some(v => !v.trim())) {setError('Complete each required address field.'); return;}
        const postalPattern = address.country === 'India' ? /^[1-9]\d{5}$/ : /^\d{5}(-\d{4})?$/;
        if(!postalPattern.test(address.postalCode.trim())) {setError('Enter a valid postal code for the selected country.'); return;}
        setError(null);
        onSubmit(address);
      }}
      className="space-y-5">
      
      {!isAuthenticated &&
      <div className="flex items-start gap-2 rounded-xl border border-line bg-surface p-3.5 text-xs text-ink-500">
          <InfoIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Checking out as a guest.{' '}
          <Link to="/login" className="font-medium text-accent-600 hover:underline">
            Sign in
          </Link>{' '}
          for faster checkout next time — or continue below.
        </div>
      }

      <h2 className="text-sm font-semibold text-ink">Shipping address</h2>
      <p className="text-xs text-ink-500">Use fictional contact details. This demo does not send email or ship orders.</p>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Email" type="email" value={address.email ?? ''} onChange={v => update('email',v)} className="sm:col-span-2" />
        <Field label="Full name" value={address.fullName} onChange={(v) => update('fullName', v)} className="sm:col-span-2" />
        <Field label="Address line 1" value={address.line1} onChange={(v) => update('line1', v)} className="sm:col-span-2" />
        <Field label="Address line 2 (optional)" value={address.line2 ?? ''} onChange={(v) => update('line2', v)} required={false} className="sm:col-span-2" />
        <Field label="City" value={address.city} onChange={(v) => update('city', v)} />
        <Field label="State" value={address.state} onChange={(v) => update('state', v)} />
        <Field label="Postal code" value={address.postalCode} onChange={(v) => update('postalCode', v)} />
        <label className="block"><span className="text-xs font-medium text-ink-500">Country</span><select value={address.country} onChange={e => update('country',e.target.value)} className="mt-1.5 w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-sm"><option>India</option></select></label>
      </div>
      <button type="submit" className="inline-flex h-12 w-full items-center justify-center whitespace-nowrap rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors duration-150 hover:bg-ink-700">
        Continue to payment
      </button>
    </form>);

}

function Field({
  label,
  value,
  onChange,
  required = true,
  className = '',
  type = 'text'






}: {label: string;value: string;onChange: (v: string) => void;required?: boolean;className?: string;type?: string;}) {
  return (
    <label className={`block ${className}`}>
      <span className="text-xs font-medium text-ink-500">{label}</span>
      <input
        type={type}
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent-600/40" />
      
    </label>);

}
