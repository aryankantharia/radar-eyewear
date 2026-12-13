import { useState } from 'react';
import { ShieldCheckIcon, CameraOffIcon, EyeOffIcon, TrashIcon } from 'lucide-react';

interface ScanConsentProps {
  onAgree: () => void;
  onSkipToManual: () => void;
}

const POINTS = [
{ icon: CameraOffIcon, text: 'Your camera feed never leaves your device — nothing is uploaded.' },
{ icon: EyeOffIcon, text: 'No photos or video are ever saved, only numeric measurements.' },
{ icon: TrashIcon, text: 'Delete your saved face profile at any time from the Privacy page, even as a guest.' }];


export function ScanConsent({ onAgree, onSkipToManual }: ScanConsentProps) {
  const [checked, setChecked] = useState(false);

  return (
    <div className="mx-auto max-w-lg">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-scan-100">
        <ShieldCheckIcon className="h-6 w-6 text-scan-700" />
      </div>
      <h1 className="mt-5 font-display text-3xl text-ink">Before we scan your face</h1>
      <p className="mt-2 text-sm text-ink-500">
        Radar's face scan runs entirely on-device to estimate your face shape, size and skin
        undertone. Here's exactly what that means for your privacy.
      </p>

      <ul className="mt-6 space-y-4">
        {POINTS.map(({ icon: Icon, text }) =>
        <li key={text} className="flex items-start gap-3">
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-scan-600" />
            <span className="text-sm text-ink-700">{text}</span>
          </li>
        )}
      </ul>

      <label className="mt-7 flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface p-4">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-line text-scan focus:ring-scan" />
        
        <span className="text-sm text-ink-700">
          I consent to a face scan on this device and sharing my estimated face shape, width, and undertone with Radar for recommendations. Camera images remain in my browser.
        </span>
      </label>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button
          onClick={onAgree}
          disabled={!checked}
          className="inline-flex h-12 flex-1 items-center justify-center whitespace-nowrap rounded-full bg-scan px-6 text-sm font-semibold text-white transition-colors duration-150 hover:bg-scan-700 disabled:cursor-not-allowed disabled:opacity-40">
          Continue to camera
        </button>
        <button
          onClick={onSkipToManual}
          className="inline-flex h-12 flex-1 items-center justify-center whitespace-nowrap rounded-full border border-line px-6 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-ink/5">
          Enter details manually
        </button>
      </div>
    </div>);

}
