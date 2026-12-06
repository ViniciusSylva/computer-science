import type { Order } from '../types';

export type CountdownUrgency = 'normal' | 'warning' | 'overdue' | 'completed';

export interface OrderCountdown {
  formattedTime: string;
  remainingMs: number;
  progressPercent: number;
  urgency: CountdownUrgency;
  isOverdue: boolean;
}

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioCtx) return null;

  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new AudioCtx();
  }

  return sharedAudioContext;
}

/**
 * Desbloqueia e retoma o AudioContext após uma interação do usuário.
 */
export async function unlockAudioContext(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

/**
 * Reproduz um alerta sonoro curto de campainha de cozinha usando Web Audio API.
 */
export async function playNewOrderAlertSound(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (ctx.state !== 'running') {
      return false;
    }

    const notes = [
      { frequency: 659.25, delay: 0, duration: 0.16 }, // E5
      { frequency: 880.0, delay: 0.13, duration: 0.18 }, // A5
      { frequency: 1046.5, delay: 0.27, duration: 0.32 }, // C6
    ];

    const startTime = ctx.currentTime;

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const noteStart = startTime + note.delay;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.frequency, noteStart);

      gain.gain.setValueAtTime(0.001, noteStart);
      gain.gain.exponentialRampToValueAtTime(0.22, noteStart + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, noteStart + note.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(noteStart);
      osc.stop(noteStart + note.duration + 0.02);
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Formata uma duração em milissegundos como MM:SS (ou HH:MM:SS acima de 60 min).
 */
export function formatDurationMs(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(Math.abs(durationMs) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (value: number) => String(value).padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Calcula a contagem regressiva e o nível de urgência de um pedido com base no SLA.
 */
export function getOrderCountdown(
  order: Pick<Order, 'createdAt' | 'updatedAt' | 'status'>,
  nowMs: number,
  slaMinutes: number
): OrderCountdown {
  const createdMs = new Date(order.createdAt).getTime();
  const safeCreatedMs = Number.isNaN(createdMs) ? nowMs : createdMs;

  if (order.status === 'DELIVERED' || order.status === 'CANCELED') {
    const endMs = order.updatedAt ? new Date(order.updatedAt).getTime() : nowMs;
    const elapsedMs = Math.max(0, (Number.isNaN(endMs) ? nowMs : endMs) - safeCreatedMs);
    return {
      formattedTime: formatDurationMs(elapsedMs),
      remainingMs: 0,
      progressPercent: 100,
      urgency: 'completed',
      isOverdue: false,
    };
  }

  const slaMs = Math.max(1, slaMinutes) * 60_000;
  const elapsedMs = Math.max(0, nowMs - safeCreatedMs);
  const remainingMs = slaMs - elapsedMs;
  const progressPercent = Math.min(100, Math.max(0, (elapsedMs / slaMs) * 100));
  const warningThresholdMs = Math.min(5 * 60_000, slaMs * 0.35);

  if (remainingMs <= 0) {
    return {
      formattedTime: `-${formatDurationMs(remainingMs)}`,
      remainingMs,
      progressPercent: 100,
      urgency: 'overdue',
      isOverdue: true,
    };
  }

  const urgency: CountdownUrgency = remainingMs <= warningThresholdMs ? 'warning' : 'normal';

  return {
    formattedTime: formatDurationMs(remainingMs),
    remainingMs,
    progressPercent,
    urgency,
    isOverdue: false,
  };
}
