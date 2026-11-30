import { CircleAlert, Info, MessageSquare } from 'lucide-react';
import { RideStatus } from './RideStatus';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/services/supabase';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatDateTime } from '@/utils/formatters';
import { handle, readableError, type Ride } from './rideData';
import { RouteStrip, SeatDots } from './RouteStrip';
import { RideChat } from './RideChat';

type Decision =
  | { kind: 'request'; seats: number }
  | { kind: 'cancelRide' }
  | { kind: 'accept' | 'decline' | 'cancelReservation'; user: string };

export function RideDetailsDialog({
  ride,
  userId,
  now,
  onClose,
}: {
  ride: Ride;
  userId: string;
  now: number;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const [requestedSeats, setRequestedSeats] = useState(1);
  const [chat, setChat] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [feedback, setFeedback] = useState('');
  const host = ride.created_by_user_id === userId;
  const mine = ride.ride_participants.find((row) => row.user_id === userId);
  const active = ['open', 'full'].includes(ride.status) && Date.parse(ride.departure_time) > now;
  const canChat = ride.status !== 'cancelled' && (host || mine?.status === 'accepted');
  const chatVisible = canChat && chat;
  const seats = Math.min(requestedSeats, ride.available_seats);
  const apply = useMutation({
    mutationFn: async (action: Decision) => {
      const id = { p_ride_id: ride.id };
      const execute = () => {
        switch (action.kind) {
          case 'request':
            return supabase.rpc('request_ride_seats', { ...id, p_seats_requested: action.seats });
          case 'accept':
            return supabase.rpc('accept_ride_participant', {
              ...id,
              p_applicant_user_id: action.user,
            });
          case 'decline':
            return supabase.rpc('decline_ride_participant', {
              ...id,
              p_applicant_user_id: action.user,
            });
          case 'cancelReservation':
            return supabase.rpc('cancel_ride_reservation', {
              ...id,
              p_participant_user_id: action.user,
            });
          case 'cancelRide':
            return supabase.rpc('cancel_shared_ride', id);
        }
      };
      const { error } = await execute();
      if (error) throw error;
    },
    onMutate: () => setFeedback(''),
    onSuccess: (_, action) => {
      const messages = {
        request: 'Request sent. Your host will confirm the seats.',
        accept: 'Seats confirmed.',
        decline: 'Request declined.',
        cancelReservation: 'Reservation cancelled.',
        cancelRide: 'Ride cancelled.',
      };
      setFeedback(messages[action.kind]);
      setConfirmCancel(false);
    },
    onSettled: async () => {
      await client.invalidateQueries({ queryKey: ['shared_rides'] });
      await client.invalidateQueries({ queryKey: ['residence-feed'] });
    },
  });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className={
          'flex w-[calc(100%-2rem)] max-h-[85dvh] flex-col rounded-xl ' +
          (chatVisible ? 'dialog-sections h-[min(560px,85dvh)] overflow-hidden' : 'overflow-y-auto')
        }
      >
        <DialogHeader className="pr-6">
          <DialogTitle>{chatVisible ? 'Ride chat' : 'Ride details'}</DialogTitle>
          <DialogDescription>
            {ride.community?.name} · {formatDateTime(ride.departure_time)}
          </DialogDescription>
        </DialogHeader>
        {chatVisible ? (
          <>
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => setChat(false)}
            >
              Back to ride
            </Button>
            <RideChat rideId={ride.id} userId={userId} />
          </>
        ) : (
          <div className="space-y-4">
            <RouteStrip pickup={ride.pickup_point} destination={ride.destination} />
            <div className="flex flex-wrap items-center justify-between gap-3 border-y py-3">
              <SeatDots available={ride.available_seats} total={ride.total_seats} />
              <span className="font-mono text-xs">
                {ride.estimated_cost_per_seat === null
                  ? 'Fare to be agreed'
                  : '≈ ₹' + ride.estimated_cost_per_seat + ' / seat'}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Host{' '}
              <span className="font-mono font-semibold text-foreground">
                {handle(ride.host?.username)}
              </span>
            </p>
            {ride.luggage_details && <p className="break-words text-sm">{ride.luggage_details}</p>}
            {ride.notes && <p className="break-words text-sm">{ride.notes}</p>}
            {!active && (
              <p role="status" className="rounded-lg border bg-muted/50 p-3 text-sm">
                <RideStatus status={ride.status === 'cancelled' ? 'cancelled' : 'expired'} />{' '}
                {ride.status === 'cancelled'
                  ? 'The host cancelled this ride.'
                  : 'Reservations for this ride are closed.'}
              </p>
            )}
            {!host && mine && (
              <p className="text-sm">
                Your reservation · <RideStatus status={mine.status} /> · {mine.seats_reserved}{' '}
                {mine.seats_reserved === 1 ? 'seat' : 'seats'}
              </p>
            )}
            {!host &&
              active &&
              ride.status === 'open' &&
              ride.available_seats > 0 &&
              (!mine || mine.status === 'declined' || mine.status === 'cancelled') && (
                <div className="flex flex-wrap items-end gap-2">
                  <label className="text-xs font-semibold">
                    Seats requested
                    <select
                      value={seats}
                      onChange={(e) => setRequestedSeats(Number(e.target.value))}
                      className="mt-1 block min-h-11 rounded-lg border bg-card px-3 text-sm"
                    >
                      {Array.from({ length: Math.min(4, ride.available_seats) }, (_, i) => (
                        <option key={i} value={i + 1}>
                          {i + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button
                    disabled={apply.isPending}
                    onClick={() => apply.mutate({ kind: 'request', seats })}
                  >
                    Request {seats === 1 ? 'seat' : 'seats'}
                  </Button>
                </div>
              )}
            {!host && active && (mine?.status === 'pending' || mine?.status === 'accepted') && (
              <Button
                disabled={apply.isPending}
                variant="outline"
                onClick={() => apply.mutate({ kind: 'cancelReservation', user: userId })}
              >
                {mine.status === 'pending' ? 'Withdraw request' : 'Cancel my reservation'}
              </Button>
            )}
            {host && (
              <section className="space-y-2 border-t pt-4">
                <h3 className="font-semibold">Reservations</h3>
                {ride.ride_participants.length === 0 && (
                  <p className="text-sm text-muted-foreground">Seat requests will appear here.</p>
                )}
                {ride.ride_participants.map((row) => (
                  <div
                    key={row.user_id}
                    className="flex flex-wrap items-center justify-between gap-2 border-b py-2"
                  >
                    <div>
                      <p className="font-mono text-sm font-semibold text-foreground">
                        {handle(row.profile?.username)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {row.seats_reserved} {row.seats_reserved === 1 ? 'seat' : 'seats'} ·{' '}
                        <RideStatus status={row.status} />
                        {active &&
                          row.status === 'pending' &&
                          row.seats_reserved > ride.available_seats &&
                          ' · Only ' + ride.available_seats + ' seats left'}
                      </p>
                    </div>
                    {active && row.status === 'pending' && (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={apply.isPending}
                          onClick={() => apply.mutate({ kind: 'decline', user: row.user_id })}
                        >
                          Decline
                        </Button>
                        <Button
                          size="sm"
                          disabled={apply.isPending || row.seats_reserved > ride.available_seats}
                          onClick={() => apply.mutate({ kind: 'accept', user: row.user_id })}
                        >
                          Accept
                        </Button>
                      </div>
                    )}
                    {active && row.status === 'accepted' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={apply.isPending}
                        onClick={() =>
                          apply.mutate({ kind: 'cancelReservation', user: row.user_id })
                        }
                      >
                        Cancel seats
                      </Button>
                    )}
                  </div>
                ))}
              </section>
            )}
            {canChat && (
              <Button variant="outline" className="gap-2" onClick={() => setChat(true)}>
                <MessageSquare size={16} />
                Open ride chat
              </Button>
            )}
            {host && active && (
              <div className="border-t pt-3">
                {confirmCancel ? (
                  <div className="space-y-2">
                    <p className="text-sm">Cancel this offer and release all reservations?</p>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        disabled={apply.isPending}
                        onClick={() => setConfirmCancel(false)}
                      >
                        Keep ride
                      </Button>
                      <Button
                        variant="destructive"
                        disabled={apply.isPending}
                        onClick={() => apply.mutate({ kind: 'cancelRide' })}
                      >
                        Cancel ride
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => setConfirmCancel(true)}
                  >
                    Cancel ride offer
                  </Button>
                )}
              </div>
            )}
            {feedback && (
              <p role="status" className="text-sm">
                <Info
                  aria-hidden="true"
                  size={15}
                  className="mr-1 inline-block align-text-bottom"
                />
                {feedback}
              </p>
            )}
            {apply.error && (
              <p role="alert" className="text-sm text-destructive">
                <CircleAlert
                  aria-hidden="true"
                  size={15}
                  className="mr-1 inline-block align-text-bottom"
                />
                {readableError(apply.error)}
              </p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
