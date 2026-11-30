import { CircleAlert, Info, Clock, MapPin, Trash2 } from 'lucide-react';
import { CartDeadline } from './CartDeadline';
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
import { formatDateTime } from '@/utils/formatters';
import { cartMoney, FreeDeliveryProgress } from './FreeDeliveryProgress';
import { cartError, joinCart, useCartClock } from './cartUtils';

interface Props {
  cartId: string | null;
  isOpen: boolean;
  onClose: () => void;
}
type Edit =
  | { type: 'add' }
  | { type: 'remove'; itemId: string }
  | { type: 'advance'; status: 'locked' | 'ordered' | 'completed' };

export function CartItemsModal({ cartId, isOpen, onClose }: Props) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {isOpen && cartId && <CartDetails key={cartId} id={cartId} />}
    </Dialog>
  );
}

function CartDetails({ id }: { id: string }) {
  const { user } = useAuth();
  const client = useQueryClient();
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [price, setPrice] = useState('');
  const [notes, setNotes] = useState('');
  const now = useCartClock();
  const userId = user?.id;
  const {
    data: cart,
    error,
    isPending,
    refetch,
  } = useQuery({
    queryKey: ['group_cart_detail', id, userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('group_carts')
        .select(
          'id,title,store_name,lock_at,status,pickup_instructions,target_amount,total_estimated_amount,created_by_user_id, cart_items(id,item_name,quantity,unit_price_estimate,notes,added_by_user_id,created_at,added_by:profiles!added_by_user_id(username))'
        )
        .eq('id', id)
        .order('created_at', { referencedTable: 'cart_items' })
        .single();
      if (error) throw error;
      return data;
    },
    refetchInterval: 20000,
  });

  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel('cart-detail-' + id)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'group_carts', filter: 'id=eq.' + id },
        () => {
          void client.invalidateQueries({ queryKey: ['group_cart_detail', id] });
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id, userId, client]);

  const edit = useMutation({
    mutationFn: async (action: Edit) => {
      if (!userId || !cart) throw new Error('Sign in and reopen the cart.');
      if (action.type === 'add') {
        if (!name.trim()) throw new Error('Enter an item name.');
        await joinCart(id, userId);
        const { error } = await supabase.from('cart_items').insert({
          added_by_user_id: userId,
          cart_id: id,
          item_name: name.trim(),
          quantity: Number(quantity),
          unit_price_estimate: price === '' ? null : Number(price),
          notes: notes.trim() || null,
        });
        if (error) throw error;
      } else if (action.type === 'remove') {
        const { error } = await supabase
          .from('cart_items')
          .delete()
          .eq('id', action.itemId)
          .eq('cart_id', id)
          .select('id')
          .single();
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('group_carts')
          .update({ status: action.status })
          .eq('id', id)
          .eq('status', cart.status)
          .eq('created_by_user_id', userId)
          .select('id')
          .single();
        if (error) throw error;
      }
    },
    onSuccess: (_result, action) => {
      if (action.type === 'add') {
        setName('');
        setQuantity('1');
        setPrice('');
        setNotes('');
      }
      void client.invalidateQueries({ queryKey: ['group_cart_detail', id] });
      void client.invalidateQueries({ queryKey: ['group_carts'] });
      void client.invalidateQueries({ queryKey: ['residence-feed'] });
    },
    onError: () => {
      void refetch();
    },
  });
  const editable = cart?.status === 'open' && Date.parse(cart.lock_at) > now;
  const isHost = Boolean(cart && userId === cart.created_by_user_id);
  const nextStep =
    cart?.status === 'open' && editable
      ? ({ status: 'locked', label: 'Lock cart' } as const)
      : cart?.status === 'locked' || cart?.status === 'open'
        ? ({ status: 'ordered', label: 'Mark ordered' } as const)
        : cart?.status === 'ordered'
          ? ({ status: 'completed', label: 'Mark delivered' } as const)
          : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!edit.isPending) edit.mutate({ type: 'add' });
  }

  return (
    <DialogContent className="flex max-h-[85dvh] max-w-lg flex-col overflow-auto bg-card p-5">
      <DialogHeader className="pr-10 text-left">
        <DialogTitle>{cart?.title || 'Cart details'}</DialogTitle>
        <DialogDescription>
          {cart ? (
            <>
              {cart.store_name} ·{' '}
              <CartDeadline status={cart.status} deadline={cart.lock_at} now={now} />
            </>
          ) : (
            'Items and pickup details for your order.'
          )}
        </DialogDescription>
      </DialogHeader>
      {error ? (
        <div role="alert" className="space-y-2 text-sm">
          <CircleAlert
            aria-hidden="true"
            size={15}
            className="mr-1 inline-block align-text-bottom"
          />
          <p>This cart could not be opened. Check your residence membership or try again.</p>
          <Button variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : isPending ? (
        <p role="status" className="p-4 text-sm text-muted-foreground">
          <Info aria-hidden="true" size={15} className="mr-1 inline-block align-text-bottom" />
          Loading items…
        </p>
      ) : (
        cart && (
          <>
            <FreeDeliveryProgress total={cart.total_estimated_amount} target={cart.target_amount} />
            <div className="space-y-1.5 border-y py-3 text-xs text-muted-foreground">
              <p className="flex items-center gap-2">
                <Clock className="size-4 shrink-0" />
                Item deadline · {formatDateTime(cart.lock_at)}
              </p>
              {cart.pickup_instructions && (
                <p className="flex items-center gap-2">
                  <MapPin className="size-4 shrink-0" />
                  {cart.pickup_instructions}
                </p>
              )}
            </div>
            {isHost && nextStep && (
              <div className="flex items-center justify-between border-t pt-3">
                <span className="text-xs text-muted-foreground">Host controls</span>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (
                      nextStep.status !== 'locked' ||
                      window.confirm(
                        'Stop accepting items for “' +
                          cart.title +
                          '”? Residents will no longer be able to add or edit items.'
                      )
                    )
                      edit.mutate({ type: 'advance', status: nextStep.status });
                  }}
                  disabled={edit.isPending}
                >
                  {nextStep.label}
                </Button>
              </div>
            )}
            <section aria-label="Cart items">
              <h3 className="text-sm font-semibold">
                Items{' '}
                <span className="font-mono text-muted-foreground">{cart.cart_items.length}</span>
              </h3>
              {cart.cart_items.length === 0 && (
                <p className="py-3 text-sm text-muted-foreground">The item list is empty.</p>
              )}
              <ul className="divide-y">
                {cart.cart_items.map((item) => (
                  <li key={item.id} className="flex items-center gap-2 py-2.5">
                    <span className="rounded-md bg-muted px-1.5 py-1 font-mono text-xs tabular-nums">
                      {item.quantity}×
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-semibold">{item.item_name}</p>
                      <p className="break-words text-xs text-muted-foreground">
                        <span className="font-mono font-semibold text-foreground">
                          @{item.added_by?.username?.replace(/^@/, '') || 'resident'}
                        </span>
                        {item.notes && ' · ' + item.notes}
                      </p>
                    </div>
                    <span className="font-mono text-sm tabular-nums">
                      {item.unit_price_estimate !== null
                        ? cartMoney(item.quantity * item.unit_price_estimate)
                        : '—'}
                    </span>
                    {editable && (item.added_by_user_id === userId || isHost) && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={'Remove ' + item.item_name}
                        disabled={edit.isPending}
                        onClick={() => edit.mutate({ type: 'remove', itemId: item.id })}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
            {edit.error && (
              <p role="alert" className="text-sm text-destructive">
                <CircleAlert
                  aria-hidden="true"
                  size={15}
                  className="mr-1 inline-block align-text-bottom"
                />
                {cartError(edit.error, 'The cart could not be updated. Try again.')}
              </p>
            )}
            {editable && (
              <form onSubmit={submit} className="space-y-3 border-t pt-4">
                <h3 className="text-sm font-semibold">Add an item</h3>
                <label className="block space-y-1 text-xs">
                  Item name
                  <Input
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Milk, 500 ml"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-xs">
                    Quantity
                    <Input
                      type="number"
                      required
                      min="1"
                      max="99"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    Estimated ₹ each
                    <Input
                      type="number"
                      min="0"
                      max="999999"
                      step="0.01"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                    />
                  </label>
                </div>
                <Input
                  aria-label="Item note"
                  maxLength={400}
                  placeholder="Brand or substitution (optional)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
                <Button disabled={edit.isPending} type="submit" className="w-full">
                  Add item
                </Button>
              </form>
            )}
          </>
        )
      )}
    </DialogContent>
  );
}
