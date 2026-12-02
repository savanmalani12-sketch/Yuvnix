import { CircleAlert, Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Building2,
  Car,
  Check,
  ChevronDown,
  LockKeyhole,
  MapPin,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Users,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { PageContainer } from '@/components/layout/PageContainer';
import { CreateCartModal } from '@/components/carts/CreateCartModal';
import { SuggestionsComposer } from '@/components/residences/SuggestionsComposer';
import { useCartClock } from '@/components/carts/cartUtils';
import { ResidenceFeedCard } from '@/components/residences/ResidenceFeedCard';
import { RepliesDialog } from '@/components/residences/RepliesDialog';
import {
  residenceNames,
  useMemberships,
  useResidences,
} from '@/components/residences/residenceData';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/services/supabase';
import type { ResidenceFeedEntry } from '@/types/residenceFeed';

const filters = ['All', 'Carts', 'Rides', 'Posts'] as const;
type Filter = (typeof filters)[number];
type Sort = 'Active' | 'Closing soon' | 'Top' | 'New';

function BuildingFeed({ id, userId }: { id: string; userId: string }) {
  const now = useCartClock();
  const [filter, setFilter] = useState<Filter>('All');
  const [sort, setSort] = useState<Sort>('Active');
  const [thread, setThread] = useState<ResidenceFeedEntry | null>(null);
  const [posted, setPosted] = useState(false);
  const feed = useInfiniteQuery({
    queryKey: ['residence-feed', userId, id, filter, sort],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let request = supabase.from('residence_feed').select('*').eq('community_id', id);
      if (filter === 'Carts') request = request.eq('kind', 'cart');
      if (filter === 'Rides') request = request.eq('kind', 'ride');
      if (filter === 'Posts') request = request.in('kind', ['ask', 'suggestion', 'notice']);
      if (sort === 'Closing soon')
        request = request
          .eq('status', 'open')
          .gt('deadline', new Date().toISOString())
          .order('deadline');
      if (sort === 'Top') request = request.order('votes', { ascending: false });
      if (sort === 'Active') request = request.order('active_at', { ascending: false });
      const { data, error } = await request
        .order('created_at', { ascending: false })
        .order('id')
        .range(pageParam, pageParam + 19);
      if (error) throw error;
      return data;
    },
    getNextPageParam: (rows, pages) => (rows.length === 20 ? pages.length * 20 : undefined),
    refetchInterval: 20000,
  });
  const entries = feed.data?.pages.flat() ?? [];
  return (
    <section aria-label="Residence feed" className="min-w-0 space-y-4">
      <SuggestionsComposer
        residenceId={id}
        onPosted={() => {
          setFilter('All');
          setSort('New');
          setPosted(true);
        }}
      />
      {posted && (
        <p role="status" className="flex items-center gap-1.5 text-sm text-foreground">
          <Check className="size-4 text-success" />
          Your post is published.
        </p>
      )}
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-x-1 border-b px-3 sm:px-4">
          <div aria-label="Feed category" className="flex flex-wrap">
            {filters.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className="min-h-12 border-b-2 border-transparent px-2 text-sm font-medium text-muted-foreground hover:text-foreground aria-pressed:border-border-strong aria-pressed:text-foreground sm:px-3"
              >
                {value}
              </button>
            ))}
          </div>
          <label className="relative inline-flex items-center">
            <span className="sr-only">Sort residence feed</span>
            <select
              className="min-h-11 appearance-none bg-card pl-2 pr-6 text-xs font-medium"
              value={sort}
              onChange={(event) => setSort(event.target.value as Sort)}
            >
              {['Active', 'Closing soon', 'Top', 'New'].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-1 size-3.5" />
          </label>
        </div>
        {feed.isLoading && (
          <div aria-busy="true" aria-label="Loading posts" className="space-y-4 px-5 py-8">
            <div className="h-3 w-1/4 rounded bg-muted" />
            <div className="h-4 w-2/3 rounded bg-muted" />
          </div>
        )}
        {feed.isError && (
          <div role="alert" className="space-y-2 p-5">
            <CircleAlert
              aria-hidden="true"
              size={15}
              className="mr-1 inline-block align-text-bottom"
            />
            <p className="text-sm">The building feed couldn’t load.</p>
            <Button variant="outline" onClick={() => feed.refetch()}>
              Try again
            </Button>
          </div>
        )}
        {feed.isSuccess && entries.length === 0 && (
          <div className="p-6 sm:p-8">
            <h3 className="font-semibold">
              {sort === 'Closing soon' ? 'Nothing is closing soon' : 'No posts here yet'}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {filter === 'Posts' || filter === 'All'
                ? 'Share a suggestion or ask your neighbours a question.'
                : 'New posts will appear here when a resident starts one.'}
            </p>
          </div>
        )}
        <div className="divide-y">
          {entries.map((entry) => (
            <ResidenceFeedCard
              key={entry.id}
              now={now}
              entry={entry}
              userId={userId}
              onReplies={() => setThread(entry)}
            />
          ))}
        </div>
        {feed.hasNextPage && (
          <div className="border-t p-3">
            <Button
              variant="ghost"
              disabled={feed.isFetchingNextPage}
              onClick={() => feed.fetchNextPage()}
            >
              Load more posts
            </Button>
          </div>
        )}
      </div>
      {thread && <RepliesDialog entry={thread} userId={userId} onClose={() => setThread(null)} />}
    </section>
  );
}

