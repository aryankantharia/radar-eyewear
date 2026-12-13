import { createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { Toaster } from 'sonner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CartProvider } from './contexts/CartContext';
import { AuthProvider } from './contexts/AuthContext';
import { FaceProfileProvider } from './contexts/FaceProfileContext';
import { Layout } from './components/layout/Layout';
import { Home } from './pages/Home';
import { Shop } from './pages/Shop';
import { ProductDetail } from './pages/ProductDetail';
import { Scan } from './pages/Scan';
import { Recommendations } from './pages/Recommendations';
import { Cart } from './pages/Cart';
import { Checkout } from './pages/Checkout';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Account } from './pages/Account';
import { Privacy } from './pages/Privacy';
import { VirtualTryOn } from './pages/VirtualTryOn';
import { Admin } from './pages/Admin';
import { DbViewer } from './pages/DbViewer';
import { NotFound } from './pages/NotFound';
import { parseSearch, stringifySearch } from './utils/searchParams';

const root = createRootRoute({ component: Layout, notFoundComponent: NotFound });
const routes = [
  ['/', Home], ['/shop', Shop], ['/product/$id', ProductDetail], ['/scan', Scan],
  ['/try-on', VirtualTryOn],
  ['/recommendations', Recommendations], ['/cart', Cart], ['/checkout', Checkout],
  ['/login', Login], ['/register', Register], ['/account', Account], ['/privacy', Privacy],
  ['/admin', Admin], ['/db', DbViewer],
] as const;
const router = createRouter({
  routeTree: root.addChildren(routes.map(([path, component]) => createRoute({getParentRoute: () => root, path, component}))),
  scrollRestoration: true,
  defaultPreload: false,
  parseSearch, stringifySearch,
});

export function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CartProvider>
          <FaceProfileProvider>
            <>
              <Toaster position="bottom-right" richColors closeButton />
              <RouterProvider router={router} />
            </>
          </FaceProfileProvider>
        </CartProvider>
      </AuthProvider>
    </ErrorBoundary>);

}
