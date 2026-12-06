import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import type { Category, MenuItem, Order, OrderStatus } from '../types';
import {
  calculateTableOrdersTotal,
  formatCurrencyBRL,
  getNextStatusesToDeliver,
  isActiveOrderStatus,
  ORDER_STATUS_LABELS,
  TableWithOrders,
} from '../utils/tableOrders';

interface TableTabModalProps {
  table: TableWithOrders;
  initialTab: 'tab' | 'new-order';
  onClose: () => void;
  onUpdated: () => Promise<void> | void;
}

const ORDER_STATUS_BADGES: Record<OrderStatus, string> = {
  RECEIVED: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  PREPARING: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
  READY: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  DELIVERED: 'bg-slate-700/60 text-slate-300 border-slate-600',
  CANCELED: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
};

/**
 * Modal de gestão direta da comanda de uma mesa (abrir pedido / fechar comanda).
 */
export const TableTabModal: React.FC<TableTabModalProps> = ({
  table,
  initialTab,
  onClose,
  onUpdated,
}) => {
  const [activeSection, setActiveSection] = useState<'tab' | 'new-order'>(initialTab);
  const [orders, setOrders] = useState<Order[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [draftQuantities, setDraftQuantities] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loadTabData = useCallback(async () => {
    setError('');
    try {
      const [tableOrders, menuCategories] = await Promise.all([
        api.getOrders({ tableId: table.id }),
        api.getCategories(),
      ]);
      setOrders(tableOrders);
      setCategories(menuCategories);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar dados da comanda.');
    } finally {
      setLoading(false);
    }
  }, [table.id]);

  useEffect(() => {
    void loadTabData();
  }, [loadTabData]);

  const allMenuItems = useMemo(() => {
    const items: MenuItem[] = [];
    for (const category of categories) {
      for (const item of category.items ?? []) {
        if (item.isAvailable) items.push(item);
      }
    }
    return items;
  }, [categories]);

  const draftEntries = useMemo(
    () =>
      allMenuItems
        .map((item) => ({ item, quantity: draftQuantities[item.id] ?? 0 }))
        .filter((entry) => entry.quantity > 0),
    [allMenuItems, draftQuantities]
  );

  const draftTotal = useMemo(
    () => draftEntries.reduce((sum, entry) => sum + entry.item.price * entry.quantity, 0),
    [draftEntries]
  );

  const activeOrders = useMemo(
    () => orders.filter((order) => isActiveOrderStatus(order.status)),
    [orders]
  );

  const tableTotal = useMemo(() => calculateTableOrdersTotal(orders), [orders]);

  const handleOccupyOnly = async () => {
    setIsProcessing(true);
    setError('');
    setSuccessMessage('');
    try {
      await api.updateTable(table.id, { status: 'OCCUPIED' });
      await onUpdated();
      setSuccessMessage(`Comanda aberta: Mesa ${table.number} marcada como ocupada.`);
      setActiveSection('tab');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível abrir a comanda da mesa.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCreateOrderForTable = async () => {
    if (draftEntries.length === 0) {
      setError('Selecione ao menos um item do cardápio para abrir o pedido.');
      return;
    }

    setIsProcessing(true);
    setError('');
    setSuccessMessage('');
    try {
      const created = await api.createOrder({
        type: 'DINE_IN',
        tableId: table.id,
        items: draftEntries.map((entry) => ({
          menuItemId: entry.item.id,
          quantity: entry.quantity,
          selectedOptionIds: [],
        })),
      });
      setDraftQuantities({});
      await Promise.all([loadTabData(), Promise.resolve(onUpdated())]);
      setSuccessMessage(`Pedido ${created.code} aberto na Mesa ${table.number}.`);
      setActiveSection('tab');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível lançar o pedido na mesa.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAdvanceOrder = async (orderId: number) => {
    setIsProcessing(true);
    setError('');
    try {
      await api.advanceOrderStatus(orderId);
      await Promise.all([loadTabData(), Promise.resolve(onUpdated())]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao avançar pedido.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCancelOrder = async (orderId: number) => {
    setIsProcessing(true);
    setError('');
    try {
      await api.updateOrderStatus(orderId, 'CANCELED');
      await Promise.all([loadTabData(), Promise.resolve(onUpdated())]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao cancelar pedido.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCloseTableTab = async () => {
    setIsProcessing(true);
    setError('');
    setSuccessMessage('');
    try {
      for (const order of activeOrders) {
        const steps = getNextStatusesToDeliver(order.status);
        for (const nextStatus of steps) {
          await api.updateOrderStatus(order.id, nextStatus);
        }
      }
      await api.updateTable(table.id, { status: 'AVAILABLE' });
      await Promise.all([loadTabData(), Promise.resolve(onUpdated())]);
      setSuccessMessage(
        `Comanda da Mesa ${table.number} fechada (${formatCurrencyBRL(tableTotal)}). Mesa liberada!`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível fechar a comanda.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="table-tab-title"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="flex items-start justify-between border-b border-slate-800 p-5">
          <div>
            <h2 id="table-tab-title" className="text-lg font-bold text-slate-100">
              Comanda — Mesa {table.number}
            </h2>
            <p className="text-xs text-slate-400">
              {table.capacity} lugares • Total acumulado:{' '}
              <span className="font-mono font-bold text-emerald-400">
                {formatCurrencyBRL(tableTotal)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal da comanda"
            className="text-lg font-bold text-slate-400 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Abas internas */}
        <div className="flex gap-2 border-b border-slate-800 px-5 pt-3">
          <button
            type="button"
            onClick={() => setActiveSection('tab')}
            className={`border-b-2 px-3 pb-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeSection === 'tab'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            📋 Comanda e Fechamento ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('new-order')}
            className={`border-b-2 px-3 pb-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeSection === 'new-order'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            ➕ Abrir Pedido na Mesa
          </button>
        </div>

        {/* Corpo */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {error && (
            <p role="alert" className="rounded-lg border border-rose-800 bg-rose-950/60 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}
          {successMessage && (
            <p role="status" className="rounded-lg border border-emerald-700 bg-emerald-950/60 px-3 py-2 text-xs text-emerald-300">
              ✅ {successMessage}
            </p>
          )}

          {loading ? (
            <p className="py-8 text-center text-sm text-slate-400">Carregando comanda...</p>
          ) : activeSection === 'tab' ? (
            orders.length === 0 ? (
              <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/50 p-6 text-center">
                <p className="text-sm text-slate-400">
                  Nenhum pedido registrado nesta mesa até o momento.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => setActiveSection('new-order')}
                    className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                  >
                    + Lançar primeiro pedido
                  </button>
                  {table.status !== 'OCCUPIED' && (
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => void handleOccupyOnly()}
                      className="rounded-lg border border-amber-600/60 bg-amber-950/50 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-900/60 cursor-pointer"
                    >
                      Apenas ocupar mesa
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((order) => (
                  <article
                    key={order.id}
                    className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-blue-400">
                          {order.code}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                            ORDER_STATUS_BADGES[order.status]
                          }`}
                        >
                          {ORDER_STATUS_LABELS[order.status]}
                        </span>
                      </div>
                      <span className="font-mono text-sm font-bold text-emerald-400">
                        {formatCurrencyBRL(order.totalAmount)}
                      </span>
                    </div>

                    <ul className="space-y-1 text-xs text-slate-300">
                      {order.items?.map((item) => (
                        <li key={item.id} className="flex justify-between gap-2">
                          <span>
                            <strong>{item.quantity}x</strong> {item.menuItem?.name || `Item #${item.menuItemId}`}
                          </span>
                          <span className="font-mono text-slate-400">
                            {formatCurrencyBRL(item.subtotal)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {isActiveOrderStatus(order.status) && (
                      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-800/80 pt-2">
                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => void handleCancelOrder(order.id)}
                          className="rounded-lg border border-rose-800/70 bg-rose-950/40 px-2.5 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-900/60 disabled:opacity-50 cursor-pointer"
                        >
                          Cancelar item
                        </button>
                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => void handleAdvanceOrder(order.id)}
                          className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
                        >
                          Avançar etapa &rarr;
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )
          ) : (
            <div className="space-y-3">
              {table.status !== 'OCCUPIED' && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-600/40 bg-amber-950/30 p-3 text-xs text-amber-200">
                  <span>Deseja apenas marcar a mesa como ocupada agora?</span>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => void handleOccupyOnly()}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    Abrir comanda vazia
                  </button>
                </div>
              )}

              <div className="space-y-2">
                {allMenuItems.map((item) => {
                  const qty = draftQuantities[item.id] ?? 0;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-100">{item.name}</p>
                        <p className="font-mono text-xs text-emerald-400">
                          {formatCurrencyBRL(item.price)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={`Diminuir ${item.name}`}
                          onClick={() =>
                            setDraftQuantities((prev) => ({
                              ...prev,
                              [item.id]: Math.max(0, (prev[item.id] ?? 0) - 1),
                            }))
                          }
                          className="h-7 w-7 rounded border border-slate-700 text-slate-200 hover:bg-slate-800 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="min-w-5 text-center text-sm font-bold text-slate-100">
                          {qty}
                        </span>
                        <button
                          type="button"
                          aria-label={`Aumentar ${item.name}`}
                          onClick={() =>
                            setDraftQuantities((prev) => ({
                              ...prev,
                              [item.id]: (prev[item.id] ?? 0) + 1,
                            }))
                          }
                          className="h-7 w-7 rounded border border-slate-700 text-slate-200 hover:bg-slate-800 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Rodapé com ação principal */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 p-5">
          {activeSection === 'tab' ? (
            <>
              <div className="text-xs text-slate-400">
                {activeOrders.length > 0
                  ? `${activeOrders.length} pedido(s) em aberto serão finalizados ao fechar.`
                  : 'Nenhum pedido pendente na cozinha.'}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  Fechar janela
                </button>
                {(table.status !== 'AVAILABLE' || activeOrders.length > 0) && (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => void handleCloseTableTab()}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
                  >
                    {isProcessing
                      ? 'Fechando...'
                      : `Fechar comanda (${formatCurrencyBRL(tableTotal)})`}
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="text-sm font-bold text-slate-200">
                Total do novo pedido:{' '}
                <span className="font-mono text-emerald-400">
                  {formatCurrencyBRL(draftTotal)}
                </span>
              </div>
              <button
                type="button"
                disabled={isProcessing || draftEntries.length === 0}
                onClick={() => void handleCreateOrderForTable()}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
              >
                {isProcessing ? 'Enviando...' : 'Abrir comanda e enviar pedido'}
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
};