export function ResidenceHubPage() {
  const { id: routeId } = useParams();
  const directory = useResidences();
  const { memberships, change } = useMemberships();
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [checking, setChecking] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const residence = directory.data?.find((row) => row.id === routeId || row.slug === routeId);
  const id = residence?.id ?? '';
  const joined = !!user && !!id && !!memberships.data?.includes(id);
  const [infoOpen, setInfoOpen] = useState(false);
  useEffect(() => {
    if (residence) document.title = residence.name + ' | Yuvnix';
  }, [residence]);
  const gates = useQuery({
    queryKey: ['residence-gates', user?.id, id],
    enabled: joined,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('community_pickup_points')
        .select('delivery_pickup_point,taxi_pickup_point,gate_instructions')
        .eq('community_id', id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const loading = directory.isLoading || isLoading || (!!user && memberships.isLoading);
  const back = (
    <Link
      to="/communities"
      className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-primary"
    >
      <ArrowLeft className="size-4" />
      Residences
    </Link>
  );
  if (loading)
    return (
      <PageContainer>
        {back}
        <p role="status">
          <Info aria-hidden="true" size={15} className="mr-1 inline-block align-text-bottom" />{' '}
          Loading residence…
        </p>
      </PageContainer>
    );
  if (directory.isError || memberships.isError)
    return (
      <PageContainer>
        {back}
        <p role="alert">
          <CircleAlert
            aria-hidden="true"
            size={15}
            className="mr-1 inline-block align-text-bottom"
          />{' '}
          The residence couldn’t load.
        </p>
        <Button
          variant="link"
          onClick={() => {
            directory.refetch();
            if (user) memberships.refetch();
          }}
        >
          Try again
        </Button>
      </PageContainer>
    );
  if (!residence)
    return (
      <PageContainer>
        {back}
        <h1 className="text-2xl font-semibold">Residence unavailable</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Choose a verified building from the directory.
        </p>
      </PageContainer>
    );

  return (
    <PageContainer>
      {back}
      <div className="lg:sticky top-16 z-10 mb-2 lg:mb-5 flex flex-wrap items-center justify-between gap-3 border-b bg-background py-3">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">
            {residence.name}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="font-mono">h/{residence.slug}</span>
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" />
              {residence.active_member_count} residents
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            disabled={change.isPending}
            onClick={() => {
              if (joined) setCartOpen(true);
              else if (!user) change.mutate({ id, join: true });
              else {
                change.reset();
                setChecking(id);
              }
            }}
          >
            {joined ? <Plus className="mr-2 size-4" /> : <Building2 className="mr-2 size-4" />}
            {joined
              ? 'Start a cart'
              : change.isPending
                ? 'Joining…'
                : user
                  ? 'Join residence'
                  : 'Sign in to join'}
          </Button>
        </div>
      </div>
      {user && !joined && checking === id && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !change.isPending) {
              setChecking(null);
              change.reset();
            }
          }}
        >
          <DialogContent className="max-w-sm">
            <DialogHeader className="pr-7 text-left">
              <DialogTitle>Join {residence.name}</DialogTitle>
              <DialogDescription>
                Stand within 60 m of the main gate to join. We’ll check your location once. Your
                coordinates won’t be saved.
              </DialogDescription>
            </DialogHeader>
            {residence.latitude == null || residence.longitude == null ? (
              <p role="status" className="text-sm">
                This residence needs a gate pin before you can join.
              </p>
            ) : (
              <>
                {change.isError && (
                  <p role="alert" className="text-sm text-destructive">
                    {change.error.message}
                  </p>
                )}
                <Button
                  disabled={change.isPending}
                  onClick={() =>
                    change.mutate({ id, join: true }, { onSuccess: () => setChecking(null) })
                  }
                >
                  <MapPin size={16} className="mr-2" />
                  {change.isPending
                    ? 'Checking location…'
                    : change.isError
                      ? 'Try again'
                      : 'Check my location'}
                </Button>
              </>
            )}
          </DialogContent>
        </Dialog>
      )}
      {change.isError && checking !== id && (
        <p
          role="alert"
          className="mb-4 rounded-lg border border-destructive/30 p-3 text-sm text-destructive"
        >
          <CircleAlert
            aria-hidden="true"
            size={15}
            className="mr-1 inline-block align-text-bottom"
          />
          {change.error instanceof Error
            ? change.error.message
            : 'Your membership couldn’t be updated. Try again.'}
        </p>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <aside className="rounded-xl border bg-card px-4 lg:p-5 lg:col-start-2 lg:row-start-1">
          <button
            className="flex min-h-11 w-full items-center justify-between text-sm font-medium lg:hidden"
            aria-controls="residence-details"
            aria-expanded={infoOpen}
            onClick={() => setInfoOpen(!infoOpen)}
          >
            Residence details and gate pickups{' '}
            <span aria-hidden="true">{infoOpen ? '−' : '+'}</span>
          </button>
          <div
            id="residence-details"
            className={(infoOpen ? 'block' : 'hidden') + ' pb-4 lg:block lg:pb-0'}
          >
            <h2 className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="size-4 text-foreground" />
              About this residence
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {residence.description ||
                residenceNames[residence.type] + ' in ' + residence.city + '.'}
            </p>
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs">
              <MapPin className="size-3.5" />
              {[residence.general_area, residence.city].filter(Boolean).join(', ')}
            </p>
            <div className="mt-4 space-y-2 border-t pt-4">
              <h2 className="text-sm font-semibold">Gate pickups</h2>
              {!joined ? (
                <p className="flex items-start gap-2 text-sm text-muted-foreground">
                  <LockKeyhole className="mt-0.5 size-4 shrink-0" />
                  The delivery desk and cab pickup point are visible to residence members.
                </p>
              ) : gates.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading pickup points…</p>
              ) : gates.isError ? (
                <p role="alert" className="text-sm">
                  <CircleAlert
                    aria-hidden="true"
                    size={15}
                    className="mr-1 inline-block align-text-bottom"
                  />
                  Pickup points couldn’t load.{' '}
                  <button
                    className="min-h-11 text-primary underline"
                    onClick={() => gates.refetch()}
                  >
                    Retry
                  </button>
                </p>
              ) : gates.data ? (
                <dl className="space-y-3 text-sm">
                  {[
                    {
                      Icon: ShoppingBag,
                      label: 'Delivery',
                      point: gates.data.delivery_pickup_point,
                    },
                    { Icon: Car, label: 'Cab pickup', point: gates.data.taxi_pickup_point },
                  ].map(({ Icon, label, point }) => {
                    return (
                      <div key={label}>
                        <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Icon className="size-3.5" />
                          {label}
                        </dt>
                        <dd className="mt-1">{point}</dd>
                      </div>
                    );
                  })}
                  {gates.data.gate_instructions && (
                    <div>
                      <dt className="text-xs text-muted-foreground">Gate instructions</dt>
                      <dd>{gates.data.gate_instructions}</dd>
                    </div>
                  )}
                </dl>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Pickup instructions haven’t been added yet.
                </p>
              )}
            </div>
            {joined && (
              <Button
                variant="outline"
                className="mt-4"
                disabled={change.isPending}
                onClick={() => {
                  if (
                    window.confirm(
                      'Leave ' +
                        residence.name +
                        '? You will lose access to the feed and gate details. To rejoin, check your location at the gate again.'
                    )
                  )
                    change.mutate({ id, join: false });
                }}
              >
                Leave residence
              </Button>
            )}
          </div>
        </aside>
        {joined && user ? (
          <BuildingFeed key={id + user.id} id={id} userId={user.id} />
        ) : (
          <section className="rounded-xl border bg-card p-6 sm:p-8">
            <LockKeyhole className="mb-3 size-5 text-muted-foreground" />
            <h2 className="text-xl font-semibold">The residents’ feed</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Join this residence to see grocery carts, cab shares and posts from your neighbours.
            </p>
          </section>
        )}
      </div>
      {joined && (
        <CreateCartModal
          isOpen={cartOpen}
          onClose={() => setCartOpen(false)}
          userCommunities={[residence]}
          defaultCommunityId={id}
          onCartCreated={(cartId) => {
            client.invalidateQueries({ queryKey: ['residence-feed'] });
            navigate('/carts?cart=' + cartId);
          }}
        />
      )}
    </PageContainer>
  );
}
