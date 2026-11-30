import {
  CircleAlert,
  Info,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  LockKeyhole,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { PageContainer } from '@/components/layout/PageContainer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  MapAddressPicker,
  COMMUNITY_PROXIMITY_RADIUS_METERS,
  type SelectedLocation,
} from '@/components/common/MapAddressPicker';
import {
  communityCreationRequestSchema,
  type CommunityCreationRequestInput,
} from '@/schemas/community';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/services/supabase';
import { calculateDistanceMeters } from '@/utils/geo';

export function CommunityRequestPage() {
  const { user, isLoading, signInWithGoogle } = useAuth();
  const [pin, setPin] = useState<SelectedLocation | null>(null);
  const [submitted, setSubmitted] = useState('');
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [issue, setIssue] = useState('');
  const form = useForm<CommunityCreationRequestInput>({
    resolver: zodResolver(communityCreationRequestSchema),
    defaultValues: {
      proposed_name: '',
      proposed_type: 'hostel',
      college_affiliation: '',
      address: '',
      proposed_delivery_pickup_point: '',
      proposed_taxi_pickup_point: '',
    },
  });
  const {
    register,
    formState: { errors, isSubmitting },
  } = form;
  const directory = useQuery({
    queryKey: ['request-nearby-residences'],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('communities')
        .select('id, name, latitude, longitude')
        .eq('is_verified', true);
      if (error) throw error;
      return data;
    },
  });
  const nearby =
    pin &&
    directory.data?.find(
      (row) =>
        row.latitude !== null &&
        row.longitude !== null &&
        calculateDistanceMeters(pin.lat, pin.lng, row.latitude, row.longitude) <=
          COMMUNITY_PROXIMITY_RADIUS_METERS
    );
  function field(
    name: Exclude<keyof CommunityCreationRequestInput, 'proposed_type'>,
    title: string,
    placeholder: string
  ) {
    const message = errors[name]?.message;
    return (
      <div className="space-y-1.5">
        <Label htmlFor={name}>{title}</Label>
        <Input
          id={name}
          placeholder={placeholder}
          aria-invalid={!!message}
          aria-required={name !== 'college_affiliation'}
          aria-describedby={message ? name + '-error' : undefined}
          {...register(name)}
        />
        {message && (
          <p id={name + '-error'} role="alert" className="text-xs text-destructive">
            <CircleAlert
              aria-hidden="true"
              size={15}
              className="mr-1 inline-block align-text-bottom"
            />
            {message}
          </p>
        )}
      </div>
    );
  }
  async function submit(data: CommunityCreationRequestInput) {
    if (!user) return;
    setIssue('');
    const result = await supabase.from('community_requests').insert({
      id: requestId,
      requested_by_user_id: user.id,
      proposed_name: data.proposed_name,
      proposed_type: data.proposed_type,
      college_affiliation: data.college_affiliation || null,
      proposed_address: data.address,
      proposed_delivery_pickup_point: data.proposed_delivery_pickup_point,
      proposed_taxi_pickup_point: data.proposed_taxi_pickup_point,
      latitude: pin?.lat ?? null,
      longitude: pin?.lng ?? null,
    });
    if (result.error) {
      if (result.error.code === '23505') {
        const existing = await supabase
          .from('community_requests')
          .select('proposed_name')
          .eq('id', requestId)
          .eq('requested_by_user_id', user.id)
          .maybeSingle();
        if (existing.data) {
          setSubmitted(existing.data.proposed_name);
          return;
        }
      }
      setIssue(
        'Your request couldn’t be confirmed. Your details are still here. Try submitting again.'
      );
      return;
    }
    setSubmitted(data.proposed_name);
  }

  return (
    <PageContainer maxWidth="md">
      <Link
        to="/communities"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-primary"
      >
        <ArrowLeft size={16} />
        Residences
      </Link>
      <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Request a residence</h1>
      <p className="mb-6 mt-2 text-sm leading-relaxed text-muted-foreground">
        Staff review the building and its pickup points before adding it to the directory.
      </p>
      {isLoading ? (
        <p role="status">
          <Info aria-hidden="true" size={15} className="mr-1 inline-block align-text-bottom" />{' '}
          Loading your account…
        </p>
      ) : !user ? (
        <section className="rounded-xl border bg-card p-6 sm:p-8">
          <Building2 className="mb-4 text-foreground" size={25} />
          <h2 className="text-xl font-bold">Add your building</h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            Sign in to request a hostel, PG or apartment. Have the street address, delivery desk and
            cab pickup point ready.
          </p>
          <Button
            className="mt-5 gap-2"
            onClick={() => {
              setIssue('');
              void signInWithGoogle().catch(() =>
                setIssue('Sign-in is unavailable. Please try again.')
              );
            }}
          >
            Continue with Google <ArrowRight size={16} />
          </Button>
          {issue && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              <CircleAlert
                aria-hidden="true"
                size={15}
                className="mr-1 inline-block align-text-bottom"
              />
              {issue}
            </p>
          )}
        </section>
      ) : submitted ? (
        <section className="rounded-xl border bg-card p-6 sm:p-8">
          <CheckCircle2 className="mb-4 text-success" size={25} />
          <h2 className="text-xl font-bold" role="status">
            Request received
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Staff will review {submitted}. Check your notifications for their decision.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/communities">Browse residences</Link>
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setSubmitted('');
                setRequestId(crypto.randomUUID());
                form.reset();
                setPin(null);
              }}
            >
              Request another building
            </Button>
          </div>
        </section>
      ) : (
        <form
          noValidate
          onSubmit={form.handleSubmit(submit)}
          className="divide-y rounded-xl border bg-card"
        >
          <fieldset disabled={isSubmitting} className="space-y-4 p-5 sm:p-6">
            <legend className="sr-only">Building details</legend>
            <h2 className="text-lg font-bold">Building details</h2>
            <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
              {field('proposed_name', 'Residence name', 'Sunrise PG, Block B')}
              <div className="space-y-1.5">
                <Label htmlFor="proposed_type">Building type</Label>
                <select
                  id="proposed_type"
                  {...register('proposed_type')}
                  className="h-11 w-full rounded-lg border border-input bg-card px-3 text-sm"
                >
                  <option value="hostel">Hostel</option>
                  <option value="pg">Paying guest</option>
                  <option value="apartment">Apartment</option>
                  <option value="other">Other residence</option>
                </select>
              </div>
            </div>
            {field(
              'college_affiliation',
              'College affiliation (optional)',
              'College or university'
            )}
            {field('address', 'Street address', 'Street, area and city')}
            <MapAddressPicker
              value={pin}
              existingCommunities={directory.data}
              onChange={(loc) => {
                setPin(loc);
                if (loc.address) form.setValue('address', loc.address, { shouldValidate: true });
              }}
            />
            {nearby && (
              <p role="status" className="rounded-lg border bg-muted px-3 py-2 text-sm">
                <Info
                  aria-hidden="true"
                  size={15}
                  className="mr-1 inline-block align-text-bottom"
                />
                Already listed nearby:{' '}
                <Link
                  className="font-semibold text-primary underline"
                  to={'/communities/' + nearby.id}
                >
                  {nearby.name}
                </Link>
                . Continue if this is a different building.
              </p>
            )}
          </fieldset>
          <fieldset disabled={isSubmitting} className="space-y-4 p-5 sm:p-6">
            <legend className="sr-only">Pickup points</legend>
            <h2 className="text-lg font-bold">Pickup points</h2>
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <LockKeyhole size={16} className="mt-0.5" />
              Staff review these directions for the residents-only gate panel.
            </p>
            {field(
              'proposed_delivery_pickup_point',
              'Delivery pickup point',
              'Gate 1 security desk'
            )}
            {field('proposed_taxi_pickup_point', 'Cab pickup point', 'Curb outside the main gate')}
          </fieldset>
          <div className="p-5 sm:p-6">
            {issue && (
              <p role="alert" className="mb-3 text-sm text-destructive">
                <CircleAlert
                  aria-hidden="true"
                  size={15}
                  className="mr-1 inline-block align-text-bottom"
                />
                {issue}
              </p>
            )}
            <Button type="submit" disabled={isSubmitting} className="gap-2">
              {isSubmitting ? 'Submitting…' : 'Submit for review'} <ArrowRight size={16} />
            </Button>
          </div>
        </form>
      )}
    </PageContainer>
  );
}
