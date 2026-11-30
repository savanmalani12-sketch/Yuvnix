import { CircleAlert } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/services/supabase';
import { Button } from '@/components/ui/button';
import { displayHandle } from './residenceData';

export function AccessReview({ id, staffId }: { id: string; staffId: string }) {
  const client = useQueryClient();
  const queryKey = ['residence-access-review', staffId, id];
  const queue = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('residence_access_requests')
        .select('user_id,profiles(username)')
        .eq('community_id', id)
        .order('created_at');
      if (error) throw error;
      return data;
    },
    refetchInterval: 20000,
  });
  const review = useMutation({
    mutationFn: async ({ userId, approve }: { userId: string; approve: boolean }) => {
      const { error } = await supabase.rpc('review_residence_access', {
        p_community_id: id,
        p_user_id: userId,
        p_approve: approve,
      });
      if (error) throw error;
    },
    onSuccess: () =>
      Promise.all(
        [queryKey, ['residence-directory'], ['residence-access'], ['residence-memberships']].map(
          (key) => client.invalidateQueries({ queryKey: key })
        )
      ),
  });
  return (
    <section className="mt-4 space-y-2 border-t pt-4">
      <h2 className="text-sm font-semibold">Access requests</h2>
      {queue.isPending && <p className="text-xs text-muted-foreground">Checking requests…</p>}
      {queue.isError && (
        <button className="min-h-11 text-sm text-primary" onClick={() => queue.refetch()}>
          Retry loading requests
        </button>
      )}
      {queue.data?.length === 0 && (
        <p className="text-xs text-muted-foreground">No requests awaiting review.</p>
      )}
      {queue.data?.map((row) => (
        <div className="border-t py-2" key={row.user_id}>
          <p className="break-words font-mono text-sm font-semibold text-foreground">
            {displayHandle(row.profiles?.username)}
          </p>
          <div className="mt-1 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={review.isPending}
              onClick={() => review.mutate({ userId: row.user_id, approve: true })}
            >
              Approve
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={review.isPending}
              onClick={() => review.mutate({ userId: row.user_id, approve: false })}
            >
              Decline
            </Button>
          </div>
        </div>
      ))}
      {review.isError && (
        <p role="alert" className="text-xs text-destructive">
          <CircleAlert
            aria-hidden="true"
            size={15}
            className="mr-1 inline-block align-text-bottom"
          />
          The decision couldn’t be saved. Try again.
        </p>
      )}
    </section>
  );
}
