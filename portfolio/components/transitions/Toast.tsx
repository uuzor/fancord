"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Close } from "@/components/icons";

type ToastItem = {
  id: number;
  title: string;
  description?: string;
  open: boolean;
};

type ToastInput = {
  title: string;
  description?: string;
};

type ToastContextValue = {
  toast: (input: ToastInput) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast must be used inside ToastProvider");
  return value;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [mounted, setMounted] = useState(false);
  const nextId = useRef(1);

  useEffect(() => {
    setMounted(true);
  }, []);

  const remove = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const close = useCallback(
    (id: number) => {
      setToasts((current) =>
        current.map((item) => (item.id === id ? { ...item, open: false } : item)),
      );
      window.setTimeout(() => remove(id), 280);
    },
    [remove],
  );

  const toast = useCallback(
    (input: ToastInput) => {
      const id = nextId.current++;
      setToasts((current) => [...current, { id, ...input, open: false }]);
      requestAnimationFrame(() => {
        setToasts((current) =>
          current.map((item) => (item.id === id ? { ...item, open: true } : item)),
        );
      });
      window.setTimeout(() => close(id), 4200);
    },
    [close],
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {mounted
        ? createPortal(
            <div className="toast-viewport" aria-live="polite" aria-atomic="false">
              {toasts.map((item) => (
                <div key={item.id} className={`t-toast toast${item.open ? " is-open" : ""}`}>
                  <span className="toast__icon">
                    <Check />
                  </span>
                  <div>
                    <div className="toast__title">{item.title}</div>
                    {item.description ? <div className="toast__copy">{item.description}</div> : null}
                  </div>
                  <button type="button" className="toast__close" onClick={() => close(item.id)} aria-label="Dismiss">
                    <Close size={12} />
                  </button>
                </div>
              ))}
            </div>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  );
}
