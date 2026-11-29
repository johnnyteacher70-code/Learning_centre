"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { buttonClass } from "./ui";

type Options = { title: string; text?: string; confirmLabel?: string; danger?: boolean };
type Ask = (o: Options) => Promise<boolean>;

const ConfirmContext = createContext<Ask | null>(null);

/** Platformaning tasdiqlash oynasi (brauzerning confirm() o'rniga) */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const [opts, setOpts] = useState<Options | null>(null);

  const ask = useCallback<Ask>((o) => {
    setOpts(o);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  useEffect(() => {
    if (opts && !ref.current?.open) ref.current?.showModal();
  }, [opts]);

  function finish(v: boolean) {
    resolver.current?.(v);
    resolver.current = null;
    ref.current?.close();
    setOpts(null);
  }

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      <dialog
        ref={ref}
        onCancel={(e) => {
          e.preventDefault();
          finish(false);
        }}
        onClick={(e) => e.target === ref.current && finish(false)}
        aria-labelledby="confirm-title"
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border-0 bg-white p-0 text-zinc-900 shadow-xl backdrop:bg-zinc-900/40"
      >
        {opts && (
          <div className="p-5">
            <h2 id="confirm-title" className="text-base font-semibold">
              {opts.title}
            </h2>
            {opts.text && <p className="mt-2 text-sm text-zinc-600">{opts.text}</p>}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" className={buttonClass("secondary")} onClick={() => finish(false)}>
                Bekor qilish
              </button>
              <button type="button" autoFocus className={buttonClass(opts.danger ? "danger" : "primary")} onClick={() => finish(true)}>
                {opts.confirmLabel ?? "Tasdiqlash"}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): Ask {
  const ask = useContext(ConfirmContext);
  return ask ?? (async (o) => window.confirm(o.text ? `${o.title}\n\n${o.text}` : o.title));
}
