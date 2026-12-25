import { useMutation, useQuery, QueryClient } from "@tanstack/react-query";

export const cache = new QueryClient({
  defaultOptions: {
    queries: { retry: false, staleTime: 0, refetchInterval: 12000 },
  },
});
export function toast(message: string) {
  window.dispatchEvent(new CustomEvent("notice", { detail: message }));
}
export async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch("/api/v1" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => null);
  if (response.status === 401 && path != "/auth/login") {
    if (path !== "/auth/me") {
      cache.removeQueries({ predicate: (q) => q.queryKey[0] !== "/auth/me" });
      cache.setQueryData(["/auth/me"], null);
    }
    if (path === "/auth/me") return null as T;
  }
  if (!response.ok || !result?.success)
    throw Error(
      result?.error?.details?.[0]?.message ||
        result?.error?.message ||
        "Cannot reach the server. Please try again.",
    );
  return result.data;
}
export function useData<T>(path: string) {
  return useQuery({
    queryKey: [path],
    gcTime: path === "/analytics" || path.startsWith("/donations") ? 0 : 300000,
    queryFn: () => request<T>(path),
  });
}
export function useWrite<T = unknown>(
  path: string,
  done: (value: T) => void,
  method = "POST",
) {
  return useMutation({
    mutationFn: (body: unknown) => request<T>(path, method, body),
    onSuccess: async (value) => {
      if (path.startsWith("/auth/") || path === "/organizations") {
        cache.removeQueries({ predicate: (q) => q.queryKey[0] !== "/auth/me" });
        cache.setQueryData(
          ["/auth/me"],
          path.endsWith("logout") ? null : value,
        );
      } else
        await cache.invalidateQueries({
          predicate: (q) => q.queryKey[0] !== "/auth/me",
        });
      done(value);
    },
    onError: (e) => {
      toast(e.message);
      if (!path.startsWith("/auth/")) void cache.invalidateQueries();
    },
  });
}
export function params(values: Record<string, string | number>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(values))
    if (v !== "") q.set(k, String(v));
  return "?" + q;
}
export const date = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        year:
          new Date(iso).getFullYear() === new Date().getFullYear()
            ? undefined
            : "numeric",
      })
    : "—";
export function local(iso: string) {
  const d = new Date(iso);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
