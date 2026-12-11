import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../services/api';
import type { CartLine, MenuItem, OptionItem, Order } from '../types';
import {
  buildCreateOrderPayload,
  calculateCartItemCount,
  calculateCartTotal,
  mergeCartItem,
  updateCartLineQuantity,
} from '../utils/cart';

interface CartContextValue {
  items: CartLine[];
  totalItemsCount: number;
  totalAmount: number;
  isCartOpen: boolean;
  isSubmitting: boolean;
  cartError: string;
  lastAddedMessage: string | null;
  openCart: () => void;
  closeCart: () => void;
  clearCartError: () => void;
  addItem: (item: MenuItem, selectedOptions: OptionItem[], notes: string, quantity?: number) => void;
  updateQuantity: (lineId: string, quantity: number) => void;
  removeItem: (lineId: string) => void;
  clearCart: () => void;
  checkoutOrder: (tableNumber?: number) => Promise<Order | null>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

const STORAGE_PREFIX = 'resto_cart_table_';

function loadStoredCart(tableNumber?: number): CartLine[] {
  if (tableNumber === undefined || typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(`${STORAGE_PREFIX}${tableNumber}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CartLine[]) : [];
  } catch {
    return [];
  }
}

function saveStoredCart(tableNumber: number | undefined, items: CartLine[]): void {
  if (tableNumber === undefined || typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(`${STORAGE_PREFIX}${tableNumber}`, JSON.stringify(items));
  } catch {
    // Ignora falhas de armazenamento (ex: modo privado restrito)
  }
}

interface CartProviderProps {
  tableNumber?: number;
  children: React.ReactNode;
}

/**
 * Provedor global de estado do carrinho por mesa, conectado ao checkout da API.
 */
export const CartProvider: React.FC<CartProviderProps> = ({ tableNumber, children }) => {
  const [items, setItems] = useState<CartLine[]>(() => loadStoredCart(tableNumber));
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cartError, setCartError] = useState('');
  const [lastAddedMessage, setLastAddedMessage] = useState<string | null>(null);

  const feedbackTimerRef = useRef<number | null>(null);
  const prevTableRef = useRef<number | undefined>(tableNumber);

  useEffect(() => {
    if (prevTableRef.current !== tableNumber) {
      prevTableRef.current = tableNumber;
      setItems(loadStoredCart(tableNumber));
      setIsCartOpen(false);
      setCartError('');
      setLastAddedMessage(null);
    }
  }, [tableNumber]);

  useEffect(() => {
    saveStoredCart(tableNumber, items);
  }, [tableNumber, items]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const openCart = useCallback(() => {
    setCartError('');
    setIsCartOpen(true);
  }, []);

  const closeCart = useCallback(() => {
    setIsCartOpen(false);
  }, []);

  const clearCartError = useCallback(() => {
    setCartError('');
  }, []);

  const addItem = useCallback(
    (item: MenuItem, selectedOptions: OptionItem[], notes: string, quantity = 1) => {
      setItems((current) => mergeCartItem(current, item, selectedOptions, notes, quantity));
      setCartError('');
      setLastAddedMessage(`${quantity > 1 ? `${quantity}x ` : ''}${item.name} adicionado ao carrinho`);

      if (feedbackTimerRef.current) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      feedbackTimerRef.current = window.setTimeout(() => {
        setLastAddedMessage(null);
      }, 3500);
    },
    []
  );

  const updateQuantity = useCallback((lineId: string, quantity: number) => {
    setItems((current) => updateCartLineQuantity(current, lineId, quantity));
  }, []);

  const removeItem = useCallback((lineId: string) => {
    setItems((current) => current.filter((line) => line.id !== lineId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setCartError('');
  }, []);

  const checkoutOrder = useCallback(
    async (overrideTableNumber?: number): Promise<Order | null> => {
      const targetTableNumber = overrideTableNumber ?? tableNumber;
      if (targetTableNumber === undefined) {
        setCartError('Não foi possível identificar a mesa deste pedido.');
        return null;
      }

      if (items.length === 0) {
        setCartError('Adicione ao menos um item ao carrinho antes de enviar.');
        return null;
      }

      setIsSubmitting(true);
      setCartError('');
      try {
        const tables = await api.getTables();
        const table = tables.find((candidate) => candidate.number === targetTableNumber);
        if (!table) {
          throw new Error(`A Mesa ${targetTableNumber} não está cadastrada neste restaurante.`);
        }

        const payload = buildCreateOrderPayload(table.id, items);
        const order = await api.createOrder(payload);

        setItems([]);
        setIsCartOpen(false);
        setLastAddedMessage(null);
        return order;
      } catch (error) {
        setCartError(error instanceof Error ? error.message : 'Não foi possível enviar o pedido.');
        return null;
      } finally {
        setIsSubmitting(false);
      }
    },
    [items, tableNumber]
  );

  const totalItemsCount = useMemo(() => calculateCartItemCount(items), [items]);
  const totalAmount = useMemo(() => calculateCartTotal(items), [items]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totalItemsCount,
      totalAmount,
      isCartOpen,
      isSubmitting,
      cartError,
      lastAddedMessage,
      openCart,
      closeCart,
      clearCartError,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      checkoutOrder,
    }),
    [
      items,
      totalItemsCount,
      totalAmount,
      isCartOpen,
      isSubmitting,
      cartError,
      lastAddedMessage,
      openCart,
      closeCart,
      clearCartError,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      checkoutOrder,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

/**
 * Hook para acessar o estado global do carrinho.
 */
export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart deve ser usado dentro de um CartProvider.');
  }
  return context;
}
