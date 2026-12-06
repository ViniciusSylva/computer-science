import type { Order } from '../types';

const LAST_ORDER_KEY_PREFIX = 'resto_last_order_table_';

function getStorageKey(tableNumber: number): string {
  return `${LAST_ORDER_KEY_PREFIX}${tableNumber}`;
}

/**
 * Recupera o ID da última comanda vinculada a uma mesa no armazenamento local.
 */
export function getLastOrderId(tableNumber?: number): number | null {
  if (tableNumber === undefined || typeof window === 'undefined') return null;

  try {
    const raw = window.localStorage.getItem(getStorageKey(tableNumber));
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Persiste o ID da última comanda criada para uma mesa.
 */
export function saveLastOrderId(tableNumber: number | undefined, orderId: number): void {
  if (tableNumber === undefined || !Number.isInteger(orderId) || orderId <= 0) return;
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(getStorageKey(tableNumber), String(orderId));
  } catch {
    // Ignora falhas de armazenamento em modo restrito
  }
}

/**
 * Remove o vínculo salvo da última comanda de uma mesa.
 */
export function clearLastOrderId(tableNumber?: number): void {
  if (tableNumber === undefined || typeof window === 'undefined') return;

  try {
    window.localStorage.removeItem(getStorageKey(tableNumber));
  } catch {
    // Ignora falhas de armazenamento em modo restrito
  }
}

/**
 * Insere ou atualiza um pedido na lista mantendo a ordem existente.
 */
export function upsertOrder(orders: Order[], incoming: Order): Order[] {
  const exists = orders.some((order) => order.id === incoming.id);
  if (exists) {
    return orders.map((order) => (order.id === incoming.id ? incoming : order));
  }
  return [incoming, ...orders];
}

/**
 * Posiciona o pedido destacado (última comanda) no topo da lista.
 */
export function prioritizeOrderById(
  orders: Order[],
  highlightedOrderId: number | null
): Order[] {
  if (highlightedOrderId === null) return orders;
  const target = orders.find((order) => order.id === highlightedOrderId);
  if (!target) return orders;
  return [target, ...orders.filter((order) => order.id !== highlightedOrderId)];
}

/**
 * Soma o valor total das comandas da mesa desconsiderando pedidos cancelados.
 */
export function calculateActiveTableTotal(orders: Order[]): number {
  return orders
    .filter((order) => order.status !== 'CANCELED')
    .reduce((sum, order) => sum + order.totalAmount, 0);
}
