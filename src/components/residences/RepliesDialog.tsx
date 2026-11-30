import { CircleAlert, Info, CornerDownRight, X } from 'lucide-react';
import { useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { supabase } from '@/services/supabase';
import { displayHandle, relativeTime } from './residenceData';
import type { ResidenceFeedEntry } from '@/types/residenceFeed';

export function RepliesDialog({
  entry,
  userId,
  onClose,
}: {
  entry: ResidenceFeedEntry;
  userId: string;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const [body, setBody] = useState('');
  const [parent, setParent] = useState<{ id: string; handle: string } | null>(null);
  const key = ['residence-replies', userId, entry.community_id, entry.id];
  const replies = useInfiniteQuery({
    queryKey: key,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase
        .from('residence_replies')
        .select('id,body,parent_id,created_at,profiles(username)')
        .eq('post_id', entry.id)
        .order('created_at')
        .order('id')
        .range(pageParam, pageParam + 49);
      if (error) throw error;
      return data;
    },
    getNextPageParam: (rows, pages) => (rows.length === 50 ? pages.length * 50 : undefined),
    refetchInterval: 15000,
  });
  const send = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('residence_replies')
        .insert({ post_id: entry.id, parent_id: parent?.id ?? null, body: body.trim() });
      if (error) throw error;
    },
    onSuccess: async () => {
      setBody('');
      setParent(null);
      await Promise.all([
        client.invalidateQueries({ queryKey: key }),
        client.invalidateQueries({ queryKey: ['residence-feed', userId, entry.community_id] }),
      ]);
    },
  });
  const rows = replies.data?.pages.flat() ?? [];
  const byParent = new Map<string | null, typeof rows>();
  rows.forEach((row) => {
    const siblings = byParent.get(row.parent_id) ?? [];
    siblings.push(row);
    byParent.set(row.parent_id, siblings);
  });
  // Iterative traversal keeps deeply nested conversations readable on small screens.
  const pending = (byParent.get(null) ?? []).map((row) => ({ row, depth: 0 })).reverse();
  const thread: typeof pending = [];
  while (pending.length) {
    const item = pending.pop()!;
    thread.push(item);
    const children = byParent.get(item.row.id) ?? [];
    for (let index = children.length - 1; index >= 0; index--)
      pending.push({ row: children[index], depth: item.depth + 1 });
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="dialog-sections flex h-[min(560px,85dvh)] flex-col gap-0 overflow-hidden p-0">
        <header className="shrink-0 border-b p-4 pr-14">
          <DialogTitle>Replies</DialogTitle>
          <DialogDescription className="mt-1 line-clamp-2 break-words">{entry.title}</DialogDescription>
        </header>
        <div className="dialog-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
          {entry.body && (
            <p className="mb-4 whitespace-pre-wrap break-words border-b pb-3 text-sm">
              {entry.body}
            </p>
          )}
          {replies.isLoading && (
            <p role="status" className="text-sm text-muted-foreground">
              <Info aria-hidden="true" size={15} className="mr-1 inline-block align-text-bottom" />
              Loading replies…
            </p>
          )}
          {replies.isError && (
            <div role="alert" className="text-sm text-destructive">
              <CircleAlert
                aria-hidden="true"
                size={15}
                className="mr-1 inline-block align-text-bottom"
              />
              Replies couldn’t load.{' '}
              <button className="min-h-11 underline" onClick={() => replies.refetch()}>
                Try again
              </button>
            </div>
          )}
          {replies.isSuccess && !rows.length && (
            <p className="text-sm text-muted-foreground">Be the first to reply.</p>
          )}
          {thread.map(({ row, depth }) => (
            <article
              key={row.id}
              style={{ marginInlineStart: Math.min(depth, 3) * 12 }}
              className={'mb-3 text-sm ' + (depth ? 'border-l pl-3' : '')}
            >
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="font-mono font-semibold text-foreground">
                  {displayHandle(row.profiles?.username)}
                </span>
                <time dateTime={row.created_at}>{relativeTime(row.created_at)}</time>
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words">{row.body}</p>
              <button
                className="inline-flex min-h-11 items-center gap-1 text-xs text-primary"
                disabled={send.isPending}
                onClick={() => {
                  setParent({ id: row.id, handle: displayHandle(row.profiles?.username) });
                  document.getElementById('new-feed-reply')?.focus();
                }}
              >
                <CornerDownRight className="size-3.5" />
                Reply
              </button>
            </article>
          ))}
          {replies.hasNextPage && (
            <Button
              variant="ghost"
              disabled={replies.isFetchingNextPage}
              onClick={() => replies.fetchNextPage()}
            >
              More replies
            </Button>
          )}
        </div>
        <form
          className="shrink-0 space-y-2 border-t bg-background p-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (body.trim() && !send.isPending) send.mutate();
          }}
        >
          {parent && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              Replying to {parent.handle}
              <button
                type="button"
                aria-label="Cancel reply to resident"
                className="grid size-11 place-items-center"
                onClick={() => setParent(null)}
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}
          <div className="flex items-end gap-2">
            <textarea
              id="new-feed-reply"
              aria-label="Your reply"
              placeholder="Write a reply"
              rows={1}
              maxLength={1200}
              disabled={send.isPending}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              className="min-h-11 min-w-0 flex-1 resize-none rounded-lg border bg-background px-3 py-2 text-sm"
            />
            <Button type="submit" disabled={!body.trim() || send.isPending}>
              {send.isPending ? 'Sending…' : 'Send'}
            </Button>
          </div>
          {send.isError && (
            <p role="alert" className="text-sm text-destructive">
              <CircleAlert
                aria-hidden="true"
                size={15}
                className="mr-1 inline-block align-text-bottom"
              />
              Your reply couldn’t be saved. Try again.
            </p>
          )}
          {send.isSuccess && (
            <p role="status" className="sr-only">
              Reply posted.
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
