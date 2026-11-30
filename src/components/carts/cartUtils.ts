import { useEffect, useState } from 'react';
import { supabase } from '@/services/supabase';

export function useCartClock() {
  const [, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);
  return Date.now();
}

export function cartTiming(status: string, lockAt: string, now: number) {
  if (status !== 'open') return status === 'completed' ? 'Delivered' : status.charAt(0).toUpperCase() + status.slice(1);
  const minutes = Math.ceil((Date.parse(lockAt) - now) / 60000);
  return minutes > 0 ? `Locks in ${minutes}m` : 'Locked';
}

export function cartError(error: unknown, fallback: string) {
  return error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
    ? error.message : fallback;
}

export async function joinCart(cartId: string, userId: string) {
  const { error } = await supabase.from('cart_participants')
    .upsert({ cart_id: cartId, user_id: userId }, { onConflict: 'cart_id,user_id', ignoreDuplicates: true });
  if (error) throw error;
}
