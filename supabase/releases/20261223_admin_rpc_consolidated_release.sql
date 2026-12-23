-- Consolidated production RPC release; source bodies are ordered and unchanged.
BEGIN;

-- Source: supabase/migrations/20261219000000_admin_rpc_reconciliation.sql
-- Source SHA-256: b66350e1dfaa5123f5b9654c641c767175a9544a51d526f232bc932dc89115ed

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


-- Source: supabase/migrations/20261219000001_admin_city_optional_domain.sql
-- Source SHA-256: d6888e0471cfb27213e2f53e506f73bcd3852cc31798026cb6bacc2e904a6434

DO $precondition$
BEGIN
  IF pg_catalog.to_regclass('public.admin_contributor_delete_authorizations') IS NULL
     OR pg_catalog.to_regprocedure('public.admin_prepare_contributor_soft_delete(uuid,text)') IS NULL
     OR pg_catalog.to_regprocedure('public.admin_rpc_write_audit(uuid,text,text,uuid,uuid,jsonb,boolean)') IS NULL
     OR pg_catalog.to_regprocedure('public.admin_create_city(text,text,text,text,integer,text,text,double precision,double precision,integer)') IS NULL
     OR pg_catalog.to_regprocedure('public.admin_create_city(text,text,text,text,integer,text,text,double precision,double precision,integer,jsonb)') IS NULL
     OR pg_catalog.to_regprocedure('public.admin_update_city(uuid,text,text,text,text,integer,text,text,double precision,double precision,integer,jsonb)') IS NULL THEN
    RAISE EXCEPTION 'Admin RPC reconciliation must be applied before the city domain correction';
  END IF;
END;
$precondition$;

ALTER TABLE public.cities ALTER COLUMN domain DROP NOT NULL;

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
    p_name, p_slug, NULLIF(p_domain, ''), p_status, p_incorporated_year, p_country,
    p_state_province, p_latitude, p_longitude, p_population
  )
  RETURNING id INTO v_id;

  PERFORM public.admin_rpc_write_audit(v_admin_id, 'create_city', 'city', v_id, v_id, '{}'::jsonb, false);
  RETURN v_id;
END;
$function$;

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
        name, slug, NULLIF(domain, ''), status, incorporated_year, country,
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
        domain = NULLIF(v_domain, ''),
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


-- Source: supabase/migrations/20261219000002_contributor_provisioning_delete_control.sql
-- Source SHA-256: 2058697379ba736213e40ddf127403169907b51ee1312d20a0fa668ea7a24ef4

CREATE TABLE public.contributor_provisioning_operations (
  operation_id uuid PRIMARY KEY,
  contributor_id uuid NOT NULL UNIQUE,
  token_hash bytea,
  actor_admin_id uuid NOT NULL,
  actor_user_id uuid NOT NULL,
  auth_user_id uuid UNIQUE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'completed', 'rolled_back')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  finished_at timestamptz,
  CHECK (expires_at > created_at),
  CHECK (
    (status IN ('completed', 'rolled_back') AND token_hash IS NULL)
    OR (status = 'pending' AND token_hash IS NOT NULL)
  )
);

CREATE INDEX contributor_provisioning_operations_expires_at_idx
  ON public.contributor_provisioning_operations (expires_at);
ALTER TABLE public.contributor_provisioning_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.contributor_provisioning_operations
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.guard_contributor_physical_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_operation_id uuid;
BEGIN
  IF pg_catalog.pg_trigger_depth() > 1 THEN
    RAISE EXCEPTION 'Contributor deletion through a cascading operation is blocked';
  END IF;

  BEGIN
    v_operation_id := NULLIF(
      pg_catalog.current_setting('app.contributor_provisioning_rollback', true),
      ''
    )::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'Invalid Contributor provisioning rollback context';
  END;

  IF v_operation_id IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.contributor_provisioning_operations AS operation
    WHERE operation.operation_id = v_operation_id
      AND operation.contributor_id = OLD.id
      AND operation.status = 'pending'
      AND operation.expires_at > pg_catalog.clock_timestamp()
  ) THEN
    RAISE EXCEPTION 'Contributor deletion requires a valid provisioning rollback';
  END IF;

  RETURN OLD;
END;
$function$;

REVOKE ALL ON FUNCTION public.guard_contributor_physical_delete()
  FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER contributors_require_provisioning_rollback
  BEFORE DELETE ON public.contributors
  FOR EACH ROW EXECUTE FUNCTION public.guard_contributor_physical_delete();

