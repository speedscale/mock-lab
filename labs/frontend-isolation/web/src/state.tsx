import { createContext, ReactNode, useContext, useEffect, useState } from 'react';

import { User } from './api';

export interface CartLine {
  productId: string;
  name: string;
  qty: number;
}

interface Store {
  user?: User;
  token?: string;
  signIn(token: string, user: User): void;
  signOut(): void;
  cart: CartLine[];
  addToCart(line: Omit<CartLine, 'qty'>): void;
  setQty(productId: string, qty: number): void;
  clearCart(): void;
}

const StoreContext = createContext<Store | null>(null);

const load = <T,>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '') as T;
  } catch {
    return fallback;
  }
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<{ token?: string; user?: User }>(() => load('session', {}));
  const [cart, setCart] = useState<CartLine[]>(() => load('cart', []));

  useEffect(() => localStorage.setItem('session', JSON.stringify(session)), [session]);
  useEffect(() => localStorage.setItem('cart', JSON.stringify(cart)), [cart]);

  const store: Store = {
    ...session,
    signIn: (token, user) => setSession({ token, user }),
    signOut: () => setSession({}),
    cart,
    addToCart: (line) =>
      setCart((c) =>
        c.some((l) => l.productId === line.productId)
          ? c.map((l) => (l.productId === line.productId ? { ...l, qty: l.qty + 1 } : l))
          : [...c, { ...line, qty: 1 }],
      ),
    setQty: (productId, qty) =>
      setCart((c) => (qty <= 0 ? c.filter((l) => l.productId !== productId) : c.map((l) => (l.productId === productId ? { ...l, qty } : l)))),
    clearCart: () => setCart([]),
  };
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore outside StoreProvider');
  return store;
}
