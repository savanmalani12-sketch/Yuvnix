import { CircleAlert, Info, ArrowRight, Car, Clock3, KeyRound, MapPin, Plus } from 'lucide-react';
import { RideStatus } from '@/components/rides/RideStatus';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { PageContainer } from '@/components/layout/PageContainer';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { formatDateTime } from '@/utils/formatters';
import { departureLabel, fetchRides, handle, readableError } from '@/components/rides/rideData';
import { RouteStrip, SeatDots } from '@/components/rides/RouteStrip';
import { OfferRideDialog } from '@/components/rides/OfferRideDialog';
import { RideDetailsDialog } from '@/components/rides/RideDetailsDialog';

type View = 'Upcoming' | 'My rides' | 'Past';

function RidePlaceholder() {
  return (
    <div role="status" aria-label="Loading rides" className="grid gap-4 md:grid-cols-2">
      <span>Loading rides…</span>
      <Info aria-hidden="true" size={15} className="mr-1 inline-block align-text-bottom" />
      {[0, 1].map((i) => (
        <div key={i} className="space-y-4 rounded-xl border bg-card p-6">
          <div className="h-3 w-1/2 rounded-sm bg-muted" />
          <div className="h-5 w-3/4 rounded-sm bg-muted" />
          <div className="h-3 w-1/3 rounded-sm bg-muted" />
        </div>
      ))}
    </div>
  );
}

