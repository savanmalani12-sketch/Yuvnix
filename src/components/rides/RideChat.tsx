import { CircleAlert, Info, Send } from 'lucide-react';
import { useChatHistory } from '@/hooks/useChatHistory';
import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/services/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { handle, readableError } from './rideData';

export function RideChat({ rideId, userId }: { rideId: string; userId: string }) {
  const client = useQueryClient();
  const [draft, setDraft] = useState('');
  const queryKey = ['ride-chat', userId, rideId];
  const messages = useChatHistory(queryKey, true, 5000, async (before, limit) => {
    let request = supabase
      .from('ride_messages')
      .select('id, created_at, message_text, sender:profiles(username)')
      .eq('ride_id', rideId);
    if (before)
      request = request.or(
        'created_at.lt.' +
          before.created_at +
          ',and(created_at.eq.' +
          before.created_at +
          ',id.lt.' +
          before.id +
          ')'
      );
    const { data, error } = await request
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data;
  });
  useEffect(() => {
    const channel = supabase
      .channel('ride-chat-' + rideId)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'ride_messages',
          filter: 'ride_id=eq.' + rideId,
        },
        () => {
          void client.invalidateQueries({ queryKey: ['ride-chat', userId, rideId] });
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [rideId, userId, client]);
  const send = useMutation({
    mutationFn: async (message: string) => {
      const { error } = await supabase
        .from('ride_messages')
        .insert({ ride_id: rideId, sender_id: userId, message_text: message });
      if (error) throw error;
    },
    onSuccess: () => {
      setDraft('');
      messages.follow.current = true;
      void client.invalidateQueries({ queryKey });
    },
  });
  return (
    <section aria-label="Ride chat" className="dialog-form flex min-h-0 flex-1 flex-col">
      <div
        ref={messages.list}
        onScroll={messages.onScroll}
        role="log"
        aria-label="Messages"
        className="dialog-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain border-y py-3"
      >
        {messages.hasNextPage && (
          <Button variant="ghost" disabled={messages.isFetching} onClick={messages.loadEarlier}>
            {messages.isFetchingNextPage ? 'Loading…' : 'Load earlier messages'}
          </Button>
        )}
        {messages.isLoading && (
          <p role="status">
            <Info aria-hidden="true" size={15} className="mr-1 inline-block align-text-bottom" />{' '}
            Loading messages…
          </p>
        )}
        {messages.isError && (
          <p role="alert">
            <CircleAlert
              aria-hidden="true"
              size={15}
              className="mr-1 inline-block align-text-bottom"
            />
            Messages could not load.{' '}
            <button className="text-primary underline" onClick={() => messages.refetch()}>
              Retry
            </button>
          </p>
        )}
        {messages.messages?.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Confirm your curb or share an arrival time with the group.
          </p>
        )}
        {messages.messages?.map((msg) => (
          <div data-message key={msg.id} className="mb-3">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-mono text-xs  font-semibold text-foreground">
                {handle(msg.sender?.username)}
              </span>
              <time className="text-[11px] text-muted-foreground" dateTime={msg.created_at}>
                {new Date(msg.created_at).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </time>
            </div>
            <p className="mt-1 whitespace-pre-line break-words text-sm">{msg.message_text}</p>
          </div>
        ))}
      </div>
      {send.error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          <CircleAlert
            aria-hidden="true"
            size={15}
            className="mr-1 inline-block align-text-bottom"
          />
          {readableError(send.error)}
        </p>
      )}
      <form
        className="flex shrink-0 gap-2 pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim() && !send.isPending) send.mutate(draft.trim());
        }}
      >
        <Input
          required
          aria-label="Message your ride"
          placeholder="Message your ride…"
          maxLength={2000}
          disabled={send.isPending}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <Button
          type="submit"
          size="icon"
          aria-label="Send message"
          disabled={!draft.trim() || send.isPending}
        >
          <Send size={16} />
        </Button>
      </form>
    </section>
  );
}
