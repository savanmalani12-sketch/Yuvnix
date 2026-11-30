import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/services/supabase';
import { useAuth } from '@/hooks/useAuth';

export const residenceFields = 'id,name,slug,description,type,college_affiliation,city,general_area,active_member_count' as const;
export const residenceNames = { hostel: 'Hostel', pg: 'PG', apartment: 'Apartment', other: 'Residence' };

export function useResidences() {
  return useQuery({
    queryKey: ['residence-directory'],
    queryFn: async () => {
      const { data, error } = await supabase.from('communities').select(residenceFields).eq('is_verified', true).order('name');
      if (error) throw error;
      return data;
    },
  });
}

export function useMemberships() {
  const { user, signInWithGoogle } = useAuth();
  const client = useQueryClient();
  const key = ['residence-memberships', user?.id];
  const memberships = useQuery({
    queryKey: key,
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from('community_memberships').select('community_id')
        .eq('user_id', user!.id).eq('is_active', true);
      if (error) throw error;
      return data.map(row => row.community_id);
    },
    refetchInterval: 20000,
  });

  const requests = useQuery({
    queryKey: ['residence-access', user?.id], enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from('residence_access_requests').select('community_id').eq('user_id', user!.id);
      if (error) throw error;
      return data.map(row => row.community_id);
    },
    refetchInterval: 20000,
  });
  const change = useMutation({
    mutationFn: async ({ id, join }: { id: string; join: boolean }) => {
      if (!user) return signInWithGoogle();
      const { error } = await supabase.rpc(join ? 'request_residence_access' : 'leave_community', { p_community_id: id });
      if (error) throw error;
    },
    onSuccess: async (_, { id, join }) => {
      if (!user) return;
      client.setQueryData<string[]>(['residence-access', user.id], old => join ? [...new Set([...(old ?? []), id])] : (old ?? []).filter(value => value !== id));
      if (!join) client.setQueryData<string[]>(key, old => (old ?? []).filter(value => value !== id));
      if (!join) {
        for (const category of ['residence-feed', 'residence-gates', 'residence-replies']) {
          client.removeQueries({ queryKey: [category, user.id, id] });
        }
      }
      await Promise.all([key, ['residence-access'], ['residence-directory'], ['my_active_communities'], ['my_memberships'], ['group_carts'], ['shared_rides']]
        .map(queryKey => client.invalidateQueries({ queryKey })));
    },
  });
  return { memberships, requests, change };
}

export function displayHandle(username: string | null | undefined) {
  return username ? '@' + username.replace(/^@+/, '') : 'Resident';
}

export function relativeTime(value: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(value)) / 60000));
  if (!minutes) return 'now';
  if (minutes < 60) return minutes + 'm';
  if (minutes < 1440) return Math.floor(minutes / 60) + 'h';
  return Math.floor(minutes / 1440) + 'd';
}
