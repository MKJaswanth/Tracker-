"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

interface ToastItem {
  id: string;
  message: string;
  variant: "success" | "error";
}

interface ToastContextValue {
  toast: (message: string, variant?: "success" | "error") => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([]);

  const toast = React.useCallback(
    (message: string, variant: "success" | "error" = "success") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setItems((prev) => [...prev.slice(-2), { id, message, variant }]);
      setTimeout(() => {
        setItems((prev) => prev.filter((t) => t.id !== id));
      }, 3000);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 md:bottom-6 inset-x-0 md:left-auto md:right-6 z-50 flex flex-col items-center md:items-end gap-2 px-4 md:px-0"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-900 px-3.5 py-2.5 text-xs font-medium text-white shadow-lg max-w-sm w-full md:w-auto"
          >
            {item.variant === "success" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
            )}
            <span className="flex-1 truncate">{item.message}</span>
            <button
              type="button"
              onClick={() =>
                setItems((prev) => prev.filter((t) => t.id !== item.id))
              }
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Dismiss"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    return {
      toast: () => {},
    };
  }
  return ctx;
}
