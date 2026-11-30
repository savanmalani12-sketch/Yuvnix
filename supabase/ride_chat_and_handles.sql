-- Apply after schema.sql. Existing grants on the reservation procedure are retained.
BEGIN;

-- The base schema may have revoked the UUID default on public-schema installs.
DO $$
BEGIN
    IF to_regprocedure('public.uuid_generate_v4()') IS NOT NULL THEN
        GRANT EXECUTE ON FUNCTION public.uuid_generate_v4() TO authenticated;
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.request_ride_seats(
    p_ride_id UUID,
    p_seats_requested INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_available INT;
    v_status shared_ride_status;
    v_departure TIMESTAMPTZ;
    v_host_id UUID;
    v_community_id UUID;
    v_rider_handle TEXT;
    v_existing_status ride_participant_status;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Active user session required.';
    END IF;

    IF p_seats_requested <= 0 OR p_seats_requested > 4 THEN
        RAISE EXCEPTION 'Invalid seat request: Must reserve between 1 and 4 seats.';
    END IF;

    -- Lock Hierarchy Level 1: Lock parent shared_rides row with FOR SHARE.
    -- Conflicts with concurrent ride cancellation/closure (FOR NO KEY UPDATE / FOR UPDATE).
    SELECT available_seats, status, departure_time, created_by_user_id, community_id
    INTO v_available, v_status, v_departure, v_host_id, v_community_id
    FROM public.shared_rides
    WHERE id = p_ride_id
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Ride offer does not exist.';
    END IF;

    IF v_host_id = v_user_id THEN
        RAISE EXCEPTION 'Ride hosts cannot request seats on their own ride.';
    END IF;

    IF NOT public.is_community_member(v_community_id) AND NOT public.is_staff_or_admin() THEN
        RAISE EXCEPTION 'Unauthorized: Only active community members can request seats on this ride.';
    END IF;

    -- Direct comparison of TIMESTAMPTZ against now()
    IF v_status != 'open'::shared_ride_status OR v_departure <= now() THEN
        RAISE EXCEPTION 'Ride is no longer accepting reservation requests.';
    END IF;

    IF v_available < p_seats_requested THEN
        RAISE EXCEPTION 'Insufficient seats available (Requested: %, Available: %).', p_seats_requested, v_available;
    END IF;

    -- Lock Hierarchy Level 2: Atomic insert/reactivation backed by UNIQUE (ride_id, user_id)
    INSERT INTO public.ride_participants (ride_id, user_id, seats_reserved, status)
    VALUES (p_ride_id, v_user_id, p_seats_requested, 'pending'::ride_participant_status)
    ON CONFLICT (ride_id, user_id) DO UPDATE
    SET seats_reserved = EXCLUDED.seats_reserved,
        status = 'pending'::ride_participant_status,
        joined_at = now()
    WHERE ride_participants.status IN ('declined'::ride_participant_status, 'cancelled'::ride_participant_status);

    -- If no row was inserted or updated, evaluate conflict reason and abort transaction
    IF NOT FOUND THEN
        SELECT status INTO v_existing_status
        FROM public.ride_participants
        WHERE ride_id = p_ride_id AND user_id = v_user_id;

        IF v_existing_status = 'pending'::ride_participant_status THEN
            RAISE EXCEPTION 'A pending seat request is already active for this ride.';
        ELSIF v_existing_status = 'accepted'::ride_participant_status THEN
            RAISE EXCEPTION 'User already has an accepted reservation on this ride.';
        ELSE
            RAISE EXCEPTION 'Unable to register ride request due to concurrent state change.';
        END IF;
    END IF;

    -- Dispatch notification to the ride host ONLY upon successful registration
    SELECT '@' || username INTO v_rider_handle FROM public.profiles WHERE id = v_user_id;

    INSERT INTO public.notifications (user_id, type, title, body, link_url)
    VALUES (
        v_host_id,
        'ride_seat_requested'::notification_type,
        'Seat Reservation Request',
        COALESCE(v_rider_handle, '@resident') || ' requested ' || p_seats_requested || ' seat(s).',
        '/rides?ride=' || p_ride_id::text
    );

    RETURN jsonb_build_object(
        'success', true,
        'status', 'pending',
        'ride_id', p_ride_id,
        'seats_requested', p_seats_requested
    );
END;
$$;

-- Older requests stored the rider's display name in the notification body.
UPDATE public.notifications
SET body = 'A resident requested seats. Open the ride to view their request.'
WHERE type = 'ride_seat_requested' AND body NOT LIKE '@%';

-- Route older alerts to the focused ride in the list.
UPDATE public.notifications
SET link_url = '/rides?ride=' || substring(link_url from 8)
WHERE link_url ~ '^/rides/[0-9a-fA-F-]{36}$';

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
        AND NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'ride_messages'
        )
    THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.ride_messages;
    END IF;
END;
$$;

COMMIT;
