BEGIN;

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

COMMIT;
