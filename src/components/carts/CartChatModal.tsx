import { CircleAlert, Info, Send } from 'lucide-react';
import { useChatHistory } from '@/hooks/useChatHistory';
import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/services/supabase';
import { cartError, joinCart } from './cartUtils';

interface Props {
  cartId: string | null;
  cartTitle?: string;
  isOpen: boolean;
  onClose: () => void;
}
export function CartChatModal({ cartId, cartTitle, isOpen, onClose }: Props) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {isOpen && cartId && <CartChat key={cartId} id={cartId} title={cartTitle || 'Cart chat'} />}
    </Dialog>
  );
}

function CartChat({ id, title }: { id: string; title: string }) {
  const { user } = useAuth();
  const userId = user?.id;
  const cache = useQueryClient();
  const [draft, setDraft] = useState('');
  const membership = useQuery({
    queryKey: ['cart_chat_membership', id, userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cart_participants')
        .select('id')
        .eq('cart_id', id)
        .eq('user_id', userId!)
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
  });
  const join = useMutation({
    mutationFn: async () => {
      if (!userId) throw new Error('Sign in to join this cart.');
      await joinCart(id, userId);
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: ['cart_chat_membership', id, userId] }),
  });
  const thread = useChatHistory(
    ['cart_messages', id, userId],
    membership.data === true,
    20000,
    async (before, limit) => {
      let request = supabase
        .from('cart_messages')
        .select('id,sender_id,message_text,created_at,sender:profiles!sender_id(username)')
        .eq('cart_id', id);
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
    }
  );
  useEffect(() => {
    if (!membership.data) return;
    const refresh = () => {
      void cache.invalidateQueries({ queryKey: ['cart_messages', id, userId] });
    };
    const channel = supabase
      .channel('cart-chat-' + id)
      .on(
        'postgres_changes',
        { schema: 'public', table: 'cart_messages', event: 'INSERT', filter: 'cart_id=eq.' + id },
        refresh
      )
      .subscribe((state) => {
        if (state === 'SUBSCRIBED') refresh();
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [cache, membership.data, id, userId]);
  const send = useMutation({
    mutationFn: async (body: string) => {
      if (!userId) throw new Error('Sign in to send your message.');
      const { error } = await supabase
        .from('cart_messages')
        .insert({ cart_id: id, sender_id: userId, message_text: body });
      if (error) throw error;
    },
    onSuccess: () => {
      setDraft('');
      thread.follow.current = true;
      void cache.invalidateQueries({ queryKey: ['cart_messages', id, userId] });
    },
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    if (draft.trim() && !send.isPending) send.mutate(draft.trim());
  }

  return (
    <DialogContent className="dialog-sections flex h-[min(560px,85dvh)] overflow-hidden max-w-lg flex-col gap-0 bg-card p-0">
      <DialogHeader className="border-b p-5 pr-14 text-left">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>Pickup chat · Cart participants only</DialogDescription>
      </DialogHeader>
      {membership.error ? (
        <div role="alert" className="space-y-3 p-5 text-sm">
          <CircleAlert
            aria-hidden="true"
            size={15}
            className="mr-1 inline-block align-text-bottom"
          />
          <p>Could not check cart membership.</p>
          <Button variant="outline" onClick={() => membership.refetch()}>
            Retry
          </Button>
        </div>
      ) : membership.isPending ? (
        <p className="p-5 text-sm" role="status">
          <Info aria-hidden="true" size={15} className="mr-1 inline-block align-text-bottom" />
          Checking membership…
        </p>
      ) : !membership.data ? (
        <div className="m-auto max-w-xs space-y-4 p-5 text-center text-sm">
          <h3 className="font-semibold">Join the cart to chat</h3>
          <p className="text-muted-foreground">
            Members can coordinate substitutions and gate pickup here. Join before the cart locks.
          </p>
          <Button disabled={join.isPending} onClick={() => join.mutate()}>
            Join cart
          </Button>
          {join.error && (
            <p role="alert" className="text-destructive">
              <CircleAlert
                aria-hidden="true"
                size={15}
                className="mr-1 inline-block align-text-bottom"
              />
              {cartError(join.error, 'This cart may have locked.')}
            </p>
          )}
        </div>
      ) : (
        <>
          <div
            ref={thread.list}
            role="log"
            aria-label="Cart messages"
            className="dialog-scroll min-h-0 flex-1 overscroll-contain space-y-4 overflow-y-auto p-5"
            onScroll={thread.onScroll}
          >
            {thread.isFetchNextPageError && (
              <p role="alert">
                <CircleAlert
                  aria-hidden="true"
                  size={15}
                  className="mr-1 inline-block align-text-bottom"
                />{' '}
                Earlier messages couldn’t load. Try again.
              </p>
            )}
            {thread.hasNextPage && (
              <Button variant="ghost" disabled={thread.isFetching} onClick={thread.loadEarlier}>
                {thread.isFetchingNextPage ? 'Loading…' : 'Load earlier messages'}
              </Button>
            )}
            {thread.error && !thread.messages?.length ? (
              <div role="alert" className="space-y-2 text-sm">
                <CircleAlert
                  aria-hidden="true"
                  size={15}
                  className="mr-1 inline-block align-text-bottom"
                />
                <p>Messages could not be loaded.</p>
                <Button variant="outline" onClick={() => thread.refetch()}>
                  Retry
                </Button>
              </div>
            ) : thread.isPending ? (
              <p role="status" className="text-sm text-muted-foreground">
                <Info
                  aria-hidden="true"
                  size={15}
                  className="mr-1 inline-block align-text-bottom"
                />
                Loading messages…
              </p>
            ) : !thread.messages?.length ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No messages yet. Share a pickup time or ask about an item.
              </p>
            ) : (
              thread.messages.map((msg) => (
                <div
                  data-message
                  key={msg.id}
                  className={`flex flex-col gap-1 ${msg.sender_id === userId ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex gap-2 text-xs text-muted-foreground">
                    <span className="font-mono font-semibold text-foreground">
                      @{msg.sender?.username?.replace(/^@/, '') || 'resident'}
                    </span>
                    <time dateTime={msg.created_at}>
                      {new Date(msg.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </time>
                  </div>
                  <p
                    className={`max-w-[88%] whitespace-pre-wrap break-words rounded-lg px-3 py-2 text-sm ${msg.sender_id === userId ? 'bg-muted' : 'bg-muted'}`}
                  >
                    {msg.message_text}
                  </p>
                </div>
              ))
            )}
          </div>
          <form onSubmit={submit} className="shrink-0 space-y-2 border-t bg-card p-3">
            {send.error && (
              <p role="alert" className="text-sm text-destructive">
                <CircleAlert
                  aria-hidden="true"
                  size={15}
                  className="mr-1 inline-block align-text-bottom"
                />
                {cartError(send.error, 'Your message could not be sent.')}
              </p>
            )}
            <div className="flex gap-2">
              <Input
                aria-label="Message"
                placeholder="Message the cart…"
                value={draft}
                maxLength={2000}
                disabled={send.isPending}
                onChange={(e) => setDraft(e.target.value)}
              />
              <Button
                type="submit"
                size="icon"
                disabled={!draft.trim() || send.isPending}
                aria-label="Send message"
              >
                <Send className="size-4" />
              </Button>
            </div>
          </form>
        </>
      )}
    </DialogContent>
  );
}
