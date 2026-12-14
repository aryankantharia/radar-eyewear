import { useState } from 'react';
import { Link, NavLink, useNavigate } from '../../navigation';
import { ShoppingBagIcon, UserIcon, MenuIcon, XIcon, ScanFaceIcon } from 'lucide-react';
import { useCart } from '../../contexts/CartContext';
import { useAuth } from '../../contexts/AuthContext';

const NAV_LINKS = [
  { to: '/shop', label: 'Shop all' },
  { to: '/try-on', label: '3D Try-On' },
  { to: '/shop?shape=round', label: 'Round' },
  { to: '/shop?shape=square', label: 'Square' },
  { to: '/shop?shape=aviator', label: 'Aviator' }
];


export function Header() {
  const { itemCount } = useCart();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-line bg-paper/95 backdrop-blur">
      <div className="bg-ink px-4 py-1.5 text-center text-[11px] font-medium tracking-wide text-paper/90">
        <span>Complimentary shipping over ₹14,400</span>
        <span className="mx-2 text-paper/40">•</span>
        <Link to="/try-on" className="underline decoration-primary-400 underline-offset-2 hover:text-white">
          Try frames live in 3D
        </Link>
      </div>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center" aria-label="Radar home">
          <img
            src="/radar-logo.png"
            alt="Radar"
            className="h-8 w-auto object-contain"
          />
        </Link>

        <nav className="hidden items-center gap-7 lg:flex" aria-label="Primary">
          {NAV_LINKS.map((link) =>
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) =>
              `text-sm font-medium transition-colors hover:text-ink ${isActive ? 'text-ink' : 'text-ink-700'}`
            }>
            
              {link.label}
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/scan')}
            className="hidden items-center gap-1.5 rounded-full bg-scan px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-scan-700 sm:flex">
            
            <ScanFaceIcon className="h-4 w-4" />
            Scan my face
          </button>
          {isAuthenticated ? (
            <Link
              to="/account"
              className="rounded-full p-2 text-ink-700 transition-colors duration-150 hover:bg-ink/5 hover:text-ink"
              aria-label="Account">
              <UserIcon className="h-5 w-5" />
            </Link>
          ) : (
            <Link
              to="/login"
              className="hidden sm:inline-flex !min-h-0 h-9 items-center justify-center whitespace-nowrap rounded-full border border-line bg-surface px-4 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-ink/5"
            >
              Log in
            </Link>
          )}
          <Link
            to="/cart"
            className="relative rounded-full p-2 text-ink-700 transition-colors duration-150 hover:bg-ink/5 hover:text-ink"
            aria-label={`Cart, ${itemCount} items`}>
            
            <ShoppingBagIcon className="h-5 w-5" />
            {itemCount > 0 &&
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-600 px-1 text-[10px] font-bold text-white">
                {itemCount}
              </span>
            }
          </Link>
          <button
            className="rounded-full p-2 text-ink-700 hover:bg-ink/5 lg:hidden"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}>
            
            {menuOpen ? <XIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {menuOpen &&
      <div className="border-t border-line bg-paper px-4 py-4 lg:hidden">
          <nav className="flex flex-col gap-3" aria-label="Mobile">
          {NAV_LINKS.map((link) =>
          <NavLink
            key={link.to}
            to={link.to}
            onClick={() => setMenuOpen(false)}
            className={({ isActive }) =>
              `text-base font-medium ${isActive ? 'text-ink' : 'text-ink-700'}`
            }>
            
                {link.label}
              </NavLink>
          )}
            <button
              onClick={() => {
                setMenuOpen(false);
                navigate('/scan');
              }}
              className="mt-2 flex items-center justify-center gap-1.5 rounded-full bg-scan px-4 py-2.5 text-sm font-semibold text-white">
              <ScanFaceIcon className="h-4 w-4" />
              Scan my face
            </button>
            {!isAuthenticated && (
              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink"
              >
                Log in
              </Link>
            )}
          </nav>
        </div>
      }
    </header>);

}
