import { CheckIcon } from 'lucide-react';

const STEPS = ['Consent', 'Guidance', 'Scan', 'Your profile'];

export function ScanStepper({ currentIndex }: { currentIndex: number }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Scan progress">
      {STEPS.map((label, i) => (
        <li key={label} className="flex items-center gap-2">
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold transition-colors duration-200 ${
              i < currentIndex
                ? 'bg-scan text-white shadow-2xs'
                : i === currentIndex
                ? 'bg-scan-100 text-scan-700 ring-2 ring-scan font-bold'
                : 'bg-ink/5 text-ink-300'
            }`}
            aria-current={i === currentIndex ? 'step' : undefined}
          >
            {i < currentIndex ? <CheckIcon className="h-3 w-3 stroke-[2.5]" /> : i + 1}
          </span>
          <span
            className={`hidden text-xs font-medium sm:inline ${
              i <= currentIndex ? 'text-ink font-semibold' : 'text-ink-400'
            }`}
          >
            {label}
          </span>
          {i < STEPS.length - 1 && (
            <span
              className={`mx-1 h-px w-6 transition-colors ${
                i < currentIndex ? 'bg-scan/60' : 'bg-line'
              }`}
            />
          )}
        </li>
      ))}
    </ol>
  );
}
