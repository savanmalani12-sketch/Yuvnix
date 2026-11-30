-- Apply after schema.sql and cart_features_and_notifications.sql.
BEGIN;

-- Serialize item writes at the cart, in the same order as a host closing it.
CREATE OR REPLACE FUNCTION public.enforce_cart_item_lock()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    parent public.group_carts%ROWTYPE;
    cart uuid := CASE WHEN TG_OP = 'DELETE' THEN OLD.cart_id ELSE NEW.cart_id END;
BEGIN
    SELECT * INTO parent FROM public.group_carts WHERE id = cart FOR UPDATE;
    IF NOT FOUND THEN
        IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
        RAISE EXCEPTION 'Cart could not be found.';
    END IF;
    IF TG_OP = 'UPDATE' AND
       (OLD.item_name, OLD.quantity, OLD.unit_price_estimate, OLD.notes, OLD.cart_id, OLD.added_by_user_id)
       IS NOT DISTINCT FROM
       (NEW.item_name, NEW.quantity, NEW.unit_price_estimate, NEW.notes, NEW.cart_id, NEW.added_by_user_id) THEN
        IF parent.status = 'cancelled' THEN RAISE EXCEPTION 'This cart was cancelled.'; END IF;
        RETURN NEW;
    END IF;
    IF parent.status <> 'open' OR parent.lock_at <= clock_timestamp() THEN
        RAISE EXCEPTION 'This cart has locked. Its item list is closed.';
    END IF;
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

LOCK TABLE public.cart_items, public.group_carts IN SHARE ROW EXCLUSIVE MODE;
-- Older carts stored the host estimate separately. Keep it for carts without
-- host item rows. Carts with itemized host orders already include that amount.
DO $$
BEGIN
    IF to_regprocedure('public.create_group_cart_with_items(uuid,uuid,text,text,integer,numeric,text,jsonb)') IS NULL THEN
        UPDATE public.group_carts gc SET total_estimated_amount =
            COALESCE((SELECT sum(ci.quantity * ci.unit_price_estimate) FROM public.cart_items ci WHERE ci.cart_id = gc.id), 0) +
            CASE WHEN EXISTS (SELECT 1 FROM public.cart_items ci WHERE ci.cart_id = gc.id AND ci.added_by_user_id = gc.created_by_user_id)
                 THEN 0 ELSE gc.host_initial_amount END;
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_cart_total_estimated_amount()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    adjustment numeric := 0;
    cart uuid := CASE WHEN TG_OP = 'DELETE' THEN OLD.cart_id ELSE NEW.cart_id END;
BEGIN
    IF TG_OP <> 'INSERT' THEN
        adjustment := adjustment - OLD.quantity * coalesce(OLD.unit_price_estimate, 0);
    END IF;
    IF TG_OP <> 'DELETE' THEN
        adjustment := adjustment + NEW.quantity * coalesce(NEW.unit_price_estimate, 0);
    END IF;
    UPDATE public.group_carts SET total_estimated_amount = total_estimated_amount + adjustment, updated_at = now()
    WHERE id = cart;
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_group_cart_with_items(
    p_id uuid, p_community_id uuid, p_title text, p_store text, p_lock_minutes integer,
    p_target numeric, p_pickup text, p_items jsonb
) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
    caller uuid := auth.uid();
    initial_total numeric;
    created_id uuid;
BEGIN
    IF caller IS NULL OR NOT public.is_community_member(p_community_id) THEN
        RAISE EXCEPTION 'Join this residence before starting a cart.';
    END IF;
    IF coalesce(length(trim(p_title)), 0) NOT BETWEEN 3 AND 120
        OR coalesce(length(trim(p_store)), 0) NOT BETWEEN 1 AND 80
        OR coalesce(p_lock_minutes, 0) NOT IN (15,30,45,60,120)
        OR coalesce(p_target, 0) NOT BETWEEN 0.01 AND 9999999
        OR coalesce(length(p_pickup), 0) > 400 THEN
        RAISE EXCEPTION 'Check the cart title, store, minimum and lock time.';
    END IF;
    IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Add your first item.'; END IF;
    IF jsonb_array_length(p_items) NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION 'Add between 1 and 50 items.'; END IF;
    IF EXISTS (
        SELECT 1 FROM jsonb_to_recordset(p_items) AS i(name text, quantity integer, price numeric, notes text)
        WHERE coalesce(length(trim(i.name)), 0) NOT BETWEEN 1 AND 120 OR coalesce(i.quantity, 0) NOT BETWEEN 1 AND 99
           OR i.price IS NULL OR i.price NOT BETWEEN 0 AND 999999 OR round(i.price, 2) <> i.price OR coalesce(length(i.notes), 0) > 400
    ) THEN RAISE EXCEPTION 'Check each item name, quantity and estimated price.'; END IF;

    SELECT sum(i.quantity * i.price) INTO initial_total
    FROM jsonb_to_recordset(p_items) AS i(quantity integer, price numeric);

    INSERT INTO public.group_carts (id, community_id, created_by_user_id, title, store_name, lock_at,
        target_amount, pickup_instructions, host_initial_amount, total_estimated_amount)
    VALUES (p_id, p_community_id, caller, trim(p_title), trim(p_store), now() + make_interval(mins => p_lock_minutes),
        p_target, nullif(trim(p_pickup), ''), initial_total, 0)
    ON CONFLICT (id) DO NOTHING RETURNING id INTO created_id;

    IF created_id IS NULL THEN
        IF EXISTS (SELECT 1 FROM public.group_carts WHERE id = p_id AND created_by_user_id = caller AND community_id = p_community_id) THEN
            RETURN p_id;
        END IF;
        RAISE EXCEPTION 'This cart could not be created. Please reopen the form.';
    END IF;

    INSERT INTO public.cart_items (cart_id, added_by_user_id, item_name, quantity, unit_price_estimate, notes)
    SELECT created_id, caller, trim(i.name), i.quantity, i.price, nullif(trim(i.notes), '')
    FROM jsonb_to_recordset(p_items) AS i(name text, quantity integer, price numeric, notes text);
    RETURN created_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_group_cart_with_items(uuid,uuid,text,text,integer,numeric,text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_group_cart_with_items(uuid,uuid,text,text,integer,numeric,text,jsonb) TO authenticated;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime' AND NOT puballtables) THEN
        IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'cart_messages') THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.cart_messages;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'group_carts') THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.group_carts;
        END IF;
    END IF;
END;
$$;
COMMIT;
