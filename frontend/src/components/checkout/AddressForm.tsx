import { useState } from 'react';
import { Link } from '../../navigation';
import { InfoIcon } from 'lucide-react';
import type { Address } from '../../types/user';
import { useAuth } from '../../contexts/AuthContext';

const INDIA_STATES_CITIES: Record<string, string[]> = {
  'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada', 'Guntur', 'Tirupati', 'Kakinada'],
  'Assam': ['Guwahati', 'Silchar', 'Dibrugarh', 'Jorhat'],
  'Bihar': ['Patna', 'Gaya', 'Bhagalpur', 'Muzaffarpur'],
  'Chandigarh': ['Chandigarh'],
  'Chhattisgarh': ['Raipur', 'Bhilai', 'Bilaspur'],
  'Delhi': ['New Delhi', 'North Delhi', 'South Delhi', 'Dwarka', 'Rohini'],
  'Goa': ['Panaji', 'Margao', 'Vasco da Gama', 'Mapusa'],
  'Gujarat': ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Gandhinagar', 'Bhavnagar'],
  'Haryana': ['Gurugram', 'Faridabad', 'Panipat', 'Ambala', 'Karnal'],
  'Himachal Pradesh': ['Shimla', 'Dharamshala', 'Manali', 'Solan'],
  'Jammu and Kashmir': ['Srinagar', 'Jammu', 'Anantnag'],
  'Jharkhand': ['Ranchi', 'Jamshedpur', 'Dhanbad', 'Bokaro'],
  'Karnataka': ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi', 'Belagavi'],
  'Kerala': ['Kochi', 'Thiruvananthapuram', 'Kozhikode', 'Thrissur', 'Kollam'],
  'Madhya Pradesh': ['Indore', 'Bhopal', 'Gwalior', 'Jabalpur', 'Ujjain'],
  'Maharashtra': ['Mumbai', 'Pune', 'Nagpur', 'Nashik', 'Thane', 'Aurangabad'],
  'Odisha': ['Bhubaneswar', 'Cuttack', 'Rourkela', 'Puri'],
  'Puducherry': ['Puducherry', 'Karaikal'],
  'Punjab': ['Ludhiana', 'Amritsar', 'Jalandhar', 'Patiala', 'Mohali'],
  'Rajasthan': ['Jaipur', 'Udaipur', 'Jodhpur', 'Kota', 'Ajmer'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem'],
  'Telangana': ['Hyderabad', 'Warangal', 'Nizamabad', 'Khammam'],
  'Uttar Pradesh': ['Lucknow', 'Noida', 'Ghaziabad', 'Kanpur', 'Varanasi', 'Agra'],
  'Uttarakhand': ['Dehradun', 'Haridwar', 'Rishikesh', 'Haldwani'],
  'West Bengal': ['Kolkata', 'Howrah', 'Siliguri', 'Durgapur', 'Asansol'],
};

const STATE_NAMES = Object.keys(INDIA_STATES_CITIES);

interface AddressFormProps {
  initial: Address;
  onSubmit: (address: Address) => void;
}

export function AddressForm({ initial, onSubmit }: AddressFormProps) {
  const { isAuthenticated } = useAuth();
  const [address, setAddress] = useState<Address>(() => ({
    ...initial,
    state: initial.state || 'Maharashtra',
    city: initial.city || 'Mumbai',
  }));
  const [error, setError] = useState<string | null>(null);

  const update = (field: keyof Address, value: string) => setAddress((prev) => ({ ...prev, [field]: value }));

  const cityOptions = INDIA_STATES_CITIES[address.state] || [];
  const isCustomCity = address.city !== '' && !cityOptions.includes(address.city);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if ([address.fullName, address.line1, address.city, address.state].some((v) => !v.trim())) {
          setError('Complete each required address field.');
          return;
        }
        const postalPattern = address.country === 'India' ? /^[1-9]\d{5}$/ : /^\d{5}(-\d{4})?$/;
        if (!postalPattern.test(address.postalCode.trim())) {
          setError('Enter a valid 6-digit Indian postal code (e.g. 400001).');
          return;
        }
        setError(null);
        onSubmit(address);
      }}
      className="space-y-5"
    >
      {!isAuthenticated && (
        <div className="flex items-start gap-2 rounded-xl border border-line bg-surface p-3.5 text-xs text-ink-500">
          <InfoIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Checking out as a guest.{' '}
          <Link to="/login" className="font-medium text-accent-600 hover:underline">
            Sign in
          </Link>{' '}
          for faster checkout next time — or continue below.
        </div>
      )}

      <h2 className="text-sm font-semibold text-ink">Shipping address</h2>
      <p className="text-xs text-ink-500">Use sample contact details. Test checkout does not charge or ship orders.</p>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          label="Email"
          type="email"
          placeholder="you@example.com"
          value={address.email ?? ''}
          onChange={(v) => update('email', v)}
          className="sm:col-span-2"
        />
        <Field
          label="Full name"
          placeholder="e.g. Aarav Patel"
          value={address.fullName}
          onChange={(v) => update('fullName', v)}
          className="sm:col-span-2"
        />
        <Field
          label="Address line 1"
          placeholder="House no., street name, locality"
          value={address.line1}
          onChange={(v) => update('line1', v)}
          className="sm:col-span-2"
        />
        <Field
          label="Address line 2 (optional)"
          placeholder="Apartment, floor, landmark (optional)"
          value={address.line2 ?? ''}
          onChange={(v) => update('line2', v)}
          required={false}
          className="sm:col-span-2"
        />

        <label className="block">
          <span className="text-xs font-medium text-ink-500">State <span className="text-error">*</span></span>
          <select
            value={address.state}
            required
            onChange={(e) => {
              const nextState = e.target.value;
              const firstCity = INDIA_STATES_CITIES[nextState]?.[0] || '';
              setAddress((prev) => ({ ...prev, state: nextState, city: firstCity }));
            }}
            className="mt-1.5 w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent-600/40"
          >
            {STATE_NAMES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-xs font-medium text-ink-500">City <span className="text-error">*</span></span>
          <select
            value={isCustomCity ? '__other__' : address.city}
            required
            onChange={(e) => {
              const val = e.target.value;
              update('city', val === '__other__' ? '' : val);
            }}
            className="mt-1.5 w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent-600/40"
          >
            {cityOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value="__other__">Other city…</option>
          </select>
        </label>

        {(isCustomCity || address.city === '') && (
          <Field
            label="Custom city"
            placeholder="Enter your city name"
            value={address.city}
            onChange={(v) => update('city', v)}
            className="sm:col-span-2"
          />
        )}

        <Field
          label="Postal code"
          placeholder="e.g. 400001"
          value={address.postalCode}
          onChange={(v) => update('postalCode', v)}
        />
        <label className="block">
          <span className="text-xs font-medium text-ink-500">Country <span className="text-error">*</span></span>
          <select
            value={address.country}
            onChange={(e) => update('country', e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-sm text-ink"
          >
            <option>India</option>
          </select>
        </label>
      </div>
      <button
        type="submit"
        className="inline-flex h-12 w-full items-center justify-center whitespace-nowrap rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors duration-150 hover:bg-ink-700"
      >
        Continue to payment
      </button>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder = '',
  required = true,
  className = '',
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
  type?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="text-xs font-medium text-ink-500">
        {label} {required && <span className="text-error">*</span>}
      </span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-sm text-ink placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-accent-600/40"
      />
    </label>
  );
}
