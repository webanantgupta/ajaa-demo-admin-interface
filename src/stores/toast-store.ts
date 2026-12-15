import { create } from 'zustand';

export type ToastTone = 'success' | 'error' | 'info';

export interface Toast {
  id: number;
  tone: ToastTone;
  message: string;
}

interface ToastState {
  toasts: Toast[];
  push: (tone: ToastTone, message: string) => number;
  dismiss: (id: number) => void;
}

/** Visible toasts at once; the oldest is dropped beyond this. */
const MAX_TOASTS = 4;
const DURATION_MS: Record<ToastTone, number> = { success: 4000, info: 5000, error: 7000 };

let nextId = 1;

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push: (tone, message) => {
    const id = nextId++;
    // The same message twice in a row (e.g. a double-clicked button) shows once.
    const existing = get().toasts.find((t) => t.tone === tone && t.message === message);
    if (existing) return existing.id;
    set((s) => ({ toasts: [...s.toasts, { id, tone, message }].slice(-MAX_TOASTS) }));
    setTimeout(() => get().dismiss(id), DURATION_MS[tone]);
    return id;
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

/** Top-right notifications, usable from any module: `toast.error(message)`. */
export const toast = {
  success: (message: string) => useToastStore.getState().push('success', message),
  error: (message: string) => useToastStore.getState().push('error', message),
  info: (message: string) => useToastStore.getState().push('info', message),
  dismiss: (id: number) => useToastStore.getState().dismiss(id),
};
