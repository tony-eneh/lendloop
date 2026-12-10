"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "convex/react";
import type { FunctionArgs, FunctionReference, FunctionReturnType } from "convex/server";

export const PAGE_SIZES = [10, 20, 50] as const;

/**
 * Filter values kept in the URL query string, so a filtered view survives reload
 * and can be shared. Empty values are removed from the URL.
 */
export function useUrlFilters<K extends string>(keys: readonly K[]) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const values = Object.fromEntries(keys.map((k) => [k, params.get(k) ?? ""])) as Record<K, string>;

  function set(patch: Partial<Record<K, string>>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch) as [K, string][]) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return [values, set] as const;
}

/** Local copy of a text filter that is written to the URL after typing pauses. */
export function useDebouncedText(value: string, onCommit: (value: string) => void, delay = 300) {
  const [text, setText] = useState(value);
  const commit = useRef(onCommit);
  commit.current = onCommit;
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text === value) return;
    const timer = setTimeout(() => commit.current(text), delay);
    return () => clearTimeout(timer);
  }, [text, value, delay]);
  return [text, setText] as const;
}

type PageResult = { page: unknown[]; isDone: boolean; continueCursor: string };
type PagedQuery = FunctionReference<"query", "public", { paginationOpts: { numItems: number; cursor: string | null } }, PageResult>;

/**
 * Server-side, cursor-based pagination for a Convex paginated query with
 * previous/next. The cursor stack resets whenever the filters or page size change.
 */
export function useCursorPages<Q extends PagedQuery>(
  query: Q,
  args: Omit<FunctionArgs<Q>, "paginationOpts">,
  pageSize: number,
) {
  const key = JSON.stringify(args) + ":" + pageSize;
  const [state, setState] = useState<{ key: string; cursors: (string | null)[] }>({ key, cursors: [null] });
  const cursors = state.key === key ? state.cursors : [null];
  if (state.key !== key) setState({ key, cursors: [null] });

  // Convex cannot infer the args of a generic query reference; they are typed by the caller's Q.
  const result = useQuery(query as unknown as FunctionReference<"query">, {
    ...args,
    paginationOpts: { numItems: pageSize, cursor: cursors[cursors.length - 1] },
  }) as FunctionReturnType<Q> | undefined;

  // Keep showing the previous page while the next one loads, so the table does not flash.
  const last = useRef<FunctionReturnType<Q> | undefined>(undefined);
  if (result !== undefined) last.current = result;
  const shown = result ?? (state.key === key ? last.current : undefined);

  const pageIndex = cursors.length - 1;
  return {
    rows: (shown?.page ?? []) as FunctionReturnType<Q>["page"],
    loading: result === undefined,
    firstLoad: shown === undefined,
    pageIndex,
    pageSize,
    hasPrev: pageIndex > 0,
    hasNext: result !== undefined && !result.isDone,
    next: () => result && !result.isDone && setState({ key, cursors: [...cursors, result.continueCursor] }),
    prev: () => pageIndex > 0 && setState({ key, cursors: cursors.slice(0, -1) }),
  };
}
