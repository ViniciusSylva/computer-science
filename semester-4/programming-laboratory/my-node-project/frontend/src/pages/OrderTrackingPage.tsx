import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { KitchenChatWidget } from '../components/KitchenChatWidget';
import type { Order, OrderStatus, Table } from '../types';
import {
  calculateActiveTableTotal,
  clearLastOrderId,
  getLastOrderId,
  prioritizeOrderById,
  saveLastOrderId,
  upsertOrder,
} from '../utils/orderStorage';

interface OrderTrackingPageProps {
  tableNumber?: number;
  initialOrder: Order | null;
}

const steps: { status: OrderStatus; label: string; icon: string }[] = [
  { status: 'RECEIVED', label: 'Recebido', icon: '📥' },
  { status: 'PREPARING', label: 'Na Cozinha', icon: '🍳' },
  { status: 'READY', label: 'Pronto p/ Entrega', icon: '🔔' },
  { status: 'DELIVERED', label: 'Entregue na Mesa', icon: '✅' },
];

const getStepIndex = (status: OrderStatus): number => {
  switch (status) {
    case 'RECEIVED':
      return 0;
    case 'PREPARING':
      return 1;
    case 'READY':
      return 2;
    case 'DELIVERED':
      return 3;
    default:
      return -1;
  }
};

