import { SunIcon, GlassesIcon, ScanFaceIcon, TimerIcon } from 'lucide-react';

const TIPS = [
{ icon: SunIcon, title: 'Find good light', text: 'Face a window or lamp — avoid strong backlight.' },
{ icon: GlassesIcon, title: 'Remove your glasses', text: 'Lenses and heavy frames can throw off measurements.' },
{ icon: ScanFaceIcon, title: 'Center your face', text: 'Look straight at the camera, about arm\u2019s length away.' },
{ icon: TimerIcon, title: 'Hold still briefly', text: 'The scan takes about a second once your face is detected.' }];


export function ScanGuidance({ onContinue }: {onContinue: () => void;}) {
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="font-display text-3xl text-ink">Get ready for your scan</h1>
      <p className="mt-2 text-sm text-ink-500">A few quick tips for the most accurate results.</p>

      <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {TIPS.map(({ icon: Icon, title, text }) =>
        <div key={title} className="rounded-2xl border border-line bg-surface p-4">
            <Icon className="h-5 w-5 text-scan-600" />
            <h3 className="mt-3 text-sm font-semibold text-ink">{title}</h3>
            <p className="mt-1 text-xs text-ink-500">{text}</p>
          </div>
        )}
      </div>

      <button
        onClick={onContinue}
        className="mt-8 inline-flex h-12 w-full items-center justify-center whitespace-nowrap rounded-full bg-scan px-6 text-sm font-semibold text-white transition-colors duration-150 hover:bg-scan-700">
        
        I'm ready — turn on camera
      </button>
    </div>);

}