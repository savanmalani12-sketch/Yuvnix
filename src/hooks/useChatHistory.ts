import { useLayoutEffect, useRef } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';

type Cursor = { created_at: string; id: string };
const pageSize = 100;

export function useChatHistory<T extends Cursor>(
  queryKey: (string | undefined)[],
  enabled: boolean,
  interval: number,
  load: (before: Cursor | null, limit: number) => Promise<T[]>
) {
  const history = useInfiniteQuery({
    queryKey,
    enabled,
    initialPageParam: null as Cursor | null,
    queryFn: ({ pageParam }) => load(pageParam, pageSize + 1),
    getNextPageParam: (rows) => (rows.length > pageSize ? rows[pageSize - 1] : undefined),
    staleTime: 0,
    gcTime: 0,
    refetchInterval: interval,
  });
  const messages = history.data?.pages.flatMap((page) => page.slice(0, pageSize)).reverse();
  const list = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const anchor = useRef<{ node: HTMLElement; offset: number } | null>(null);

  function loadEarlier() {
    if (history.isFetching) return;
    const node = list.current?.querySelector<HTMLElement>('[data-message]');
    if (node) anchor.current = { node, offset: node.getBoundingClientRect().top };
    follow.current = false;
    void history.fetchNextPage();
  }

  useLayoutEffect(() => {
    const log = list.current;
    if (!log) return;
    if (anchor.current && !history.isFetchingNextPage) {
      const { node, offset } = anchor.current;
      if (node.isConnected) log.scrollTop += node.getBoundingClientRect().top - offset;
      anchor.current = null;
    } else if (follow.current) {
      log.scrollTop = log.scrollHeight;
    }
  }, [messages?.at(-1)?.id, messages?.[0]?.id, history.isFetchingNextPage]);

  function onScroll() {
    const log = list.current;
    if (log) follow.current = log.scrollHeight - log.scrollTop - log.clientHeight < 48;
  }
  return { ...history, messages, list, follow, onScroll, loadEarlier };
}
