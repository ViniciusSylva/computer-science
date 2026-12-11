import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../services/api';
import { KitchenChatWidget } from '../components/KitchenChatWidget';
import type { Order, OrderStatus } from '../types';
import {
  CountdownUrgency,
  getOrderCountdown,
  playNewOrderAlertSound,
  unlockAudioContext,
} from '../utils/kds';

interface NewOrderBanner {
  id: number;
  code: string;
  originLabel: string;
  isTest?: boolean;
}

const SLA_OPTIONS = [10, 15, 20, 30] as const;
const ALERT_HIGHLIGHT_MS = 12_000;
const BANNER_DURATION_MS = 8_000;

const URGENCY_BADGE_STYLES: Record<CountdownUrgency, string> = {
  normal: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  warning: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  overdue: 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse',
  completed: 'bg-slate-700/60 text-slate-300 border-slate-600',
};

const URGENCY_BAR_STYLES: Record<CountdownUrgency, string> = {
  normal: 'bg-emerald-400',
  warning: 'bg-amber-400',
  overdue: 'bg-rose-500',
  completed: 'bg-slate-500',
};

export const KDSPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [chatOrder, setChatOrder] = useState<Order | null>(null);
  const [sseStatus, setSseStatus] = useState<'connecting' | 'connected' | 'error'>('connecting');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [slaMinutes, setSlaMinutes] = useState<number>(15);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [highlightedOrderIds, setHighlightedOrderIds] = useState<number[]>([]);
  const [banner, setBanner] = useState<NewOrderBanner | null>(null);

  const soundEnabledRef = useRef(soundEnabled);
  const knownOrderIdsRef = useRef<Set<number>>(new Set());
  const hasInitializedOrdersRef = useRef(false);
  const highlightTimersRef = useRef<Map<number, number>>(new Map());
  const bannerTimerRef = useRef<number | null>(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  // Relógio de 1 segundo para atualizar os temporizadores em tempo real
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Desbloqueia o AudioContext na primeira interação com o painel
  useEffect(() => {
    const handleFirstInteraction = async () => {
      const unlocked = await unlockAudioContext();
      if (unlocked) {
        setAudioBlocked(false);
      }
    };
    window.addEventListener('pointerdown', handleFirstInteraction, { once: true });
    return () => window.removeEventListener('pointerdown', handleFirstInteraction);
  }, []);

  const clearOrderHighlight = useCallback((orderId: number) => {
    const existingTimer = highlightTimersRef.current.get(orderId);
    if (existingTimer) {
      window.clearTimeout(existingTimer);
      highlightTimersRef.current.delete(orderId);
    }
    setHighlightedOrderIds((prev) => prev.filter((id) => id !== orderId));
  }, []);

  const triggerNewOrderAlert = useCallback(
    async (order: Pick<Order, 'id' | 'code' | 'tableId' | 'table'>, isTest = false) => {
      const originLabel = order.tableId ? `Mesa ${order.table?.number || order.tableId}` : 'Balcão';

      setBanner({
        id: order.id,
        code: order.code,
        originLabel,
        isTest,
      });

      if (bannerTimerRef.current) {
        window.clearTimeout(bannerTimerRef.current);
      }
      bannerTimerRef.current = window.setTimeout(() => {
        setBanner(null);
      }, BANNER_DURATION_MS);

      if (order.id > 0) {
        setHighlightedOrderIds((prev) => (prev.includes(order.id) ? prev : [...prev, order.id]));
        const existingTimer = highlightTimersRef.current.get(order.id);
        if (existingTimer) {
          window.clearTimeout(existingTimer);
        }
        const timerId = window.setTimeout(() => {
          clearOrderHighlight(order.id);
        }, ALERT_HIGHLIGHT_MS);
        highlightTimersRef.current.set(order.id, timerId);
      }

      if (soundEnabledRef.current) {
        const played = await playNewOrderAlertSound();
        setAudioBlocked(!played);
      }
    },
    [clearOrderHighlight]
  );

  const loadOrders = useCallback(async () => {
    try {
      const data = await api.getOrders();
      setOrders(data);

      if (!hasInitializedOrdersRef.current) {
        knownOrderIdsRef.current = new Set(data.map((o) => o.id));
        hasInitializedOrdersRef.current = true;
      } else {
        const newlySeen = data.filter(
          (o) => !knownOrderIdsRef.current.has(o.id) && o.status === 'RECEIVED'
        );
        data.forEach((o) => knownOrderIdsRef.current.add(o.id));
        if (newlySeen.length > 0) {
          void triggerNewOrderAlert(newlySeen[0]);
        }
      }
    } catch (err) {
      console.error('Erro ao carregar pedidos no KDS:', err);
    } finally {
      setLoading(false);
    }
  }, [triggerNewOrderAlert]);

  // Carregar pedidos iniciais e conectar ao SSE
  useEffect(() => {
    void loadOrders();

    const eventSource = api.subscribeToOrderStream((eventName, changedOrder) => {
      setSseStatus('connected');

      if (eventName === 'ORDER_CREATED' && changedOrder && typeof changedOrder.id === 'number') {
        const isNew = !knownOrderIdsRef.current.has(changedOrder.id);
        knownOrderIdsRef.current.add(changedOrder.id);
        setOrders((prev) =>
          prev.some((o) => o.id === changedOrder.id) ? prev : [changedOrder, ...prev]
        );
        if (isNew) {
          void triggerNewOrderAlert(changedOrder);
        }
      }

      void loadOrders();
    });

    eventSource.onopen = () => setSseStatus('connected');
    eventSource.onerror = () => setSseStatus('error');

    const timersMap = highlightTimersRef.current;
    return () => {
      eventSource.close();
      timersMap.forEach((timerId) => window.clearTimeout(timerId));
      timersMap.clear();
      if (bannerTimerRef.current) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, [loadOrders, triggerNewOrderAlert]);

  const handleToggleSound = async () => {
    const nextEnabled = !soundEnabled;
    setSoundEnabled(nextEnabled);
    if (nextEnabled) {
      const unlocked = await unlockAudioContext();
      setAudioBlocked(!unlocked);
    } else {
      setAudioBlocked(false);
    }
  };

  const handleTestAlert = async () => {
    const unlocked = await unlockAudioContext();
    if (unlocked) {
      setAudioBlocked(false);
    }
    const sampleOrder = orders.find((o) => o.status === 'RECEIVED') ?? orders[0];
    await triggerNewOrderAlert(
      sampleOrder ?? {
        id: -1,
        code: 'PED-TESTE',
        tableId: 1,
        table: { id: 1, number: 1, capacity: 4, status: 'OCCUPIED' },
      },
      true
    );
  };

  const handleAdvance = async (orderId: number) => {
    try {
      clearOrderHighlight(orderId);
      await api.advanceOrderStatus(orderId);
      void loadOrders();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro ao avançar pedido.';
      alert(message);
    }
  };

  const handleRevert = async (orderId: number) => {
    try {
      await api.revertOrderStatus(orderId);
      void loadOrders();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro ao retornar pedido.';
      alert(message);
    }
  };

  const getOrdersByStatus = (status: OrderStatus) =>
    orders.filter((order) => order.status === status);

  const overdueCount = useMemo(
    () =>
      orders.filter(
        (order) =>
          order.status !== 'DELIVERED' &&
          order.status !== 'CANCELED' &&
          getOrderCountdown(order, nowMs, slaMinutes).isOverdue
      ).length,
    [orders, nowMs, slaMinutes]
  );

  const columns: { status: OrderStatus; label: string; badgeColor: string }[] = [
    { status: 'RECEIVED', label: 'Recebido', badgeColor: 'bg-amber-500/20 text-amber-300 border border-amber-500/30' },
    { status: 'PREPARING', label: 'Em Preparo', badgeColor: 'bg-blue-500/20 text-blue-300 border border-blue-500/30' },
    { status: 'READY', label: 'Pronto', badgeColor: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' },
    { status: 'DELIVERED', label: 'Entregue', badgeColor: 'bg-slate-700/40 text-slate-400 border border-slate-700' },
  ];

  return (
    <div className="space-y-4">
      {/* Top Header com Controles do KDS */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
          <span>🍳</span> Cozinha
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          {overdueCount > 0 && (
            <span className="text-xs bg-rose-500/20 text-rose-300 border border-rose-500/40 px-2.5 py-1.5 rounded-lg font-bold animate-pulse">
              ⚠️ {overdueCount} {overdueCount === 1 ? 'pedido atrasado' : 'pedidos atrasados'}
            </span>
          )}

          <label className="flex items-center gap-1.5 text-xs bg-slate-900 border border-slate-700 px-2.5 py-1.5 rounded-lg text-slate-300 font-medium">
            <span>⏱️ SLA:</span>
            <select
              aria-label="Tempo alvo de preparo"
              value={slaMinutes}
              onChange={(e) => setSlaMinutes(Number(e.target.value))}
              className="bg-slate-900 font-semibold text-slate-100 focus:outline-none cursor-pointer"
            >
              {SLA_OPTIONS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} min
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={handleToggleSound}
            className={`text-xs px-3 py-1.5 rounded-lg border font-medium transition-colors cursor-pointer ${
              soundEnabled
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700'
            }`}
          >
            {soundEnabled ? '🔊 Som Ativo' : '🔇 Som Mudo'}
          </button>

          <button
            type="button"
            onClick={handleTestAlert}
            className="text-xs bg-blue-600 hover:bg-blue-500 text-white px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer"
          >
            🔔 Testar Alerta
          </button>

          <div
            className={`text-xs border px-3 py-1.5 rounded-lg font-medium ${
              sseStatus === 'connected'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : sseStatus === 'error'
                ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
            }`}
          >
            {sseStatus === 'connected'
              ? '⚡ SSE Ativo'
              : sseStatus === 'error'
              ? '⚠️ SSE Reconectando...'
              : '⏳ Conectando SSE...'}
          </div>
        </div>
      </div>

      {/* Aviso se o navegador bloqueou o autoplay do áudio */}
      {soundEnabled && audioBlocked && (
        <div className="flex items-center justify-between gap-3 bg-amber-500/15 border border-amber-500/40 text-amber-200 px-4 py-2.5 rounded-xl text-xs">
          <span>
            🔇 O navegador bloqueou o som automático. Clique em &quot;Ativar Áudio&quot; para liberar os alertas sonoros da cozinha.
          </span>
          <button
            type="button"
            onClick={handleTestAlert}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-3 py-1 rounded-lg shrink-0 cursor-pointer"
          >
            Ativar Áudio
          </button>
        </div>
      )}

      {/* Banner de alerta visual para novo pedido */}
      {banner && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 px-4 py-3 rounded-xl shadow-lg shadow-amber-500/20 animate-pulse"
        >
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <span className="text-lg">🔔</span>
            <span>
              {banner.isTest ? 'Alerta de teste KDS: ' : 'Novo pedido na cozinha: '}
              <strong className="font-black">{banner.code}</strong> • {banner.originLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Fechar alerta"
            className="text-slate-950/80 hover:text-slate-950 font-bold text-sm px-2 py-0.5 rounded cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-slate-400 text-sm">Carregando fila...</div>
      ) : (
        /* Colunas Kanban harmonizadas em tons escuros */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {columns.map((col) => {
            const colOrders = getOrdersByStatus(col.status);
            const hasNewInColumn =
              col.status === 'RECEIVED' &&
              colOrders.some((order) => highlightedOrderIds.includes(order.id));

            return (
              <div
                key={col.status}
                className={`bg-slate-900 border rounded-xl p-3 shadow-md flex flex-col min-h-[460px] transition-all ${
                  hasNewInColumn ? 'border-amber-400 ring-2 ring-amber-400/30' : 'border-slate-800'
                }`}
              >
                {/* Cabeçalho da Coluna */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-800 mb-3">
                  <span className="font-semibold text-xs uppercase tracking-wider text-slate-300">
                    {col.label}
                  </span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${col.badgeColor}`}>
                    {colOrders.length}
                  </span>
                </div>

                {/* Lista de Pedidos */}
                <div className="space-y-3 flex-1 overflow-y-auto">
                  {colOrders.length === 0 ? (
                    <p className="text-center text-xs text-slate-500 py-8 italic">Sem pedidos</p>
                  ) : (
                    colOrders.map((order) => {
                      const isHighlighted = highlightedOrderIds.includes(order.id);
                      const countdown = getOrderCountdown(order, nowMs, slaMinutes);
                      const cardHighlightClass = isHighlighted
                        ? 'border-amber-400 ring-2 ring-amber-400/60 shadow-lg shadow-amber-500/15 animate-pulse'
                        : countdown.isOverdue
                        ? 'border-rose-500/70 ring-1 ring-rose-500/30'
                        : 'border-slate-700/80 hover:border-slate-600';

                      return (
                        <div
                          key={order.id}
                          className={`bg-slate-800/90 border rounded-lg p-3 shadow-sm space-y-2 transition-colors ${cardHighlightClass}`}
                        >
                          <div className="flex justify-between items-start gap-2 font-bold text-sm text-slate-100">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-blue-400 font-mono">{order.code}</span>
                              {isHighlighted && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded-full">
                                  <span className="w-1.5 h-1.5 rounded-full bg-slate-950 animate-ping" />
                                  Novo
                                </span>
                              )}
                            </div>
                            <span className="text-xs bg-slate-700/80 text-slate-200 px-2 py-0.5 rounded border border-slate-600 shrink-0">
                              {order.tableId ? `Mesa ${order.table?.number || order.tableId}` : 'Balcão'}
                            </span>
                          </div>

                          {/* Temporizador de Contagem Regressiva */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded border tabular-nums ${
                                  URGENCY_BADGE_STYLES[countdown.urgency]
                                }`}
                              >
                                {countdown.urgency === 'overdue'
                                  ? `⚠️ Atrasado ${countdown.formattedTime}`
                                  : countdown.urgency === 'completed'
                                  ? `✓ Total ${countdown.formattedTime}`
                                  : `⏱️ ${countdown.formattedTime}`}
                              </span>
                              {countdown.urgency !== 'completed' && (
                                <span className="text-[10px] text-slate-400 font-medium">
                                  Meta {slaMinutes}m
                                </span>
                              )}
                            </div>
                            {countdown.urgency !== 'completed' && (
                              <div className="w-full h-1.5 bg-slate-900/90 rounded-full overflow-hidden border border-slate-700/60">
                                <div
                                  className={`h-full transition-all duration-500 ${
                                    URGENCY_BAR_STYLES[countdown.urgency]
                                  }`}
                                  style={{ width: `${countdown.progressPercent}%` }}
                                />
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => setChatOrder(order)}
                            className="w-full rounded-md border border-slate-600 bg-slate-700/70 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-blue-500 hover:bg-blue-950/60 hover:text-blue-200"
                          >
                            💬 Conversar com cliente
                          </button>

                          {/* Itens do Pedido */}
                          <div className="space-y-1 text-xs text-slate-300">
                            {order.items?.map((item) => (
                              <div key={item.id} className="border-b border-slate-700/40 pb-1">
                                <span className="font-semibold text-white">{item.quantity}x</span>{' '}
                                {item.menuItem?.name || `Item #${item.menuItemId}`}
                                {item.selectedOptions && item.selectedOptions.length > 0 && (
                                  <p className="text-[11px] text-slate-400 italic">
                                    + {item.selectedOptions.map((o) => o.name).join(', ')}
                                  </p>
                                )}
                                {item.notes && (
                                  <p className="text-[11px] text-amber-400 font-medium">Obs: {item.notes}</p>
                                )}
                              </div>
                            ))}
                          </div>

                          {/* Rodapé do Card com Ações */}
                          <div className="pt-2 border-t border-slate-700/60 flex items-center justify-between text-xs gap-2">
                            {/* Botão de Retornar (se não estiver em Recebido) */}
                            {order.status !== 'RECEIVED' && order.status !== 'CANCELED' ? (
                              <button
                                onClick={() => handleRevert(order.id)}
                                className="text-slate-400 hover:text-amber-300 font-medium px-2 py-1 rounded text-xs bg-slate-700/50 hover:bg-slate-700 transition-colors cursor-pointer"
                                title="Retornar para a etapa anterior"
                              >
                                &larr; Voltar
                              </button>
                            ) : (
                              <div />
                            )}

                            {/* Botão de Avançar */}
                            {order.status !== 'DELIVERED' && order.status !== 'CANCELED' && (
                              <button
                                onClick={() => handleAdvance(order.id)}
                                className="bg-blue-600 hover:bg-blue-500 text-white font-semibold px-2.5 py-1 rounded text-xs transition-colors cursor-pointer ml-auto"
                              >
                                Avançar &rarr;
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {chatOrder && (
        <KitchenChatWidget
          order={chatOrder}
          senderRole="KITCHEN"
          onClose={() => setChatOrder(null)}
        />
      )}
    </div>
  );
};
