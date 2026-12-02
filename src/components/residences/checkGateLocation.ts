import { supabase } from '@/services/supabase';

export async function checkGateLocation(residenceId: string, userId: string) {
  if (!window.isSecureContext || !navigator.geolocation) {
    throw new Error('Open Yuvnix in a browser with location access over HTTPS to check in.');
  }
  const position = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      resolve,
      (error) => {
        const message =
          error.code === 1
            ? 'Location access is off. Allow location for Yuvnix in your browser settings and try again.'
            : error.code === 3
              ? 'The location check timed out. Step outside near the gate and try again.'
              : 'Your device couldn’t find your location. Turn on location services and try again.';
        reject(new Error(message));
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
  });
  const { latitude, longitude, accuracy } = position.coords;
  if (accuracy > 60 && Number.isFinite(accuracy)) {
    throw new Error(
      `Your location is accurate to about ${Math.ceil(accuracy)} m. Step outside near the main gate and try again.`
    );
  }
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session?.user.id !== userId) throw new Error('Sign in again to verify your location.');
  const { error } = await supabase.rpc('join_residence_at_gate', {
    p_community_id: residenceId,
    p_latitude: latitude,
    p_longitude: longitude,
    p_accuracy_m: accuracy,
  });
  if (error)
    throw new Error(
      error.code === 'P0001'
        ? error.message
        : 'Location verification is unavailable. Please try again later.'
    );
}
