import { useCallback, useMemo, type AnchorHTMLAttributes } from 'react';
import { useLocation, useRouter, useParams as useRouteParams } from '@tanstack/react-router';
export { Outlet } from '@tanstack/react-router';

// TanStack owns route matching, history, and scroll restoration.
export function useNavigate() {
  const router = useRouter();
  return useCallback((href: string, options?: {replace?: boolean}) => {
    void router.navigate({href, replace: options?.replace});
  }, [router]);
}
export function useParams<T>() { return useRouteParams({strict: false}) as T; }
export function useSearchParams() {
  const location = useLocation();
  const navigate = useNavigate();
  const params = useMemo(() => new URLSearchParams(location.searchStr), [location.searchStr]);
  const setParams = useCallback((value: URLSearchParams | ((prev: URLSearchParams) => URLSearchParams), options?: {replace?: boolean}) => {
    const next = typeof value === 'function' ? value(new URLSearchParams(params)) : value;
    navigate(`${location.pathname}${next.size ? `?${next}` : ''}`, options);
  }, [navigate, location.pathname, params]);
  return [params, setParams] as const;
}
export function Link({to, onClick, children, ...props}: AnchorHTMLAttributes<HTMLAnchorElement> & {to: string}) {
  const navigate = useNavigate();
  return <a {...props} href={to} onClick={event => {
    onClick?.(event);
    if(event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || props.target === '_blank' || props.download) return;
    event.preventDefault(); navigate(to);
  }}>{children}</a>;
}
export function NavLink({className, to, ...props}: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'className'> & {to: string; className?: string | ((state:{isActive:boolean}) => string)}) {
  const location = useLocation();
  const [pathname, query = ''] = to.split('?');
  const expected = new URLSearchParams(query), actual = new URLSearchParams(location.searchStr);
  const isActive = location.pathname === pathname && (expected.size ? [...expected].every(([key,value]) => actual.getAll(key).includes(value)) : !actual.has('shape'));
  return <Link {...props} to={to} aria-current={isActive ? 'page' : undefined} className={typeof className === 'function' ? className({isActive}) : className} />;
}
