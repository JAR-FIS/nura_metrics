import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  tone: ToastTone;
  message: string;
}

interface ToastContextValue {
  show: (tone: ToastTone, message: string, durationMs?: number) => void;
  success: (message: string, durationMs?: number) => void;
  error: (message: string, durationMs?: number) => void;
  info: (message: string, durationMs?: number) => void;
  dismiss: (id: string) => void;
}

const DEFAULT_TOAST_DURATION_MS = 2000;

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const show = useCallback(
    (tone: ToastTone, message: string, durationMs = DEFAULT_TOAST_DURATION_MS) => {
      if (!message.trim()) return;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
      const timer = window.setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, durationMs);
      timersRef.current.set(id, timer);
    },
    [],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      show,
      success: (message, durationMs) => show('success', message, durationMs),
      error: (message, durationMs) => show('error', message, durationMs),
      info: (message, durationMs) => show('info', message, durationMs),
      dismiss,
    }),
    [show, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {typeof document !== 'undefined' &&
        toasts.length > 0 &&
        createPortal(
          <div
            aria-live="polite"
            aria-atomic="false"
            className="pointer-events-none fixed top-5 right-5 z-[100] flex w-[calc(100vw-2.5rem)] max-w-sm flex-col gap-2.5"
          >
            {toasts.map((item) => {
              const Icon =
                item.tone === 'success'
                  ? CheckCircle2
                  : item.tone === 'error'
                    ? AlertCircle
                    : Info;

              const toneClasses =
                item.tone === 'success'
                  ? 'border-success/35 bg-success-container text-on-success-container'
                  : item.tone === 'error'
                    ? 'border-error/35 bg-error-container text-on-error-container'
                    : 'border-primary/30 bg-info-container text-on-info-container';

              const iconClasses =
                item.tone === 'success'
                  ? 'text-success'
                  : item.tone === 'error'
                    ? 'text-error'
                    : 'text-primary';

              return (
                <div
                  key={item.id}
                  role={item.tone === 'error' ? 'alert' : 'status'}
                  className={cn(
                    'nura-toast-enter pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg',
                    toneClasses,
                  )}
                >
                  <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', iconClasses)} aria-hidden="true" />
                  <p className="flex-1 text-xs sm:text-sm font-medium leading-snug break-words">
                    {item.message}
                  </p>
                  <button
                    type="button"
                    onClick={() => dismiss(item.id)}
                    aria-label={t('common.close')}
                    className="shrink-0 rounded p-0.5 opacity-75 transition-opacity hover:opacity-100 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>,
          document.body,
        )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return ctx;
}
