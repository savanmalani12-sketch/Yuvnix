import {
  CircleAlert,
  Info,
  ArrowRight,
  MapPin,
  MessageSquare,
  Plus,
  ShoppingBag,
} from 'lucide-react';
import { CartDeadline } from '@/components/carts/CartDeadline';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PageContainer } from '@/components/layout/PageContainer';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/services/supabase';
import { FreeDeliveryProgress } from '@/components/carts/FreeDeliveryProgress';
import { cartError, useCartClock } from '@/components/carts/cartUtils';
import { CreateCartModal } from '@/components/carts/CreateCartModal';
import { CartItemsModal } from '@/components/carts/CartItemsModal';
import { CartChatModal } from '@/components/carts/CartChatModal';

const sections = ['Open', 'Past', 'All'] as const;
type Section = (typeof sections)[number];

export function CartsPage() {
  const auth = useAuth();
  const userId = auth.user?.id;
  const cache = useQueryClient();
  const [params, setParams] = useSearchParams();
  const cartId = params.get('cart');
  const [create, setCreate] = useState(false);
  const [chat, setChat] = useState<{ id: string; title: string } | null>(null);
  const [section, setSection] = useState<Section>('Open');
  const [signInError, setSignInError] = useState('');
  const now = useCartClock();

  const memberships = useQuery({
    queryKey: ['my_active_communities', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('community_memberships')
        .select('community:communities!community_id(id,name,general_area)')
        .eq('user_id', userId!)
        .eq('is_active', true);
      if (error) throw error;
      return data.flatMap((row) => (row.community ? [row.community] : []));
    },
  });
  const carts = useQuery({
    queryKey: ['group_carts', userId],
    enabled: Boolean(userId),
    refetchInterval: 30000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('group_carts')
        .select(
          'id,title,store_name,status,lock_at,target_amount,total_estimated_amount,community:communities(name),cart_items(count)'
        )
        .order('lock_at', { ascending: true });
      if (error) throw error;
      return data;
    },
  });
  const filtered = (carts.data || []).filter((cart) => {
    const open = cart.status === 'open' && Date.parse(cart.lock_at) > now;
    return section === 'All' || (section === 'Open' ? open : !open);
  });
  if (section === 'Past') filtered.reverse();
  const updateDetail = (id?: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (id) next.set('cart', id);
        else next.delete('cart');
        return next;
      },
      { preventScrollReset: true }
    );
  async function signIn() {
    try {
      setSignInError('');
      await auth.signInWithGoogle();
    } catch (error) {
      setSignInError(cartError(error, 'Sign-in could not start. Try again.'));
    }
  }

  return (
    <PageContainer
      title="Group carts"
      subtitle="Pool a grocery order with your building and collect it together at the gate."
      action={
        userId && memberships.data?.length ? (
          <Button onClick={() => setCreate(true)}>
            <Plus className="mr-2 size-4" />
            Start cart
          </Button>
        ) : undefined
      }
    >
      {auth.isLoading ? (
        <ListSkeleton />
      ) : !userId ? (
        <section className="grid overflow-hidden rounded-xl border bg-card md:grid-cols-[1.1fr_1fr]">
          <div className="flex flex-col items-start justify-center p-6 sm:p-10">
            <ShoppingBag aria-hidden className="mb-5 size-7 text-foreground" />
            <h2 className="max-w-sm text-2xl font-semibold tracking-tight sm:text-3xl">
              Share the order. Save the delivery fee.
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
              Sign in to see open carts in your residence. Add your items before the cart locks and
              settle your share at pickup.
            </p>
            <Button className="mt-6" onClick={signIn}>
              Sign in with Google <ArrowRight className="ml-2 size-4" />
            </Button>
            {signInError && (
              <p className="mt-3 text-sm text-destructive" role="alert">
                <CircleAlert
                  aria-hidden="true"
                  size={15}
                  className="mr-1 inline-block align-text-bottom"
                />
                {signInError}
              </p>
            )}
          </div>
          <div className="flex items-center justify-center border-t bg-muted p-5 dark:bg-muted/40 md:border-l md:border-t-0 sm:p-9">
            <div className="w-full max-w-sm rounded-lg border bg-card p-5">
              <div className="mb-5 flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <ShoppingBag className="size-4" />
                  Example order
                </span>
                <span className="font-mono">3 items</span>
              </div>
              <p className="font-semibold">An evening grocery run</p>
              <dl className="my-4 space-y-2 border-y py-4 text-sm">
                {[
                  ['Milk', '₹55'],
                  ['Bread', '₹50'],
                  ['Biscuits', '₹40'],
                ].map(([name, price]) => (
                  <div className="flex justify-between" key={name}>
                    <dt>{name}</dt>
                    <dd className="font-mono">{price}</dd>
                  </div>
                ))}
              </dl>
              <FreeDeliveryProgress total={145} target={199} />
            </div>
          </div>
        </section>
      ) : (
        <>
          <div role="group" aria-label="Filter carts" className="mb-5 flex gap-1 border-b">
            {sections.map((s) => (
              <button
                key={s}
                aria-pressed={section === s}
                onClick={() => setSection(s)}
                className="min-h-11 border-b-2 border-transparent px-4 text-sm font-medium text-muted-foreground hover:text-foreground aria-pressed:border-border-strong aria-pressed:text-foreground"
              >
                {s}
              </button>
            ))}
          </div>
          {memberships.error && (
            <p role="alert" className="mb-4 text-sm text-destructive">
              <CircleAlert
                aria-hidden="true"
                size={15}
                className="mr-1 inline-block align-text-bottom"
              />
              Your residences could not be loaded.{' '}
              <button onClick={() => memberships.refetch()} className="min-h-11 underline">
                Retry
              </button>
            </p>
          )}
          {carts.isPending ? (
            <ListSkeleton />
          ) : carts.error ? (
            <div role="alert" className="space-y-3 rounded-xl border p-5">
              <CircleAlert
                aria-hidden="true"
                size={15}
                className="mr-1 inline-block align-text-bottom"
              />
              <p>Could not load carts for your residences.</p>
              <Button variant="outline" onClick={() => carts.refetch()}>
                Retry
              </Button>
            </div>
          ) : filtered.length ? (
            <ul className="grid gap-4 lg:grid-cols-2">
              {filtered.map((cart) => {
                const count = cart.cart_items[0]?.count || 0;
                return (
                  <li key={cart.id} className="flex min-w-0 flex-col rounded-xl border bg-card p-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 font-semibold text-muted-foreground">
                        <ShoppingBag className="size-4" />
                        {cart.store_name || 'Grocery cart'}
                      </span>
                      <CartDeadline status={cart.status} deadline={cart.lock_at} now={now} />
                    </div>
                    <h2 className="break-words text-xl font-semibold tracking-tight">
                      {cart.title}
                    </h2>
                    <p className="mb-5 mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <MapPin className="size-3.5" />
                      {cart.community?.name || 'Residence'}
                    </p>
                    <div className="mt-auto">
                      <FreeDeliveryProgress
                        total={cart.total_estimated_amount}
                        target={cart.target_amount}
                      />
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t pt-3">
                      <Button
                        variant="ghost"
                        onClick={() => setChat({ id: cart.id, title: cart.title })}
                      >
                        <MessageSquare className="mr-2 size-4" />
                        Chat
                      </Button>
                      <Button variant="outline" onClick={() => updateDetail(cart.id)}>
                        View items ({count})
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="rounded-xl border bg-card px-6 py-12 text-center">
              <ShoppingBag className="mx-auto mb-4 size-7 text-muted-foreground" />
              <h2 className="text-xl font-semibold">
                {section === 'Past'
                  ? 'No past carts'
                  : section === 'Open'
                    ? 'No open carts'
                    : 'No carts yet'}
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                {memberships.data?.length
                  ? 'Carts from your residences appear here.'
                  : 'Join your residence to pool groceries with your neighbors.'}
              </p>
              {memberships.data?.length ? (
                <Button variant="outline" className="mt-4" onClick={() => setCreate(true)}>
                  Start a cart
                </Button>
              ) : (
                <Button variant="outline" className="mt-4" asChild>
                  <Link to="/communities">Browse residences</Link>
                </Button>
              )}
            </div>
          )}
          <p className="mt-6 text-xs text-muted-foreground">
            One neighbor orders. Everyone settles their share directly by UPI or cash.
          </p>
          <CreateCartModal
            isOpen={create}
            onClose={() => setCreate(false)}
            userCommunities={memberships.data || []}
            onCartCreated={(id) => {
              void cache.invalidateQueries({ queryKey: ['group_carts'] });
              void cache.invalidateQueries({ queryKey: ['residence-feed'] });
              setSection('Open');
              updateDetail(id);
            }}
          />
          <CartItemsModal isOpen={Boolean(cartId)} cartId={cartId} onClose={() => updateDetail()} />
          <CartChatModal
            isOpen={Boolean(chat)}
            cartId={chat?.id || null}
            cartTitle={chat?.title}
            onClose={() => setChat(null)}
          />
        </>
      )}
    </PageContainer>
  );
}

function ListSkeleton() {
  return (
    <div role="status" className="space-y-3">
      Loading carts…{' '}
      <Info aria-hidden="true" size={15} className="mr-1 inline-block align-text-bottom" />
      <span className="sr-only">Loading group carts</span>
      {[0, 1].map((i) => (
        <div key={i} className="space-y-3 rounded-xl border bg-card p-5">
          <div className="h-3 w-24 rounded bg-muted" />
          <div className="h-5 w-1/2 rounded bg-muted" />
          <div className="h-2 w-full rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}