export function RidesPage() {
  const { user, isLoading, signInWithGoogle } = useAuth();
  const [search, setSearch] = useSearchParams();
  const { id } = useParams();
  const navigate = useNavigate();
  const selectedId = search.get('ride') ?? id;
  const [view, setView] = useState<View>('Upcoming');
  const [offer, setOffer] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const signin = useMutation({ mutationFn: signInWithGoogle });
  const rides = useQuery({
    queryKey: ['shared_rides', user?.id],
    queryFn: fetchRides,
    enabled: !!user,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: selectedId ? 5000 : 30000,
  });
  const selected = rides.data?.find((ride) => ride.id === selectedId);
  const visible = (rides.data ?? []).filter((ride) => {
    if (view === 'My rides')
      return (
        ride.created_by_user_id === user?.id ||
        ride.ride_participants.some((row) => row.user_id === user?.id)
      );
    const upcoming =
      Date.parse(ride.departure_time) > now && (ride.status === 'open' || ride.status === 'full');
    return view === 'Upcoming' ? upcoming : !upcoming;
  });
  if (view === 'Past') visible.reverse();
  function closeDetails() {
    if (id) navigate('/rides', { replace: true });
    else
      setSearch(
        (params) => {
          params.delete('ride');
          return params;
        },
        { replace: true }
      );
  }
  return (
    <PageContainer
      title="Shared rides"
      subtitle="Find a seat from your gate to the airport, station or campus."
      action={
        user && (
          <Button className="gap-2" onClick={() => setOffer(true)}>
            <Plus size={16} />
            Offer a ride
          </Button>
        )
      }
    >
      {isLoading ? (
        <RidePlaceholder />
      ) : !user ? (
        <section className="grid overflow-hidden rounded-xl border bg-card md:grid-cols-[1.15fr_1fr]">
          <div className="flex flex-col items-start justify-center px-6 py-9 sm:p-10">
            <span className="mb-5 grid size-10 place-items-center rounded-lg bg-muted text-foreground">
              <Car size={21} />
            </span>
            <h2 className="text-2xl font-bold tracking-tight">Share the trip from your gate.</h2>
            <p className="mb-6 mt-3 max-w-md text-sm leading-6 text-muted-foreground">
              Sign in to see rides in your residence. Request a seat, confirm the pickup in chat and
              split the fare with the other riders.
            </p>
            <Button className="gap-2" disabled={signin.isPending} onClick={() => signin.mutate()}>
              Sign in with Google
              <ArrowRight size={16} />
            </Button>
            {signin.error && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                <CircleAlert
                  aria-hidden="true"
                  size={15}
                  className="mr-1 inline-block align-text-bottom"
                />
                {readableError(signin.error)}
              </p>
            )}
          </div>
          <div className="flex flex-col justify-center border-t bg-muted/35 px-6 py-8 sm:p-10 md:border-l md:border-t-0">
            <h3 className="mb-5 flex items-center gap-2 text-sm font-semibold">
              <MapPin size={16} className="text-foreground" />
              How a shared ride works
            </h3>
            <RouteStrip pickup="Your residence gate" destination="A stop you share" />
            <p className="mt-6 flex items-center gap-2 border-t pt-4 text-xs text-muted-foreground">
              <KeyRound size={15} />
              Ride chat opens when your host accepts.
            </p>
          </div>
        </section>
      ) : (
        <>
          <div
            className="mb-5 flex flex-wrap items-center gap-1 border-b"
            aria-label="Filter rides"
          >
            {(['Upcoming', 'My rides', 'Past'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setView(tab)}
                aria-pressed={view === tab}
                className={
                  'min-h-11 border-b-2 px-4 text-sm font-semibold transition-colors ' +
                  (view === tab
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground')
                }
              >
                {tab}
              </button>
            ))}
          </div>
          {rides.isLoading ? (
            <RidePlaceholder />
          ) : rides.isError ? (
            <div role="alert" className="rounded-xl border bg-card p-5">
              <CircleAlert
                aria-hidden="true"
                size={15}
                className="mr-1 inline-block align-text-bottom"
              />
              <p>Rides could not load. {readableError(rides.error)}</p>
              <Button className="mt-3" variant="outline" onClick={() => rides.refetch()}>
                Try again
              </Button>
            </div>
          ) : (
            <>
              {selectedId && !selected && (
                <div role="status" className="mb-4 rounded-lg border p-4 text-sm">
                  <Info
                    aria-hidden="true"
                    size={15}
                    className="mr-1 inline-block align-text-bottom"
                  />
                  This ride is unavailable to your account.{' '}
                  <button className="min-h-11 text-primary underline" onClick={closeDetails}>
                    Dismiss
                  </button>
                </div>
              )}
              {visible.length ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {visible.map((ride) => {
                    const isHost = ride.created_by_user_id === user.id;
                    const mine = ride.ride_participants.find((row) => row.user_id === user.id);
                    const expired = Date.parse(ride.departure_time) <= now;
                    const status =
                      expired && (ride.status === 'open' || ride.status === 'full')
                        ? 'Expired'
                        : ride.status.charAt(0).toUpperCase() + ride.status.slice(1);
                    const action = isHost
                      ? 'Manage ride'
                      : mine?.status === 'accepted' || mine?.status === 'pending'
                        ? 'View reservation'
                        : status === 'Open'
                          ? 'Request a seat'
                          : 'Ride details';
                    return (
                      <article
                        key={ride.id}
                        className="flex min-w-0 flex-col rounded-xl border bg-card"
                      >
                        <div className="space-y-5 p-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-sm font-semibold">
                              <Car size={16} className="text-foreground" />
                              {ride.community?.name ?? 'Residence'}
                            </span>
                            <RideStatus status={status.toLowerCase()} />
                          </div>
                          <RouteStrip pickup={ride.pickup_point} destination={ride.destination} />
                          <div className="space-y-1 text-xs">
                            <time
                              dateTime={ride.departure_time}
                              className="flex items-center gap-2 font-medium"
                            >
                              <Clock3 size={14} />
                              {formatDateTime(ride.departure_time)}
                            </time>
                            <p className="pl-[22px] font-mono text-muted-foreground">
                              {departureLabel(ride.departure_time, now)}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                            <SeatDots available={ride.available_seats} total={ride.total_seats} />
                            {ride.estimated_cost_per_seat !== null && (
                              <span className="font-mono text-xs tabular-nums">
                                ≈ ₹{ride.estimated_cost_per_seat}/seat
                              </span>
                            )}
                          </div>
                        </div>
                        <footer className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3">
                          <span className="font-mono text-xs text-muted-foreground">
                            {mine?.status === 'accepted' ? (
                              <RideStatus status="accepted" />
                            ) : mine?.status === 'pending' ? (
                              <RideStatus status="pending" />
                            ) : (
                              <strong className="font-semibold text-foreground">
                                {handle(ride.host?.username)}
                              </strong>
                            )}
                          </span>
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-2"
                            onClick={() => setSearch({ ride: ride.id })}
                          >
                            {action}
                            <ArrowRight size={14} />
                          </Button>
                        </footer>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <section className="rounded-xl border bg-card px-6 py-12 text-center">
                  <Car className="mx-auto mb-3 text-foreground" size={26} />
                  <h2 className="text-xl font-bold">
                    {view === 'Upcoming'
                      ? 'No upcoming rides'
                      : view === 'My rides'
                        ? 'Your rides will appear here'
                        : 'No past rides'}
                  </h2>
                  <p className="mx-auto mb-5 mt-2 max-w-md text-sm text-muted-foreground">
                    {view === 'Past'
                      ? 'Check back after a ride departs.'
                      : 'Join a residence to see its trips, or share where you’re going and offer a seat.'}
                  </p>
                  {view !== 'Past' && (
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button onClick={() => setOffer(true)}>Offer a ride</Button>
                      <Button asChild variant="outline">
                        <Link to="/communities">Find a residence</Link>
                      </Button>
                    </div>
                  )}
                </section>
              )}
            </>
          )}
          {offer && (
            <OfferRideDialog
              userId={user.id}
              onClose={() => setOffer(false)}
              onCreated={(rideId) => {
                setOffer(false);
                setView('My rides');
                setSearch({ ride: rideId });
              }}
            />
          )}
          {selected && (
            <RideDetailsDialog
              key={selected.id}
              ride={selected}
              userId={user.id}
              now={now}
              onClose={closeDetails}
            />
          )}
        </>
      )}
    </PageContainer>
  );
}
