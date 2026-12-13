import { Link } from '../../navigation';
import { ShieldCheckIcon } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          <div className="col-span-2 md:col-span-1">
            <div className="flex items-center">
              <img
                src="/radar-logo.png"
                alt="Radar"
                className="h-7 w-auto object-contain"
              />
            </div>
            <p className="mt-3 max-w-xs text-sm text-ink-500">
              Eyewear matched to your face, not just your feed.
            </p>
            <div className="mt-4 flex items-center gap-1.5 text-xs text-ink-500">
              <ShieldCheckIcon className="h-4 w-4 text-success" />
              Scans run on-device. Photos are never stored.
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-ink">Shop</h3>
            <ul className="mt-3 space-y-2 text-sm text-ink-500">
              <li><Link to="/shop" className="hover:text-ink">All frames</Link></li>
              <li><Link to="/try-on" className="hover:text-ink">3D Virtual Try-On</Link></li>
              <li><Link to="/shop?shape=round" className="hover:text-ink">Round</Link></li>
              <li><Link to="/shop?shape=cat-eye" className="hover:text-ink">Cat-eye</Link></li>
              <li><Link to="/scan" className="hover:text-ink">Find your fit</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-ink">Account</h3>
            <ul className="mt-3 space-y-2 text-sm text-ink-500">
              <li><Link to="/login" className="hover:text-ink">Sign in</Link></li>
              <li><Link to="/register" className="hover:text-ink">Create account</Link></li>
              <li><Link to="/account" className="hover:text-ink">Order history</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-ink">Company</h3>
            <ul className="mt-3 space-y-2 text-sm text-ink-500">
              <li><Link to="/privacy" className="hover:text-ink">Privacy and your data</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-line pt-6 text-xs text-ink-500">
          © {new Date().getFullYear()} Radar. Eyewear that fits you.
        </div>
      </div>
    </footer>);

}
