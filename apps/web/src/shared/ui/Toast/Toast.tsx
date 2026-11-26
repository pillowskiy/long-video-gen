import * as RadixToast from '@radix-ui/react-toast';
import { createContext, type ReactNode, useCallback, useContext, useRef, useState } from 'react';

import { cn } from '../cn.ts';

type Toast = { title: string; description?: string; tone?: 'neutral' | 'failed' };
type Shown = Toast & { id: number };

const ToastContext = createContext<(toast: Toast) => void>(() => {});

/** Shows a short message in the corner: what happened, or what the API refused and why. */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<Shown[]>([]);
  const counter = useRef(0);

  const show = useCallback((toast: Toast) => {
    counter.current += 1;
    const id = counter.current;
    setShown((list) => [...list, { ...toast, id }]);
  }, []);
  const hide = (id: number) => setShown((list) => list.filter((toast) => toast.id !== id));

  return (
    <ToastContext value={show}>
      <RadixToast.Provider swipeDirection="right" duration={6000}>
        {children}
        {shown.map((toast) => (
          <RadixToast.Root
            key={toast.id}
            onOpenChange={(open) => {
              if (!open) hide(toast.id);
            }}
            className={cn(
              'animate-rise rounded-card border bg-card p-4 shadow-pop',
              toast.tone === 'failed' ? 'border-failed/40' : 'border-border',
            )}
          >
            <RadixToast.Title className={cn('font-bold', toast.tone === 'failed' && 'text-failed')}>
              {toast.title}
            </RadixToast.Title>
            {toast.description && (
              <RadixToast.Description className="mt-1 text-muted">
                {toast.description}
              </RadixToast.Description>
            )}
          </RadixToast.Root>
        ))}
        <RadixToast.Viewport className="fixed right-4 bottom-4 z-50 flex w-90 max-w-[calc(100vw-2rem)] flex-col gap-2 outline-none" />
      </RadixToast.Provider>
    </ToastContext>
  );
}