export const OrderTrackingPage: React.FC<OrderTrackingPageProps> = ({
  tableNumber,
  initialOrder,
}) => {
  const [table, setTable] = useState<Table | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [lastOrderId, setLastOrderId] = useState<number | null>(
    () => initialOrder?.id ?? getLastOrderId(tableNumber)
  );
  const [viewMode, setViewMode] = useState<'latest' | 'all'>('latest');
  const [lookupIdInput, setLookupIdInput] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [chatOrder, setChatOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    setLoading(true);
    setError(null);
    setLookupError(null);
    setTable(null);
    setOrders([]);

    const savedOrderId = initialOrder?.id ?? getLastOrderId(tableNumber);
    setLastOrderId(savedOrderId);

    if (tableNumber === undefined) {
      setError('Não foi possível identificar esta mesa.');
      setLoading(false);
      return () => {
        isCurrent = false;
      };
    }

    const loadTableOrders = async () => {
      try {
        const tables = await api.getTables();
        const currentTable = tables.find((candidate) => candidate.number === tableNumber);
        if (!currentTable) {
          throw new Error(`A Mesa ${tableNumber} não está cadastrada neste restaurante.`);
        }

        const [tableOrders, directLastOrder] = await Promise.all([
          api.getOrders({ tableId: currentTable.id }),
          savedOrderId !== null
            ? api.getOrderById(savedOrderId).catch(() => null)
            : Promise.resolve(null),
        ]);

        if (!isCurrent) return;
        setTable(currentTable);

        let mergedOrders = tableOrders;
        if (initialOrder?.tableId === currentTable.id) {
          mergedOrders = upsertOrder(mergedOrders, initialOrder);
        }

        let resolvedLastId: number | null = null;
        if (directLastOrder && directLastOrder.tableId === currentTable.id) {
          mergedOrders = upsertOrder(mergedOrders, directLastOrder);
          resolvedLastId = directLastOrder.id;
        } else if (savedOrderId !== null) {
          const fallbackMatch = mergedOrders.find((order) => order.id === savedOrderId);
          if (fallbackMatch) {
            resolvedLastId = fallbackMatch.id;
          } else {
            clearLastOrderId(tableNumber);
          }
        }

        if (resolvedLastId === null && mergedOrders.length > 0) {
          resolvedLastId = mergedOrders[0].id;
          saveLastOrderId(tableNumber, resolvedLastId);
        }

        setLastOrderId(resolvedLastId);
        setOrders(prioritizeOrderById(mergedOrders, resolvedLastId));
      } catch (loadError) {
        if (isCurrent) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Não foi possível carregar os pedidos desta mesa.'
          );
        }
      } finally {
        if (isCurrent) setLoading(false);
      }
    };

    void loadTableOrders();
    return () => {
      isCurrent = false;
    };
  }, [tableNumber]);

  useEffect(() => {
    if (!table) return;
    const eventSource = api.subscribeToOrderStream((eventName, changedOrder) => {
      if (changedOrder.tableId !== table.id) return;

      if (eventName === 'ORDER_CREATED') {
        saveLastOrderId(tableNumber, changedOrder.id);
        setLastOrderId(changedOrder.id);
        setOrders((current) =>
          prioritizeOrderById(upsertOrder(current, changedOrder), changedOrder.id)
        );
        return;
      }

      if (eventName === 'ORDER_UPDATED') {
        setOrders((current) => upsertOrder(current, changedOrder));
      }
    });
    return () => eventSource.close();
  }, [table, tableNumber]);

  useEffect(() => {
    if (!initialOrder) return;
    if (table && initialOrder.tableId !== table.id) return;

    saveLastOrderId(tableNumber, initialOrder.id);
    setLastOrderId(initialOrder.id);
    setOrders((current) =>
      prioritizeOrderById(upsertOrder(current, initialOrder), initialOrder.id)
    );
  }, [initialOrder, table, tableNumber]);

  const handleLookupById = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedId = Number(lookupIdInput.trim());
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      setLookupError('Informe um ID de comanda válido.');
      return;
    }

    setIsLookingUp(true);
    setLookupError(null);
    try {
      const foundOrder = await api.getOrderById(parsedId);
      if (table && foundOrder.tableId !== table.id) {
        setLookupError(`A comanda #${parsedId} pertence a outra mesa.`);
        return;
      }

      saveLastOrderId(tableNumber, foundOrder.id);
      setLastOrderId(foundOrder.id);
      setOrders((current) =>
        prioritizeOrderById(upsertOrder(current, foundOrder), foundOrder.id)
      );
      setLookupIdInput('');
    } catch {
      setLookupError(`Comanda #${parsedId} não encontrada.`);
    } finally {
      setIsLookingUp(false);
    }
  };

  const activeTableTotal = useMemo(() => calculateActiveTableTotal(orders), [orders]);

  const linkedOrder = useMemo(
    () => (lastOrderId !== null ? orders.find((order) => order.id === lastOrderId) ?? null : null),
    [orders, lastOrderId]
  );

  const visibleOrders = useMemo(() => {
    if (viewMode === 'latest' && linkedOrder) {
      return [linkedOrder];
    }
    return prioritizeOrderById(orders, lastOrderId);
  }, [viewMode, linkedOrder, orders, lastOrderId]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Cabeçalho + Vínculo com Última Comanda e Busca por ID */}
      <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-md">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-slate-100">
              <span>📋</span> Meus Pedidos
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {table
                ? `Pedidos da Mesa ${table.number}. Os status são atualizados em tempo real pela cozinha.`
                : 'Pedidos vinculados a esta mesa.'}
            </p>
          </div>

          {orders.length > 0 && (
            <div className="rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-right">
              <span className="block text-[11px] uppercase tracking-wider text-slate-400">
                Extrato da Mesa ({orders.filter((o) => o.status !== 'CANCELED').length})
              </span>
              <span className="font-mono text-lg font-black text-emerald-400">
                R$ {activeTableTotal.toFixed(2).replace('.', ',')}
              </span>
            </div>
          )}
        </div>

        {/* Vínculo ativo com o ID da última comanda + seletor de visualização */}
        {linkedOrder && (
          <div className="flex flex-col gap-2 rounded-lg border border-blue-500/30 bg-blue-950/30 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-blue-200">
              <span className="font-bold uppercase tracking-wider text-blue-400">
                Última comanda vinculada:{' '}
              </span>
              <span className="font-mono font-bold text-white">
                #{linkedOrder.id} ({linkedOrder.code})
              </span>
            </div>

            {orders.length > 1 && (
              <div className="flex items-center gap-1 rounded-lg bg-slate-900/90 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('latest')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    viewMode === 'latest'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Última comanda
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('all')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    viewMode === 'all'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Todas da mesa ({orders.length})
                </button>
              </div>
            )}
          </div>
        )}

        {/* Busca direta por ID da comanda */}
        <form onSubmit={handleLookupById} className="flex gap-2">
          <input
            type="number"
            min={1}
            value={lookupIdInput}
            onChange={(event) => {
              setLookupIdInput(event.target.value);
              setLookupError(null);
            }}
            placeholder="Vincular comanda por ID (ex: 1)"
            className="flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isLookingUp}
            className="rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
          >
            {isLookingUp ? 'Buscando...' : 'Buscar ID'}
          </button>
        </form>
        {lookupError && (
          <p role="alert" className="text-xs text-rose-300">
            {lookupError}
          </p>
        )}
      </div>

      {loading && <div className="py-8 text-center text-sm text-slate-500">Carregando pedidos...</div>}
      {error && (
        <div role="alert" className="rounded-xl border border-rose-800 bg-rose-950/60 p-4 text-sm text-rose-300">
          {error}
        </div>
      )}
      {!loading && !error && orders.length === 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">
          Ainda não há pedidos para esta mesa.
        </div>
      )}

      {visibleOrders.map((order) => {
        const currentStep = getStepIndex(order.status);
        const isLastLinked = order.id === lastOrderId;

        return (
          <article
            key={order.id}
            className={`space-y-6 rounded-xl border bg-slate-900 p-6 shadow-md ${
              isLastLinked
                ? 'border-blue-500/60 ring-1 ring-blue-500/30'
                : 'border-slate-800'
            }`}
          >
            {order.status === 'CANCELED' && (
              <div role="status" className="rounded-lg border border-rose-800 bg-rose-950/60 p-3 text-sm text-rose-300">
                Este pedido foi cancelado pela cozinha.
              </div>
            )}

            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-400">
                    {order.status === 'DELIVERED' || order.status === 'CANCELED'
                      ? 'Pedido finalizado'
                      : 'Pedido em andamento'}
                  </span>
                  {isLastLinked && (
                    <span className="rounded-full border border-blue-500/40 bg-blue-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-blue-200">
                      Última comanda • #{order.id}
                    </span>
                  )}
                </div>
                <h3 className="text-2xl font-black text-white">{order.code}</h3>
                <p className="text-xs text-slate-400">
                  Mesa {table?.number ?? tableNumber} • ID #{order.id}
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500">Total</span>
                <p className="font-mono text-2xl font-black text-emerald-400">
                  R$ {order.totalAmount.toFixed(2).replace('.', ',')}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setChatOrder(order)}
              className="rounded-lg border border-blue-700/60 bg-blue-950/50 px-3 py-2 text-sm font-semibold text-blue-200 transition-colors hover:bg-blue-900/60"
            >
              💬 Conversar com a cozinha
            </button>

            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Status do Pedido</h4>
              <div className="grid grid-cols-4 gap-2 pt-2">
                {steps.map((step, index) => {
                  const isPassed = currentStep >= index;
                  const isCurrent = currentStep === index;
                  return (
                    <div key={step.status} className="space-y-1 text-center">
                      <div className={`h-2 rounded-full ${isPassed ? 'bg-blue-600' : 'bg-slate-800'}`} />
                      <div
                        className={`mx-auto flex h-10 w-10 items-center justify-center rounded-xl border p-2 text-lg ${
                          isCurrent
                            ? 'border-blue-500 bg-blue-950/60 text-white'
                            : isPassed
                            ? 'border-slate-700 bg-slate-800 text-slate-300'
                            : 'border-slate-800 bg-slate-900 text-slate-600'
                        }`}
                      >
                        {step.icon}
                      </div>
                      <p
                        className={`text-[11px] font-semibold ${
                          isCurrent ? 'font-bold text-blue-400' : isPassed ? 'text-slate-300' : 'text-slate-600'
                        }`}
                      >
                        {step.label}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-800 pt-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Extrato da Comanda</h4>
              <div className="divide-y divide-slate-800 text-sm">
                {order.items?.map((item) => (
                  <div key={item.id} className="flex items-start justify-between py-2.5">
                    <div>
                      <span className="font-semibold text-white">
                        {item.quantity}x {item.menuItem?.name || `Item #${item.menuItemId}`}
                      </span>
                      {item.selectedOptions?.length ? (
                        <p className="mt-0.5 text-xs italic text-slate-400">
                          {item.selectedOptions
                            .map((option) => `+ ${option.name} (R$ ${option.price.toFixed(2)})`)
                            .join(', ')}
                        </p>
                      ) : null}
                      {item.notes && <p className="mt-0.5 text-xs font-medium text-amber-400">Obs: {item.notes}</p>}
                    </div>
                    <span className="whitespace-nowrap font-mono font-bold text-white">
                      R$ {item.subtotal.toFixed(2).replace('.', ',')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </article>
        );
      })}
      {chatOrder && (
        <KitchenChatWidget
          order={chatOrder}
          senderRole="TABLE_CUSTOMER"
          tableNumber={table?.number ?? tableNumber}
          onClose={() => setChatOrder(null)}
        />
      )}
    </div>
  );
};
