BEGIN;

CREATE TABLE public.admin_contributor_delete_authorizations (
  token_hash bytea PRIMARY KEY,
  actor_user_id uuid NOT NULL,
  actor_admin_id uuid NOT NULL,
  actor_role text NOT NULL,
  contributor_id uuid NOT NULL,
  reason text,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);

CREATE INDEX ON public.admin_contributor_delete_authorizations (expires_at);
ALTER TABLE public.admin_contributor_delete_authorizations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_contributor_delete_authorizations FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.admin_prepare_contributor_soft_delete(
  p_contributor_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_admin_id uuid;
  v_role text;
  v_token bytea;
BEGIN
  IF p_contributor_id IS NULL OR length(p_reason) > 500 THEN
    RAISE EXCEPTION 'Invalid contributor deletion request';
  END IF;

  SELECT au.id, au.role INTO v_admin_id, v_role
  FROM public.admin_users AS au
  WHERE au.auth_uid = auth.uid()::text
    AND au.user_id = auth.uid()
    AND au.status = 'active'
    AND au.role IN ('CEO', 'PLATFORM_ADMIN')
  FOR SHARE;

  IF v_admin_id IS NULL THEN
    RAISE EXCEPTION 'Only the CEO or a platform admin may delete contributors';
  END IF;

  DELETE FROM public.admin_contributor_delete_authorizations
  WHERE expires_at <= clock_timestamp();

  v_token := extensions.gen_random_bytes(32);
  INSERT INTO public.admin_contributor_delete_authorizations (
    token_hash, actor_user_id, actor_admin_id, actor_role, contributor_id, reason, expires_at
  ) VALUES (
    pg_catalog.sha256(v_token), auth.uid(), v_admin_id, v_role, p_contributor_id, p_reason,
    clock_timestamp() + interval '60 seconds'
  );
  RETURN pg_catalog.encode(v_token, 'hex');
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_prepare_contributor_soft_delete(uuid, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_prepare_contributor_soft_delete(uuid, text) TO authenticated;

CREATE FUNCTION public.admin_rpc_write_audit(
  p_admin_id uuid,
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_city_id uuid,
  p_metadata jsonb,
  p_write_override boolean DEFAULT true
)
RETURNS void
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
DECLARE
  v_role text;
BEGIN
  SELECT au.role INTO v_role
  FROM public.admin_users AS au
  WHERE au.id = p_admin_id
    AND au.auth_uid = auth.uid()::text
    AND au.user_id = auth.uid()
    AND au.status = 'active'
  FOR SHARE;
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Active admin account not found for the current user';
  END IF;

  INSERT INTO public.admin_action_logs (
    actor_user_id, actor_admin_id, actor_role, action, domain, entity_type, entity_id, metadata
  ) VALUES (
    auth.uid(), p_admin_id, v_role, p_action,
    CASE p_entity_type WHEN 'city' THEN 'cities' ELSE 'safety' END,
    p_entity_type, p_entity_id,
    CASE WHEN jsonb_typeof(p_metadata) = 'object' THEN p_metadata
         WHEN p_metadata IS NULL THEN '{}'::jsonb
         ELSE jsonb_build_object('legacy_metadata', p_metadata) END
      || jsonb_build_object('city_id', p_city_id)
  );

  IF p_write_override THEN
    INSERT INTO public.admin_override_logs (admin_id, action, target_type, target_id, city_id, metadata)
    VALUES (p_admin_id, p_action, p_entity_type, p_entity_id::text, p_city_id, p_metadata);
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_rpc_write_audit(uuid, text, text, uuid, uuid, jsonb, boolean)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_create_city(
  p_name text,
  p_slug text,
  p_domain text,
  p_status text,
  p_incorporated_year integer,
  p_country text,
  p_state_province text,
  p_latitude double precision,
  p_longitude double precision,
  p_population integer
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_id uuid;
  v_admin_id uuid;
BEGIN
  SELECT au.id INTO v_admin_id
  FROM public.admin_users AS au
  WHERE au.auth_uid = auth.uid()::text
    AND au.user_id = auth.uid()
    AND au.status = 'active'
    AND au.role IN ('CEO', 'PLATFORM_ADMIN')
  FOR SHARE;
  IF v_admin_id IS NULL THEN
    RAISE EXCEPTION 'Active platform administrator required';
  END IF;

  INSERT INTO public.cities (
    name, slug, domain, status, incorporated_year, country,
    state_province, latitude, longitude, population
  )
  VALUES (
    p_name, p_slug, p_domain, p_status, p_incorporated_year, p_country,
    p_state_province, p_latitude, p_longitude, p_population
  )
  RETURNING id INTO v_id;

  PERFORM public.admin_rpc_write_audit(v_admin_id, 'create_city', 'city', v_id, v_id, '{}'::jsonb, false);
  RETURN v_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_create_city(
  text, text, text, text, integer, text, text, double precision, double precision, integer
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_create_city(
  text, text, text, text, integer, text, text, double precision, double precision, integer
) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_soft_delete_contributor(
  p_contributor_id uuid,
  p_actor_user_id uuid,
  p_actor_admin_id uuid,
  p_actor_role text,
  p_reason text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_city_id uuid;
  v_token text;
BEGIN
  IF p_actor_role IS NULL OR p_actor_role NOT IN ('CEO', 'PLATFORM_ADMIN')
     OR (auth.uid() IS NOT NULL AND auth.uid() IS DISTINCT FROM p_actor_user_id)
     OR NOT EXISTS (
       SELECT 1
       FROM public.admin_users AS au
       WHERE au.id = p_actor_admin_id
         AND au.auth_uid = p_actor_user_id::text
         AND au.user_id = p_actor_user_id
         AND au.status = 'active'
         AND au.role = p_actor_role
       FOR SHARE
     ) THEN
    RAISE EXCEPTION 'Only the CEO or a platform admin may delete contributors';
  END IF;

  v_token := NULLIF(current_setting('request.headers', true), '')::jsonb
    ->> 'x-admin-delete-authorization';
  IF v_token IS NULL OR v_token !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid or expired contributor deletion authorization';
  END IF;

  DELETE FROM public.admin_contributor_delete_authorizations AS a
  WHERE a.token_hash = pg_catalog.sha256(pg_catalog.decode(v_token, 'hex'))
    AND a.actor_user_id = p_actor_user_id
    AND a.actor_admin_id = p_actor_admin_id
    AND a.actor_role = p_actor_role
    AND a.contributor_id = p_contributor_id
    AND a.reason IS NOT DISTINCT FROM p_reason
    AND a.expires_at > clock_timestamp()
    AND a.revoked_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or expired contributor deletion authorization';
  END IF;

  UPDATE public.contributors AS c
  SET deleted_at = now(),
      deleted_by = p_actor_user_id,
      is_active = false,
      updated_by = p_actor_user_id,
      updated_at = now()
  WHERE c.id = p_contributor_id
    AND c.deleted_at IS NULL
  RETURNING c.city_id INTO v_city_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contributor not found or already deleted';
  END IF;

  INSERT INTO public.admin_action_logs (
    actor_user_id, actor_admin_id, actor_role, action, domain, entity_type, entity_id, metadata
  ) VALUES (
    p_actor_user_id, p_actor_admin_id, p_actor_role, 'contributor_soft_deleted',
    'contributors', 'contributor', p_contributor_id,
    jsonb_build_object(
      'city_id', v_city_id,
      'reason', p_reason,
      'soft_delete', true
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_soft_delete_contributor(uuid, uuid, uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_soft_delete_contributor(uuid, uuid, uuid, text, text)
  TO service_role;

-- Reconcile the standalone RPC definitions without changing their signatures.

CREATE OR REPLACE FUNCTION public.admin_create_city(
    name text,
    slug text,
    domain text,
    status text,
    incorporated_year integer,
    country text,
    state_province text,
    latitude double precision,
    longitude double precision,
    population integer,
    metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_admin_id uuid;
    v_city_id uuid;
BEGIN
    SELECT au.id
    INTO v_admin_id
    FROM public.admin_users AS au
    WHERE au.auth_uid = auth.uid()::text
      AND au.user_id = auth.uid()
      AND au.role IN ('CEO', 'PLATFORM_ADMIN')
      AND au.status = 'active'
    FOR SHARE;

    IF v_admin_id IS NULL THEN
        RAISE EXCEPTION 'Active admin account not found for the current user';
    END IF;

    INSERT INTO public.cities (
        name, slug, domain, status, incorporated_year, country,
        state_province, latitude, longitude, population, updated_by, updated_at
    )
    VALUES (
        name, slug, COALESCE(domain, ''), status, incorporated_year, country,
        state_province, latitude, longitude, population, auth.uid(), now()
    )
    RETURNING id INTO v_city_id;

    PERFORM public.admin_rpc_write_audit(
        v_admin_id, 'create_city', 'city', v_city_id, v_city_id,
        COALESCE(metadata, jsonb_build_object('city_id', v_city_id))
    );

    RETURN v_city_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_create_city(text, text, text, text, integer, text, text, double precision, double precision, integer, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_city(text, text, text, text, integer, text, text, double precision, double precision, integer, jsonb) TO authenticated, service_role;



CREATE OR REPLACE FUNCTION public.admin_delete_city(
    city_id uuid,
    metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_admin_id uuid;
BEGIN
    SELECT au.id INTO v_admin_id FROM public.admin_users AS au
    WHERE au.auth_uid = auth.uid()::text
      AND au.user_id = auth.uid()
      AND au.role IN ('CEO', 'PLATFORM_ADMIN') AND au.status = 'active'
    FOR SHARE;
    IF v_admin_id IS NULL THEN RAISE EXCEPTION 'Active admin account not found for the current user'; END IF;

    DELETE FROM public.cities WHERE id = city_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'City not found'; END IF;

    PERFORM public.admin_rpc_write_audit(v_admin_id, 'delete_city', 'city', city_id, city_id, COALESCE(metadata, jsonb_build_object('city_id', city_id)));
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_delete_city(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_city(uuid, jsonb) TO authenticated, service_role;



CREATE OR REPLACE FUNCTION public.admin_freeze_city(
    city_id uuid,
    metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_admin_id uuid;
BEGIN
    SELECT au.id INTO v_admin_id FROM public.admin_users AS au
    WHERE au.auth_uid = auth.uid()::text
      AND au.user_id = auth.uid()
      AND au.role IN ('CEO', 'PLATFORM_ADMIN') AND au.status = 'active'
    FOR SHARE;
    IF v_admin_id IS NULL THEN RAISE EXCEPTION 'Active admin account not found for the current user'; END IF;

    UPDATE public.cities SET status = 'frozen', updated_by = auth.uid(), updated_at = now() WHERE id = city_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'City not found'; END IF;

    PERFORM public.admin_rpc_write_audit(v_admin_id, 'freeze_city', 'city', city_id, city_id, COALESCE(metadata, jsonb_build_object('city_id', city_id)));
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_freeze_city(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_freeze_city(uuid, jsonb) TO authenticated, service_role;



CREATE OR REPLACE FUNCTION public.admin_hide_city(
    city_id uuid,
    metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_admin_id uuid;
BEGIN
    SELECT au.id INTO v_admin_id FROM public.admin_users AS au
    WHERE au.auth_uid = auth.uid()::text
      AND au.user_id = auth.uid()
      AND au.role IN ('CEO', 'PLATFORM_ADMIN') AND au.status = 'active'
    FOR SHARE;
    IF v_admin_id IS NULL THEN RAISE EXCEPTION 'Active admin account not found for the current user'; END IF;

    UPDATE public.cities SET status = 'draft', updated_by = auth.uid(), updated_at = now() WHERE id = city_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'City not found'; END IF;

    PERFORM public.admin_rpc_write_audit(v_admin_id, 'hide_city', 'city', city_id, city_id, COALESCE(metadata, jsonb_build_object('city_id', city_id)));
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_hide_city(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_hide_city(uuid, jsonb) TO authenticated, service_role;



CREATE OR REPLACE FUNCTION public.admin_republish_city(
    city_id uuid,
    metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_admin_id uuid;
BEGIN
    SELECT au.id INTO v_admin_id FROM public.admin_users AS au
    WHERE au.auth_uid = auth.uid()::text
      AND au.user_id = auth.uid()
      AND au.role IN ('CEO', 'PLATFORM_ADMIN') AND au.status = 'active'
    FOR SHARE;
    IF v_admin_id IS NULL THEN RAISE EXCEPTION 'Active admin account not found for the current user'; END IF;

    UPDATE public.cities SET status = 'published', updated_by = auth.uid(), updated_at = now() WHERE id = city_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'City not found'; END IF;

    PERFORM public.admin_rpc_write_audit(v_admin_id, 'republish_city', 'city', city_id, city_id, COALESCE(metadata, jsonb_build_object('city_id', city_id)));
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_republish_city(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_republish_city(uuid, jsonb) TO authenticated, service_role;



CREATE OR REPLACE FUNCTION public.admin_unfreeze_city(
    city_id uuid,
    metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_admin_id uuid;
BEGIN
    SELECT au.id INTO v_admin_id FROM public.admin_users AS au
    WHERE au.auth_uid = auth.uid()::text
      AND au.user_id = auth.uid()
      AND au.role IN ('CEO', 'PLATFORM_ADMIN') AND au.status = 'active'
    FOR SHARE;
    IF v_admin_id IS NULL THEN RAISE EXCEPTION 'Active admin account not found for the current user'; END IF;

    UPDATE public.cities SET status = 'draft', updated_by = auth.uid(), updated_at = now() WHERE id = city_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'City not found'; END IF;

    PERFORM public.admin_rpc_write_audit(v_admin_id, 'unfreeze_city', 'city', city_id, city_id, COALESCE(metadata, jsonb_build_object('city_id', city_id)));
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_unfreeze_city(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_unfreeze_city(uuid, jsonb) TO authenticated, service_role;



CREATE OR REPLACE FUNCTION public.admin_update_city(
    city_id uuid,
    name text,
    slug text,
    domain text,
    status text,
    incorporated_year integer,
    country text,
    state_province text,
    latitude double precision,
    longitude double precision,
    population integer,
    metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_admin_id uuid;
    -- Local copies avoid ambiguity between parameter names and column names below.
    v_city_id uuid := city_id;
    v_name text := name;
    v_slug text := slug;
    v_domain text := domain;
    v_status text := status;
    v_incorporated_year integer := incorporated_year;
    v_country text := country;
    v_state_province text := state_province;
    v_latitude double precision := latitude;
    v_longitude double precision := longitude;
    v_population integer := population;
    v_metadata jsonb := metadata;
BEGIN
    SELECT au.id
    INTO v_admin_id
    FROM public.admin_users AS au
    WHERE au.auth_uid = auth.uid()::text
      AND au.user_id = auth.uid()
      AND au.role IN ('CEO', 'PLATFORM_ADMIN')
      AND au.status = 'active'
    FOR SHARE;

    IF v_admin_id IS NULL THEN
        RAISE EXCEPTION 'Active admin account not found for the current user';
    END IF;

    UPDATE public.cities AS c
    SET
        name = v_name,
        slug = v_slug,
        domain = COALESCE(v_domain, ''),
        status = v_status,
        incorporated_year = v_incorporated_year,
        country = v_country,
        state_province = v_state_province,
        latitude = v_latitude,
        longitude = v_longitude,
        population = v_population,
        updated_by = auth.uid(),
        updated_at = now()
    WHERE c.id = v_city_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'City not found';
    END IF;

    PERFORM public.admin_rpc_write_audit(
        v_admin_id, 'update_city', 'city', v_city_id, v_city_id,
        COALESCE(v_metadata, jsonb_build_object('city_id', v_city_id))
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_update_city(uuid, text, text, text, text, integer, text, text, double precision, double precision, integer, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_city(uuid, text, text, text, text, integer, text, text, double precision, double precision, integer, jsonb) TO authenticated, service_role;



CREATE OR REPLACE FUNCTION public.admin_freeze_story(
    story_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_admin_id uuid;
    v_city_id uuid;
BEGIN
    -- Validate active admin
    SELECT au.id
    INTO v_admin_id
    FROM public.admin_users AS au
    WHERE au.auth_uid = auth.uid()::text
      AND au.user_id = auth.uid()
      AND au.role = 'CEO'
      AND au.status = 'active'
    FOR SHARE;

    IF v_admin_id IS NULL THEN
        RAISE EXCEPTION 'Active admin account not found for the current user';
    END IF;

    -- Derive city_id from the story itself
    SELECT cs.city_id
    INTO v_city_id
    FROM public.civic_stories AS cs
    WHERE cs.id = story_id;

    IF v_city_id IS NULL THEN
        RAISE EXCEPTION 'Story not found';
    END IF;

    -- Update story
    UPDATE public.civic_stories AS cs
    SET is_frozen = true,
        updated_by = auth.uid(),
        updated_at = now()
    WHERE cs.id = story_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Story not found';
    END IF;

    PERFORM public.admin_rpc_write_audit(
        v_admin_id, 'freeze_story', 'story', story_id, v_city_id,
        jsonb_build_object('story_id', story_id, 'city_id', v_city_id)
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_freeze_story(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_freeze_story(uuid) TO service_role;



CREATE OR REPLACE FUNCTION public.admin_hide_story(
    story_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_admin_id uuid;
    v_city_id uuid;
BEGIN
    -- Validate active admin
    SELECT au.id
    INTO v_admin_id
    FROM public.admin_users AS au
    WHERE au.auth_uid = auth.uid()::text
      AND au.user_id = auth.uid()
      AND au.role IN ('CEO', 'PLATFORM_ADMIN', 'CITY_ADMIN')
      AND au.status = 'active'
    FOR SHARE;

    IF v_admin_id IS NULL THEN
        RAISE EXCEPTION 'Active admin account not found for the current user';
    END IF;

    -- Derive city_id from the story itself
    SELECT cs.city_id
    INTO v_city_id
    FROM public.civic_stories AS cs
    WHERE cs.id = story_id
    FOR UPDATE;

    IF v_city_id IS NULL THEN
        RAISE EXCEPTION 'Story not found';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.admin_users AS au
        WHERE au.id = v_admin_id AND au.role = 'CITY_ADMIN'
          AND NOT COALESCE(v_city_id = ANY(au.city_ids), false)
    ) THEN
        RAISE EXCEPTION 'Story is outside the administrator city scope';
    END IF;

    -- Update story
    UPDATE public.civic_stories AS cs
    SET is_published = false,
        updated_by = auth.uid(),
        updated_at = now()
    WHERE cs.id = story_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Story not found';
    END IF;

    PERFORM public.admin_rpc_write_audit(
        v_admin_id, 'hide_story', 'story', story_id, v_city_id,
        jsonb_build_object('story_id', story_id, 'city_id', v_city_id)
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_hide_story(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_hide_story(uuid) TO service_role;



CREATE OR REPLACE FUNCTION public.admin_unfreeze_story(
    story_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_admin_id uuid;
    v_city_id uuid;
BEGIN
    -- Validate active admin
    SELECT au.id
    INTO v_admin_id
    FROM public.admin_users AS au
    WHERE au.auth_uid = auth.uid()::text
      AND au.user_id = auth.uid()
      AND au.role = 'CEO'
      AND au.status = 'active'
    FOR SHARE;

    IF v_admin_id IS NULL THEN
        RAISE EXCEPTION 'Active admin account not found for the current user';
    END IF;

    -- Derive city_id from the story itself
    SELECT cs.city_id
    INTO v_city_id
    FROM public.civic_stories AS cs
    WHERE cs.id = story_id;

    IF v_city_id IS NULL THEN
        RAISE EXCEPTION 'Story not found';
    END IF;

    -- Update story
    UPDATE public.civic_stories AS cs
    SET is_frozen = false,
        updated_by = auth.uid(),
        updated_at = now()
    WHERE cs.id = story_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Story not found';
    END IF;

    PERFORM public.admin_rpc_write_audit(
        v_admin_id, 'unfreeze_story', 'story', story_id, v_city_id,
        jsonb_build_object('story_id', story_id, 'city_id', v_city_id)
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_unfreeze_story(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_unfreeze_story(uuid) TO service_role;



-- Legacy publication/deletion RPC: keep all application roles denied.

CREATE OR REPLACE FUNCTION public.admin_republish_story(
    story_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_admin_id uuid;
    v_city_id uuid;
BEGIN
    -- Validate active admin
    SELECT au.id
    INTO v_admin_id
    FROM public.admin_users AS au
    WHERE au.auth_uid = auth.uid()::text
      AND au.user_id = auth.uid()
      AND au.status = 'active'
    FOR SHARE;

    IF v_admin_id IS NULL THEN
        RAISE EXCEPTION 'Active admin account not found for the current user';
    END IF;

    -- Derive city_id from the story itself
    SELECT cs.city_id
    INTO v_city_id
    FROM public.civic_stories AS cs
    WHERE cs.id = story_id;

    IF v_city_id IS NULL THEN
        RAISE EXCEPTION 'Story not found';
    END IF;

    -- Update story
    UPDATE public.civic_stories AS cs
    SET is_published = true,
        updated_by = auth.uid(),
        updated_at = now()
    WHERE cs.id = story_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Story not found';
    END IF;

    PERFORM public.admin_rpc_write_audit(
        v_admin_id, 'republish_story', 'story', story_id, v_city_id,
        jsonb_build_object('story_id', story_id, 'city_id', v_city_id)
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_republish_story(uuid) FROM PUBLIC, anon, authenticated, service_role;



-- Legacy publication/deletion RPC: keep all application roles denied.

CREATE OR REPLACE FUNCTION public.admin_update_story_status(
    story_id uuid,
    action text,
    metadata jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_admin_id uuid;
    v_city_id uuid;
BEGIN
    -- Validate active admin
    SELECT au.id
    INTO v_admin_id
    FROM public.admin_users AS au
    WHERE au.auth_uid = auth.uid()::text
      AND au.user_id = auth.uid()
      AND au.status = 'active'
    FOR SHARE;

    IF v_admin_id IS NULL THEN
        RAISE EXCEPTION 'Active admin account not found for the current user';
    END IF;

    -- Derive city_id from the story itself
    SELECT cs.city_id
    INTO v_city_id
    FROM public.civic_stories AS cs
    WHERE cs.id = story_id;

    IF v_city_id IS NULL THEN
        RAISE EXCEPTION 'Story not found';
    END IF;

    -- Update story
    UPDATE public.civic_stories AS cs
    SET
        is_published = CASE
            WHEN action = 'republish' THEN true
            WHEN action = 'hide' THEN false
            ELSE cs.is_published
        END,
        is_frozen = CASE
            WHEN action = 'freeze' THEN true
            WHEN action = 'unfreeze' THEN false
            ELSE cs.is_frozen
        END,
        updated_by = auth.uid(),
        updated_at = now()
    WHERE cs.id = story_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Story not found';
    END IF;

    -- Delete branch
    IF action = 'delete' THEN
        DELETE FROM public.civic_stories
        WHERE id = story_id;

        PERFORM public.admin_rpc_write_audit(v_admin_id, 'delete_story', 'story', story_id, v_city_id, metadata);

        RETURN;
    END IF;

    PERFORM public.admin_rpc_write_audit(v_admin_id, action, 'story', story_id, v_city_id, metadata);
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_update_story_status(uuid, text, jsonb) FROM PUBLIC, anon, authenticated, service_role;

DO $audit_ownership$
DECLARE
  v_function record;
  v_helper regprocedure := 'public.admin_rpc_write_audit(uuid,text,text,uuid,uuid,jsonb,boolean)'::regprocedure;
BEGIN
  FOR v_function IN
    SELECT p.oid, p.proowner
    FROM pg_catalog.pg_proc AS p
    JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'admin_create_city', 'admin_delete_city', 'admin_freeze_city', 'admin_hide_city',
        'admin_republish_city', 'admin_unfreeze_city', 'admin_update_city',
        'admin_freeze_story', 'admin_hide_story', 'admin_unfreeze_story',
        'admin_republish_story', 'admin_update_story_status'
      )
  LOOP
    IF NOT pg_catalog.has_function_privilege(v_function.proowner, v_helper, 'EXECUTE') THEN
      RAISE EXCEPTION 'Owner of % cannot execute the private audit helper', v_function.oid::regprocedure;
    END IF;
  END LOOP;
END;
$audit_ownership$;

COMMIT;
