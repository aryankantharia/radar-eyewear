import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { CartLine } from '../types/cart';
import { readStored, writeStored, clampQuantity } from '../utils/storage';

interface CartContextValue {
  lines: CartLine[];
  addLine: (line: Omit<CartLine, 'id'>) => void;
  removeLine: (lineId: string) => void;
  updateQuantity: (lineId: string, quantity: number) => void;
  clearCart: () => void;
  itemCount: number;
  subtotal: number;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);
// v2 prevents an older USD cart from being mixed with INR catalogue prices.
const STORAGE_KEY = 'radar.cart.v2.inr';

export function CartProvider({ children }: {children: React.ReactNode;}) {
  const [lines, setLines] = useState<CartLine[]>(() => {
    try {
      return readStored<CartLine[]>(STORAGE_KEY, [], value => Array.isArray(value) && value.every(l => l && typeof l.id === 'string' && typeof l.productId === 'string' && Number.isFinite(l.price) && Number.isFinite(l.lensPriceModifier) && Number.isInteger(l.quantity) && l.quantity >= 1 && l.quantity <= 5));
    } catch {
      return [];
    }
  });

  useEffect(() => {
    writeStored(STORAGE_KEY, lines);
  }, [lines]);

  const addLine: CartContextValue['addLine'] = (line) => {
    setLines((prev) => {
      const existing = prev.find(
        (l) => l.productId === line.productId && l.variantId === line.variantId && l.lensOptionId === line.lensOptionId
      );
      if (existing) {
        return prev.map((l) =>
        l.id === existing.id ? { ...l, quantity: clampQuantity(l.quantity + line.quantity) } : l
        );
      }
      const id = `${line.productId}-${line.variantId}-${line.lensOptionId}-${Date.now()}`;
      return [...prev, { ...line, id, quantity: clampQuantity(line.quantity) }];
    });
  };

  const removeLine = (lineId: string) => setLines((prev) => prev.filter((l) => l.id !== lineId));

  const updateQuantity = (lineId: string, quantity: number) => {
    if (quantity <= 0) {
      removeLine(lineId);
      return;
    }
    setLines((prev) => prev.map((l) => l.id === lineId ? { ...l, quantity: clampQuantity(quantity) } : l));
  };

  const clearCart = () => setLines([]);

  const itemCount = useMemo(() => lines.reduce((sum, l) => sum + l.quantity, 0), [lines]);
  const subtotal = useMemo(
    () => lines.reduce((sum, l) => sum + (l.price + l.lensPriceModifier) * l.quantity, 0),
    [lines]
  );

  return (
    <CartContext.Provider value={{ lines, addLine, removeLine, updateQuantity, clearCart, itemCount, subtotal }}>
      {children}
    </CartContext.Provider>);

}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
