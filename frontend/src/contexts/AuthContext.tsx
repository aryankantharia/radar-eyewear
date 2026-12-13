import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Order, User } from '../types/user';
import { api, currentSession, refresh, subscribeSession, type User as ServerUser } from '../utils/transport';
import { fetchOrderHistory } from '../utils/api';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  ordersLoading: boolean;
  orderError: string | null;
  register: (name: string, email: string, password: string) => Promise<{ok: boolean;error?: string;}>;
  login: (email: string, password: string) => Promise<{ok: boolean;error?: string;}>;
  logout: () => Promise<void>;
  addOrder: (order: Order) => void;
  refreshOrders: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const message = (error: unknown) => error instanceof Error ? error.message : 'The request could not be completed.';

export function AuthProvider({ children }: {children: React.ReactNode;}) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const mounted = useRef(false);
  const historyFlight = useRef<{userId: string;promise: Promise<void>} | null>(null);

  const loadOrders = useCallback((userId: string): Promise<void> => {
    if (historyFlight.current?.userId === userId) return historyFlight.current.promise;
    setOrdersLoading(true);
    setOrderError(null);
    const promise: Promise<void> = (async () => {
      const orders: Order[] = [];
      let page = 1;
      let totalPages = 1;
      do {
        const result = await fetchOrderHistory(page, 100);
        if (currentSession()?.id !== userId) return;
        orders.push(...result.orders);
        totalPages = result.totalPages;
        page++;
      } while (page <= totalPages);
      if (mounted.current && currentSession()?.id === userId) {
        setUser(previous => previous && previous.id === userId ? {...previous, orders} : previous);
      }
    })().catch((error: unknown) => {
      if (mounted.current && currentSession()?.id === userId) setOrderError(message(error));
      throw error;
    }).finally(() => {
      if (historyFlight.current?.promise === promise) historyFlight.current = null;
      if (mounted.current && currentSession()?.id === userId) setOrdersLoading(false);
    });
    historyFlight.current = {userId, promise};
    return promise;
  }, []);

  useEffect(() => {
    mounted.current = true;
    let active = true;
    // Remove obsolete demo credentials. Real accounts/tokens are never stored here.
    try {
      localStorage.removeItem('radar.users.v3.inr');
      localStorage.removeItem('radar.session.v3.inr');
    } catch { /* Browser storage is not required for server authentication. */ }
    const updateSession = (session: ServerUser | null) => {
      if (!active) return;
      setUser(previous => session ? {...session, orders: previous?.id === session.id ? previous.orders : []} : null);
      setIsLoading(false);
      if (session) void loadOrders(session.id).catch(() => {});
      else {
        setOrdersLoading(false);
        setOrderError(null);
      }
    };
    const unsubscribe = subscribeSession(updateSession);
    const existing = currentSession();
    if (existing) updateSession(existing);
    else void refresh().catch(() => {}).finally(() => {if (active) setIsLoading(false);});
    return () => {active = false; mounted.current = false; unsubscribe();};
  }, [loadOrders]);

  const register: AuthContextValue['register'] = async (name, email, password) => {
    try {
      await api.register(name.trim(), email.trim().toLowerCase(), password);
      return {ok: true};
    } catch (error) { return {ok: false, error: message(error)}; }
  };

  const login: AuthContextValue['login'] = async (email, password) => {
    try {
      await api.login(email.trim().toLowerCase(), password);
      return {ok: true};
    } catch (error) { return {ok: false, error: message(error)}; }
  };

  const refreshOrders = useCallback(async () => {
    const session = currentSession();
    if (session) await loadOrders(session.id);
  }, [loadOrders]);

  const addOrder = (order: Order) => {
    const userId = currentSession()?.id;
    if (!userId) return;
    // Only a server-confirmed order enters the in-memory account view.
    setUser(previous => previous && previous.id === userId ? {
      ...previous, orders: [order, ...previous.orders.filter(existing => existing.id !== order.id)],
    } : previous);
    void refreshOrders().catch(() => {});
  };

  const logout = async () => {await api.logout();};
  const deleteAccount = async () => {await api.deleteAccount();};

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, isLoading, ordersLoading, orderError, register, login, logout, addOrder, refreshOrders, deleteAccount }}>
      {children}
    </AuthContext.Provider>);
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
