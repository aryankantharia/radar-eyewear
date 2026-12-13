import { Link } from '../navigation';
export function NotFound() {
  return <section className="mx-auto max-w-lg px-4 py-24 text-center">
    <p className="text-sm text-accent-600">404</p>
    <h1 className="mt-3 font-display text-4xl">This page is out of sight.</h1>
    <p className="mt-3 text-ink-500">The link may be incorrect or the page may have moved.</p>
    <Link to="/shop" className="mt-7 inline-block rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white">Browse frames</Link>
  </section>;
}
