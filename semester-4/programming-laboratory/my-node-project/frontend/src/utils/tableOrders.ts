import type { Order, OrderStatus, Table } from '../types';

export interface TableOrderSummary {
  id: number;
  code: string;
  status: OrderStatus;
  totalAmount: number;
  createdAt: string;
}

export interface TableWithOrders extends Table {
  orders?: TableOrderSummary[];
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  RECEIVED: 'Recebido',
  PREPARING: 'Em Preparo',
  READY: 'Pronto',
  DELIVERED: 'Entregue',
  CANCELED: 'Cancelado',
};

/**
 * Indica se o pedido ainda está em andamento na esteira da cozinha.
 */
export function isActiveOrderStatus(status: OrderStatus): boolean {
  return status === 'RECEIVED' || status === 'PREPARING' || status === 'READY';
}

/**
 * Retorna os passos válidos da máquina de estados para concluir um pedido até DELIVERED.
 */
export function getNextStatusesToDeliver(status: OrderStatus): OrderStatus[] {
  switch (status) {
    case 'RECEIVED':
      return ['PREPARING', 'READY', 'DELIVERED'];
    case 'PREPARING':
      return ['READY', 'DELIVERED'];
    case 'READY':
      return ['DELIVERED'];
    default:
      return [];
  }
}

/**
 * Calcula o total da comanda da mesa desconsiderando pedidos cancelados.
 */
export function calculateTableOrdersTotal(
  orders: Pick<Order, 'status' | 'totalAmount'>[]
): number {
  return orders
    .filter((order) => order.status !== 'CANCELED')
    .reduce((sum, order) => sum + order.totalAmount, 0);
}

/**
 * Formata um valor numérico como moeda brasileira (R$ 0,00).
 */
export function formatCurrencyBRL(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
}
