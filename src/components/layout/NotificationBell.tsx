import { CircleAlert, Bell, Building2, CarFront, CheckCheck, ShoppingBag } from 'lucide-react';
import { useEffect, useState } from 'react';
import * as Dropdown from '@radix-ui/react-dropdown-menu';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/services/supabase';
import { useAuth } from '@/hooks/useAuth';

export function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const queryKey = ['notifications', user?.id];
  const [page, setPage] = useState(0);
  const alerts = useQuery({
    queryKey: [...queryKey, page],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select('id,type,title,body,is_read,created_at,link_url')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(page * 25, page * 25 + 25);
      if (error) throw error;
      return data;
    },
    refetchInterval: open ? 5000 : 30000,
  });
  const count = useQuery({
    queryKey: [...queryKey, 'unread'],
    enabled: !!user,
    queryFn: async () => {
      const { count, error } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user!.id)
        .eq('is_read', false);
      if (error) throw error;
      return count ?? 0;
    },
    refetchInterval: open ? 5000 : 30000,
  });
  const read = useMutation({
    mutationFn: async (id?: string) => {
      if (!user) return;
      let update = supabase.from('notifications').update({ is_read: true }).eq('user_id', user.id);
      if (id) update = update.eq('id', id);
      const { error } = await update;
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });
  useEffect(() => {
    setOpen(false);
    setPage(0);
  }, [user?.id]);
  const unread =
    count.data ?? alerts.data?.slice(0, 25).filter((item) => !item.is_read).length ?? 0;
  const clean = (text: string) =>
    text.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').trim();
  if (!user) return null;
  return (
    <Dropdown.Root open={open} onOpenChange={setOpen}>
      <Dropdown.Trigger asChild>
        <button
          className="icon-control relative"
          aria-label={unread ? 'Notifications, ' + unread + ' unread' : 'Notifications'}
        >
          <Bell size={18} />
          {unread > 0 && (
            <span className="absolute right-0 top-0 rounded-full bg-foreground px-1 font-mono text-[10px] text-background">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content
          aria-label="Notifications"
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="z-50 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-lg"
        >
          <div className="flex min-h-12 items-center justify-between border-b px-4">
            <Dropdown.Label className="font-semibold">Notifications</Dropdown.Label>
            {unread > 0 && (
              <Dropdown.Item
                onSelect={(e) => {
                  e.preventDefault();
                  read.mutate(undefined);
                }}
                className="flex min-h-11 cursor-pointer items-center gap-1 rounded text-xs font-semibold text-primary"
              >
                <CheckCheck size={14} />
                Mark all read
              </Dropdown.Item>
            )}
          </div>
          {read.isError && (
            <p role="alert" className="px-4 py-2 text-xs text-destructive">
              <CircleAlert
                aria-hidden="true"
                size={15}
                className="mr-1 inline-block align-text-bottom"
              />
              Couldn’t mark the notification as read.
            </p>
          )}
          {!user || alerts.isLoading || alerts.isError || !alerts.data?.length ? (
            <div className="p-5 text-sm text-muted-foreground">
              {!user
                ? 'Sign in to see updates from your residence.'
                : alerts.isLoading
                  ? 'Loading notifications…'
                  : alerts.isError
                    ? 'Couldn’t load your notifications.'
                    : 'You’re all caught up. Updates about carts and rides appear here.'}
              {alerts.isError && (
                <Dropdown.Item
                  className="home-link"
                  onSelect={(e) => {
                    e.preventDefault();
                    void alerts.refetch();
                  }}
                >
                  Try again
                </Dropdown.Item>
              )}
            </div>
          ) : (
            <div className="max-h-[55dvh] divide-y overflow-y-auto">
              {alerts.data.slice(0, 25).map((item) => {
                const Icon = item.type.includes('ride')
                  ? CarFront
                  : item.type.includes('cart')
                    ? ShoppingBag
                    : Building2;
                return (
                  <Dropdown.Item
                    key={item.id}
                    className={
                      'flex cursor-pointer items-start gap-3 px-4 py-3 outline-none data-[highlighted]:bg-muted ' +
                      (item.is_read ? '' : 'bg-accent/40')
                    }
                    onSelect={() => {
                      if (!item.is_read) read.mutate(item.id);
                      if (item.link_url?.startsWith('/') && !item.link_url.startsWith('//'))
                        navigate(item.link_url);
                    }}
                  >
                    <Icon size={16} className="mt-0.5 text-foreground" />
                    <div>
                      <div className="text-sm font-semibold">{clean(item.title)}</div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {item.type === 'ride_seat_requested'
                          ? 'A resident requested a seat. Open the ride to review it.'
                          : clean(item.body)}
                      </p>
                      <time className="mt-1 block font-mono text-[11px] text-muted-foreground">
                        {new Date(item.created_at).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </time>
                    </div>
                  </Dropdown.Item>
                );
              })}
            </div>
          )}
          {(page > 0 || (alerts.data?.length ?? 0) > 25) && (
            <div className="flex justify-between border-t px-4">
              {page > 0 && (
                <Dropdown.Item
                  className="home-link"
                  onSelect={(event) => {
                    event.preventDefault();
                    setPage(page - 1);
                  }}
                >
                  Newer notifications
                </Dropdown.Item>
              )}
              {(alerts.data?.length ?? 0) > 25 && (
                <Dropdown.Item
                  className="home-link"
                  onSelect={(event) => {
                    event.preventDefault();
                    setPage(page + 1);
                  }}
                >
                  Older notifications
                </Dropdown.Item>
              )}
            </div>
          )}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}
