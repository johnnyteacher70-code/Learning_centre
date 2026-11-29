"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { buttonClass, cn, type ButtonVariant } from "./ui";

const ModalContext = createContext<{ close: () => void } | null>(null);

/** Modal ichidagi forma muvaffaqiyatli saqlanganda oynani yopish uchun. */
export function useModal() {
  return useContext(ModalContext);
}

/**
 * Telefonda pastdan chiqadigan panel, kompyuterda markazdagi oyna.
 * Fon yoki Esc bosilganda yopiladi.
 */
export function Modal({
  trigger,
  title,
  description,
  children,
  variant = "secondary",
  triggerClassName,
  size = "md",
}: {
  trigger: ReactNode;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  variant?: ButtonVariant | "link" | "plain";
  triggerClassName?: string;
  size?: "md" | "lg";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  const close = useCallback(() => {
    ref.current?.close();
  }, []);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const onClose = () => setOpen(false);
    d.addEventListener("close", onClose);
    return () => d.removeEventListener("close", onClose);
  }, []);

  useEffect(() => {
    // Oyna ochiqligida orqa sahifa aylanmasin
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  const triggerCls =
    variant === "link"
      ? cn("text-sm font-medium text-indigo-700 hover:underline", triggerClassName)
      : variant === "plain"
        ? triggerClassName
        : buttonClass(variant, triggerClassName);

  return (
    <>
      <button
        type="button"
        className={triggerCls}
        onClick={() => {
          ref.current?.showModal();
          setOpen(true);
        }}
      >
        {trigger}
      </button>
      <dialog
        ref={ref}
        aria-label={title}
        onClick={(e) => {
          if (e.target === ref.current) close();
        }}
        className={cn(
          "m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-2xl border-0 bg-white p-0 text-left text-zinc-900 shadow-xl backdrop:bg-zinc-900/40",
          "sm:m-auto sm:rounded-2xl",
          size === "lg" ? "sm:max-w-2xl" : "sm:max-w-md",
        )}
      >
        {open && (
          <ModalContext.Provider value={{ close }}>
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-zinc-100 bg-white px-5 py-4">
              <div className="min-w-0">
                <h2 className="text-base font-semibold">{title}</h2>
                {description && <div className="mt-0.5 text-sm text-zinc-500">{description}</div>}
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Yopish"
                className="-mr-2 -mt-1 rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden>
                  <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
                </svg>
              </button>
            </div>
            <div className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">{children}</div>
          </ModalContext.Provider>
        )}
      </dialog>
    </>
  );
}
