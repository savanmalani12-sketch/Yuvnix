import { CircleAlert, Info } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { createSharedRideSchema } from '@/schemas/ride';
import { supabase } from '@/services/supabase';
import { readableError } from './rideData';

export function OfferRideDialog({
  userId,
  onClose,
  onCreated,
}: {
  userId: string;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const queryClient = useQueryClient();
  const [chosenResidence, setChosenResidence] = useState('');
  const memberships = useQuery({
    queryKey: ['ride-residences', userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('community_memberships')
        .select(
          'community_id, community:communities(name, community_pickup_points(taxi_pickup_point))'
        )
        .eq('user_id', userId)
        .eq('is_active', true);
      if (error) throw error;
      return data;
    },
  });
  const residenceId = chosenResidence || memberships.data?.[0]?.community_id || '';
  const selected = memberships.data?.find((row) => row.community_id === residenceId);
  const curb = selected?.community?.community_pickup_points?.taxi_pickup_point;
  const create = useMutation({
    mutationFn: async (fields: FormData) => {
      const localTime = String(fields.get('departure'));
      const departure = new Date(localTime);
      if (!Number.isFinite(+departure) || +departure <= Date.now())
        throw new Error('Choose a departure time in the future.');
      const parsed = createSharedRideSchema.safeParse({
        destination: String(fields.get('destination')).trim(),
        pickup_point: curb,
        departure_time: departure.toISOString(),
        total_seats: Number(fields.get('seats')),
        estimated_cost_per_seat: fields.get('fare') ? Number(fields.get('fare')) : null,
        notes: String(fields.get('notes') || '').trim(),
      });
      if (!parsed.success) throw new Error(parsed.error.issues[0].message);
      const { data, error } = await supabase
        .from('shared_rides')
        .insert({
          ...parsed.data,
          community_id: residenceId,
          created_by_user_id: userId,
          available_seats: parsed.data.total_seats,
        })
        .select('id')
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: async (id) => {
      await queryClient.invalidateQueries({ queryKey: ['shared_rides'] });
      await queryClient.invalidateQueries({ queryKey: ['residence-feed'] });
      onCreated(id);
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!create.isPending) create.mutate(new FormData(event.currentTarget));
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !create.isPending) onClose();
      }}
    >
      <DialogContent className="w-[calc(100%-2rem)] max-h-[85dvh] overflow-auto rounded-xl p-4 sm:p-6">
        <DialogHeader className="pr-9 text-left">
          <DialogTitle>Offer a ride</DialogTitle>
          <DialogDescription>Share the seats available from your residence gate.</DialogDescription>
        </DialogHeader>
        {memberships.isLoading ? (
          <p role="status">
            <Info aria-hidden="true" size={15} className="mr-1 inline-block align-text-bottom" />{' '}
            Finding your residences…
          </p>
        ) : memberships.isError ? (
          <div role="alert">
            <CircleAlert
              aria-hidden="true"
              size={15}
              className="mr-1 inline-block align-text-bottom"
            />
            Your residences could not load.{' '}
            <Button variant="outline" onClick={() => memberships.refetch()}>
              Retry
            </Button>
          </div>
        ) : !memberships.data?.length ? (
          <div className="space-y-4">
            <p>Join a residence before posting a ride.</p>
            <Button asChild>
              <Link to="/communities">Find your residence</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <label className="block text-sm font-semibold">
              Residence
              <select
                className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3"
                value={residenceId}
                onChange={(e) => setChosenResidence(e.target.value)}
              >
                {memberships.data.map((row) => (
                  <option key={row.community_id} value={row.community_id}>
                    {row.community?.name ?? 'Residence'}
                  </option>
                ))}
              </select>
            </label>
            <p className="rounded-lg border bg-muted/40 p-3 text-sm">
              {curb
                ? 'Pickup at ' + curb
                : 'This residence needs a verified cab pickup point before you can post.'}
            </p>
            <label className="block text-sm font-semibold">
              Destination
              <Input
                name="destination"
                className="mt-1"
                placeholder="Airport Terminal 2"
                required
                minLength={3}
                maxLength={100}
              />
            </label>
            <label className="block text-sm font-semibold">
              Departure · local time
              <Input
                className="mt-1 min-w-0 max-w-full px-2"
                type="datetime-local"
                name="departure"
                required
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-semibold">
                Seats offered
                <Input
                  className="mt-1"
                  type="number"
                  name="seats"
                  min={1}
                  max={6}
                  required
                  defaultValue={1}
                />
              </label>
              <label className="text-sm font-semibold">
                ₹ per seat <span className="font-normal text-muted-foreground">(optional)</span>
                <Input
                  className="mt-1"
                  type="number"
                  name="fare"
                  min={0}
                  max={99999999}
                  step=".01"
                  placeholder="Estimate"
                />
              </label>
            </div>
            <label className="block text-sm font-semibold">
              Notes <span className="font-normal text-muted-foreground">(optional)</span>
              <Input
                className="mt-1"
                name="notes"
                maxLength={200}
                placeholder="Room for one suitcase"
              />
            </label>
            {create.error && (
              <p role="alert" className="text-sm text-destructive">
                <CircleAlert
                  aria-hidden="true"
                  size={15}
                  className="mr-1 inline-block align-text-bottom"
                />
                {readableError(create.error)}
              </p>
            )}
            <Button className="w-full" disabled={!curb || create.isPending}>
              {create.isPending ? 'Posting…' : 'Post ride offer'}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