CREATE FUNCTION public.guard_contributor_auth_reference_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  IF pg_catalog.pg_trigger_depth() > 1
     AND OLD.auth_user_id IS DISTINCT FROM NEW.auth_user_id THEN
    RAISE EXCEPTION 'Contributor Auth reference changes through cascading operations are blocked';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.guard_contributor_auth_reference_change()
  FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER contributors_block_auth_reference_cascade
  BEFORE UPDATE OF auth_user_id ON public.contributors
  FOR EACH ROW EXECUTE FUNCTION public.guard_contributor_auth_reference_change();

CREATE FUNCTION public.guard_contributor_truncate()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'Contributor truncation is prohibited';
END;
$function$;

REVOKE ALL ON FUNCTION public.guard_contributor_truncate()
  FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER contributors_prohibit_truncate
  BEFORE TRUNCATE ON public.contributors
  FOR EACH STATEMENT EXECUTE FUNCTION public.guard_contributor_truncate();

REVOKE DELETE, TRUNCATE ON public.contributors
  FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.admin_begin_contributor_provisioning(
  p_display_name text,
  p_email text,
  p_bio text,
  p_city_id uuid,
  p_avatar_url text,
  p_is_active boolean,
  p_actor_admin_id uuid,
  p_actor_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_operation_id uuid := pg_catalog.gen_random_uuid();
  v_contributor_id uuid := pg_catalog.gen_random_uuid();
  v_token text := pg_catalog.encode(extensions.gen_random_bytes(32), 'hex');
BEGIN
  IF p_display_name IS NULL OR p_email IS NULL OR p_is_active IS NULL
     OR p_actor_admin_id IS NULL OR p_actor_user_id IS NULL
     OR NOT EXISTS (
       SELECT 1
       FROM public.admin_users AS admin
       WHERE admin.id = p_actor_admin_id
         AND admin.user_id = p_actor_user_id
         AND admin.auth_uid = p_actor_user_id::text
         AND admin.status = 'active'
         AND admin.role IN ('CEO', 'PLATFORM_ADMIN')
     ) THEN
    RAISE EXCEPTION 'Active platform administrator required';
  END IF;

  INSERT INTO public.contributors (
    id, display_name, email, bio, city_id, avatar_url, is_active, updated_by
  ) VALUES (
    v_contributor_id, p_display_name, p_email, p_bio, p_city_id,
    p_avatar_url, p_is_active, p_actor_user_id
  );

  INSERT INTO public.contributor_provisioning_operations (
    operation_id, contributor_id, token_hash, actor_admin_id, actor_user_id, expires_at
  ) VALUES (
    v_operation_id, v_contributor_id, pg_catalog.sha256(pg_catalog.decode(v_token, 'hex')),
    p_actor_admin_id, p_actor_user_id, pg_catalog.clock_timestamp() + interval '15 minutes'
  );

  RETURN pg_catalog.jsonb_build_object(
    'operation_id', v_operation_id,
    'contributor_id', v_contributor_id,
    'rollback_token', v_token
  );
END;
$function$;

CREATE FUNCTION public.admin_complete_contributor_provisioning(
  p_operation_id uuid,
  p_rollback_token text,
  p_auth_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_operation public.contributor_provisioning_operations%ROWTYPE;
  v_email text;
  v_auth_created_at timestamptz;
  v_auth_metadata jsonb;
  v_result jsonb;
BEGIN
  IF p_operation_id IS NULL OR p_rollback_token IS NULL
     OR p_rollback_token !~ '^[0-9a-f]{64}$' OR p_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid Contributor provisioning completion';
  END IF;

  SELECT * INTO v_operation
  FROM public.contributor_provisioning_operations AS operation
  WHERE operation.operation_id = p_operation_id
  FOR UPDATE;
  IF NOT FOUND OR v_operation.status <> 'pending'
     OR v_operation.expires_at <= pg_catalog.clock_timestamp()
     OR v_operation.token_hash IS DISTINCT FROM
        pg_catalog.sha256(pg_catalog.decode(p_rollback_token, 'hex')) THEN
    RAISE EXCEPTION 'Invalid or expired Contributor provisioning operation';
  END IF;

  SELECT contributor.email INTO v_email
  FROM public.contributors AS contributor
  WHERE contributor.id = v_operation.contributor_id
    AND contributor.auth_user_id IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Provisioning Contributor is missing or already linked';
  END IF;

  SELECT auth_user.created_at, auth_user.raw_user_meta_data
  INTO v_auth_created_at, v_auth_metadata
  FROM auth.users AS auth_user
  WHERE auth_user.id = p_auth_user_id
    AND pg_catalog.lower(auth_user.email) = pg_catalog.lower(v_email)
  FOR SHARE;
  IF NOT FOUND OR v_auth_created_at < v_operation.created_at
     OR (v_auth_metadata ->> 'provisioning_operation_id')
        IS DISTINCT FROM p_operation_id::text THEN
    RAISE EXCEPTION 'Auth identity was not created by this provisioning operation';
  END IF;

  UPDATE public.contributors
  SET auth_user_id = p_auth_user_id,
      updated_at = pg_catalog.clock_timestamp(),
      updated_by = v_operation.actor_user_id
  WHERE id = v_operation.contributor_id
    AND auth_user_id IS NULL
  RETURNING pg_catalog.jsonb_build_object(
    'id', id,
    'display_name', display_name,
    'email', email,
    'bio', bio,
    'avatar_url', avatar_url,
    'city_id', city_id,
    'is_active', is_active
  ) INTO v_result;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Provisioning Contributor could not be linked';
  END IF;

  UPDATE public.contributor_provisioning_operations
  SET status = 'completed',
      auth_user_id = p_auth_user_id,
      token_hash = NULL,
      finished_at = pg_catalog.clock_timestamp()
  WHERE operation_id = p_operation_id;

  RETURN v_result;
END;
$function$;

CREATE FUNCTION public.admin_rollback_contributor_provisioning(
  p_operation_id uuid,
  p_rollback_token text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_operation public.contributor_provisioning_operations%ROWTYPE;
  v_email text;
  v_auth_user_id uuid;
  v_auth_user_ids uuid[];
BEGIN
  IF p_operation_id IS NULL OR p_rollback_token IS NULL
     OR p_rollback_token !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid Contributor provisioning rollback';
  END IF;

  SELECT * INTO v_operation
  FROM public.contributor_provisioning_operations AS operation
  WHERE operation.operation_id = p_operation_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid Contributor provisioning rollback authorization';
  END IF;
  IF v_operation.status = 'rolled_back' THEN
    RAISE EXCEPTION 'Contributor provisioning rollback authorization was already consumed';
  END IF;
  IF v_operation.token_hash IS DISTINCT FROM
     pg_catalog.sha256(pg_catalog.decode(p_rollback_token, 'hex')) THEN
    RAISE EXCEPTION 'Invalid Contributor provisioning rollback authorization';
  END IF;
  IF v_operation.status <> 'pending'
     OR v_operation.expires_at <= pg_catalog.clock_timestamp() THEN
    RAISE EXCEPTION 'Invalid or expired Contributor provisioning rollback';
  END IF;

  SELECT contributor.email INTO v_email
  FROM public.contributors AS contributor
  WHERE contributor.id = v_operation.contributor_id
    AND contributor.auth_user_id IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Provisioning Contributor is missing or already linked';
  END IF;

  SELECT pg_catalog.array_agg(auth_user.id ORDER BY auth_user.created_at)
  INTO v_auth_user_ids
  FROM auth.users AS auth_user
  WHERE pg_catalog.lower(auth_user.email) = pg_catalog.lower(v_email)
    AND auth_user.created_at >= v_operation.created_at
    AND auth_user.raw_user_meta_data ->> 'provisioning_operation_id' = p_operation_id::text;
  IF pg_catalog.cardinality(v_auth_user_ids) > 1 THEN
    RAISE EXCEPTION 'Multiple Auth identities claim this provisioning operation';
  END IF;
  IF pg_catalog.cardinality(v_auth_user_ids) = 1 THEN
    v_auth_user_id := v_auth_user_ids[1];
  END IF;

  PERFORM pg_catalog.set_config(
    'app.contributor_provisioning_rollback', p_operation_id::text, true
  );
  DELETE FROM public.contributors
  WHERE id = v_operation.contributor_id AND auth_user_id IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Provisioning Contributor rollback did not delete its bound row';
  END IF;

  UPDATE public.contributor_provisioning_operations
  SET status = 'rolled_back',
      auth_user_id = v_auth_user_id,
      token_hash = NULL,
      finished_at = pg_catalog.clock_timestamp()
  WHERE operation_id = p_operation_id;

  RETURN pg_catalog.jsonb_build_object(
    'rolled_back', true,
    'already_rolled_back', false,
    'auth_user_id', v_auth_user_id
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_begin_contributor_provisioning(
  text, text, text, uuid, text, boolean, uuid, uuid
) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.admin_complete_contributor_provisioning(uuid, text, uuid)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.admin_rollback_contributor_provisioning(uuid, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_begin_contributor_provisioning(
  text, text, text, uuid, text, boolean, uuid, uuid
) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_complete_contributor_provisioning(uuid, text, uuid)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_rollback_contributor_provisioning(uuid, text)
  TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
