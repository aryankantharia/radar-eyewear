import { useLocation } from '@tanstack/react-router';
import { Outlet } from '../../navigation';
import { Header } from './Header';
import { Footer } from './Footer';

export function Layout() {
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith('/admin');

  return (
    <div className="flex min-h-screen w-full flex-col bg-paper">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-white focus:p-3">Skip to content</a>
      {!isAdminRoute && <Header />}
      <main id="main-content" tabIndex={-1} className="min-w-0 flex-1">
        <Outlet />
      </main>
      {!isAdminRoute && <Footer />}
    </div>);

}
