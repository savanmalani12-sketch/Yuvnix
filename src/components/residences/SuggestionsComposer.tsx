import { CircleAlert, ChevronDown, Lightbulb, Megaphone, CircleHelp, Plus } from 'lucide-react';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/services/supabase';
import type { DiscussionKind } from '@/types/residenceFeed';

export const discussionFlairs = {
  suggestion: { label: 'Suggestion', icon: Lightbulb },
  ask: { label: 'Quick ask', icon: CircleHelp },
  notice: { label: 'Gate notice', icon: Megaphone },
};

export function SuggestionsComposer({
  residenceId,
  onPosted,
}: {
  residenceId: string;
  onPosted: () => void;
}) {
  const client = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const [kind, setKind] = useState<DiscussionKind>('suggestion');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const post = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('residence_posts').insert({
        community_id: residenceId,
        kind,
        title: title.trim(),
        body: body.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setTitle('');
      setBody('');
      setExpanded(false);
      client.invalidateQueries({ queryKey: ['residence-feed'] });
      onPosted();
    },
  });

  return (
    <div className="rounded-xl border bg-card">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls="residence-composer"
        disabled={post.isPending}
        onClick={() => setExpanded(!expanded)}
        className="flex min-h-12 w-full items-center gap-3 rounded-xl px-4 text-left text-sm font-semibold hover:bg-muted"
      >
        <Plus className="size-4 text-foreground" />
        Post to your residence
        <ChevronDown className={'ml-auto size-4 ' + (expanded ? 'rotate-180' : '')} />
      </button>
      {expanded && (
        <form
          id="residence-composer"
          className="space-y-4 border-t p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (title.trim() && !post.isPending) post.mutate();
          }}
        >
          <fieldset disabled={post.isPending} className="space-y-3">
            <legend className="sr-only">Post type</legend>
            <div className="flex flex-wrap gap-1">
              {(Object.keys(discussionFlairs) as DiscussionKind[]).map((value) => {
                const Flair = discussionFlairs[value].icon;
                return (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={kind === value}
                    onClick={() => setKind(value)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-md border px-2.5 text-xs hover:bg-muted aria-pressed:border-border-strong aria-pressed:text-foreground"
                  >
                    <Flair className="size-3.5" />
                    {discussionFlairs[value].label}
                  </button>
                );
              })}
            </div>
            <label className="block space-y-1 text-sm font-medium">
              <span>Title</span>
              <Input
                required
                maxLength={120}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="What’s happening in your building?"
              />
            </label>
            <label className="block space-y-1 text-sm font-medium">
              <span>
                Details <span className="font-normal text-muted-foreground">(optional)</span>
              </span>
              <textarea
                maxLength={1200}
                rows={3}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                className="block w-full rounded-lg border bg-background p-3 text-sm"
              />
            </label>
          </fieldset>
          {post.isError && (
            <p role="alert" className="text-sm text-destructive">
              <CircleAlert
                aria-hidden="true"
                size={15}
                className="mr-1 inline-block align-text-bottom"
              />
              Your post couldn’t be saved. Try again.
            </p>
          )}
          <Button type="submit" disabled={!title.trim() || post.isPending}>
            {post.isPending ? 'Posting…' : 'Publish post'}
          </Button>
        </form>
      )}
    </div>
  );
}
