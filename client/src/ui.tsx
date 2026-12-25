import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { X, ChevronLeft, ChevronRight, Inbox } from "lucide-react";
import type { UseQueryResult } from "@tanstack/react-query";
import type { List } from "../../shared/contracts";
export function Brand() {
  return (
    <Link to="/" className="brand">
      <svg
        viewBox="0 0 44 44"
        width="42"
        height="42"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
      >
        <circle cx="22" cy="22" r="19" />
        <path d="M8 22h28M11 26q11 17 22 0M22 22q-1-11 9-12-1 9-9 9M21 20q-8-1-9-7 8-1 9 7" />
      </svg>
      The Last Plate
    </Link>
  );
}
export function Notice() {
  const [msg, set] = useState("");
  useEffect(() => {
    let t: number;
    function show(e: Event) {
      set((e as CustomEvent).detail);
      clearTimeout(t);
      t = window.setTimeout(() => set(""), 3800);
    }
    window.addEventListener("notice", show);
    return () => {
      clearTimeout(t);
      window.removeEventListener("notice", show);
    };
  }, []);
  return msg ? (
    <div role="status" className="toast">
      {msg}
    </div>
  ) : null;
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog aria-label={title} ref={ref} onCancel={close}>
      <header>
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X size={19} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Load<T>({
  q,
  children,
}: {
  q: UseQueryResult<T>;
  children: (data: T) => ReactNode;
}) {
  if (q.isError)
    return (
      <section role="alert">
        {q.error.message} <button onClick={() => q.refetch()}>Retry</button>
      </section>
    );
  if (!q.isSuccess)
    return (
      <section
        role="status"
        aria-label="Loading"
        className="animate-pulse space-y-4"
      >
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-12 rounded-lg bg-slate-100" />
        ))}
      </section>
    );
  return children(q.data);
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <Inbox />
      {children}
    </div>
  );
}
export function Pager<T>({
  data,
  set,
}: {
  data: List<T>;
  set: (n: number) => void;
}) {
  return data.pages > 1 || data.page > 1 ? (
    <footer>
      <button
        aria-label="Previous"
        disabled={data.page <= 1}
        onClick={() => set(data.page - 1)}
      >
        <ChevronLeft />
      </button>
      {data.page} / {data.pages} · {data.total} records
      <button
        aria-label="Next"
        disabled={data.page >= data.pages}
        onClick={() => set(data.page + 1)}
      >
        <ChevronRight />
      </button>
    </footer>
  ) : null;
}
