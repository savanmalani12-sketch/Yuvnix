import { supabase } from '@/services/supabase';
import type { Tables } from '@/types/database';

export type Participant = Pick<Tables<'ride_participants'>, 'user_id' | 'status' | 'seats_reserved'> & {
  profile: { username: string | null } | null;
};

export type Ride = Tables<'shared_rides'> & {
  community: { name: string } | null;
  host: { username: string | null } | null;
  ride_participants: Participant[];
};

export async function fetchRides(): Promise<Ride[]> {
  const { data, error } = await supabase.from('shared_rides')
    .select('*, community:communities(name), host:profiles(username), ride_participants(user_id, status, seats_reserved, profile:profiles(username))')
    .order('departure_time');
  if (error) throw error;
  return data;
}

export function handle(name?: string | null) {
  return name ? '@' + name.replace(/^@+/, '') : '@resident';
}

export function readableError(error: unknown) {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }
  return 'Please try again.';
}

export function departureLabel(time: string, now: number) {
  const minutes = Math.ceil((Date.parse(time) - now) / 60000);
  if (minutes <= 0) return 'Departure passed';
  if (minutes < 60) return 'In ' + minutes + ' min';
  if (minutes < 1440) return 'In ' + Math.floor(minutes / 60) + 'h ' + minutes % 60 + 'm';
  return 'In ' + Math.floor(minutes / 1440) + 'd ' + Math.floor(minutes % 1440 / 60) + 'h';
}
