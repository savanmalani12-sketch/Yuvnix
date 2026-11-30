import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUp, Car, Clock3, MessageSquare, ShoppingBag } from 'lucide-react';
import { SeatDots } from '@/components/rides/RouteStrip';
import { FreeDeliveryProgress } from '@/components/carts/FreeDeliveryProgress';
import { discussionFlairs } from './SuggestionsComposer';
import { displayHandle, relativeTime } from './residenceData';
import { supabase } from '@/services/supabase';
import type { ResidenceFeedEntry } from '@/types/residenceFeed';

const flairs = {
  ...discussionFlairs,
  cart: { label: 'Grocery cart', icon: ShoppingBag },
  ride: { label: 'Cab share', icon: Car },
};

const flairTints = {
  cart: 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200',
  ride: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  suggestion: 'bg-orange-50 text-orange-800 dark:bg-orange-950 dark:text-orange-200',
  ask: 'bg-accent text-accent-foreground',
  notice: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
};

export function ResidenceFeedCard({
  entry,
  userId,
  onReplies,
}: {
  entry: ResidenceFeedEntry;
  userId: string;
  onReplies: () => void;
}) {
  const client = useQueryClient();
  const vote = useMutation({
    mutationFn: async (desired: boolean) => {
      const table = supabase.from('residence_votes');
      const { error } = desired
        ? await table.insert({ post_id: entry.id })
        : await table.delete().eq('post_id', entry.id).eq('user_id', userId);
      if (error && error.code !== '23505') throw error;
    },
    onSettled: () =>
      client.invalidateQueries({ queryKey: ['residence-feed', userId, entry.community_id] }),
  });
  const voted = vote.isPending ? vote.variables : entry.voted;
  const count = entry.votes + Number(voted) - Number(entry.voted);
  const Flair = flairs[entry.kind].icon;
  const minutes = entry.deadline ? Math.ceil((Date.parse(entry.deadline) - Date.now()) / 60000) : 0;
  return (
    <article className="min-w-0 bg-card px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
        <span className={'flair ' + flairTints[entry.kind]}>
          <Flair className="size-3.5" />
          {flairs[entry.kind].label}
        </span>
        <span className="font-mono">{displayHandle(entry.username)}</span>
        <time dateTime={entry.created_at} title={new Date(entry.created_at).toLocaleString()}>
          {relativeTime(entry.created_at)}
        </time>
      </div>
      <h3 className="mt-3 break-words text-lg font-semibold leading-snug tracking-tight">
        {entry.title}
      </h3>
      {entry.body && (
        <p className="mt-1 line-clamp-2 break-words text-sm text-muted-foreground">{entry.body}</p>
      )}
      {entry.cart_id && (
        <div className="mt-3 max-w-md space-y-2">
          <FreeDeliveryProgress
            total={entry.total_estimated_amount ?? 0}
            target={entry.target_amount}
          />
          <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock3 className="size-3.5" />
            <span className="font-mono">
              {entry.status === 'open' && minutes > 0
                ? minutes + 'm left'
                : entry.status === 'open'
                  ? 'Locked'
                  : entry.status}
            </span>
          </p>
        </div>
      )}
      {entry.ride_id && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <Car className="size-4 shrink-0" />
            {entry.pickup_point}
          </span>
          <ArrowRight className="size-3.5" />
          <span>{entry.title}</span>
          {entry.status === 'open' &&
          entry.available_seats !== null &&
          entry.total_seats !== null ? (
            <SeatDots available={entry.available_seats} total={entry.total_seats} />
          ) : (
            <span className="text-xs capitalize">{entry.status}</span>
          )}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={!!voted}
          aria-label={'Upvote ' + entry.title}
          disabled={vote.isPending}
          onClick={() => vote.mutate(!entry.voted)}
          className="inline-flex min-h-11 items-center gap-1 rounded-full border px-3 font-mono text-sm hover:bg-muted aria-pressed:border-orange-300 aria-pressed:bg-orange-50 aria-pressed:text-orange-800 dark:aria-pressed:bg-orange-950 dark:aria-pressed:text-orange-200"
        >
          <ArrowUp className="size-4" />
          {count}
        </button>
        <button
          type="button"
          aria-label={'View ' + entry.replies + ' replies to ' + entry.title}
          onClick={onReplies}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-mono text-sm text-muted-foreground hover:bg-muted"
        >
          <MessageSquare className="size-4" />
          {entry.replies}
        </button>
        {(entry.cart_id || entry.ride_id) && (
          <Link
            to={entry.cart_id ? '/carts?cart=' + entry.cart_id : '/rides?ride=' + entry.ride_id}
            className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-primary hover:bg-accent"
          >
            {entry.cart_id ? 'View items' : 'View ride'}
            <ArrowRight className="size-3.5" />
          </Link>
        )}
      </div>
      {vote.isError && (
        <p role="alert" className="mt-1 text-sm text-destructive">
          Your vote couldn’t be saved. Try again.
        </p>
      )}
    </article>
  );
}
