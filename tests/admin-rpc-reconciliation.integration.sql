\set ON_ERROR_STOP on

DO $roles$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
END;
$roles$;
CREATE SCHEMA extensions;
CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
CREATE SCHEMA auth;
CREATE TABLE auth.users (
  id uuid PRIMARY KEY,
  email text,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claim.sub', true), ''),
    NULLIF(current_setting('request.jwt.claims', true), '')::jsonb->>'sub'
  )::uuid
$$;
CREATE TABLE public.admin_users (
  id uuid PRIMARY KEY,
  user_id uuid,
  auth_uid text,
  role text,
  status text,
  city_ids uuid[]
);
CREATE TABLE public.cities (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  name text,
  slug text,
  domain text NOT NULL UNIQUE,
  status text,
  incorporated_year integer,
  country text,
  state_province text,
  latitude double precision,
  longitude double precision,
  population integer,
  updated_by uuid,
  updated_at timestamptz
);
CREATE TABLE public.civic_stories (
  id uuid PRIMARY KEY,
  city_id uuid,
  is_published boolean,
  is_frozen boolean,
  review_status text,
  published_at timestamptz,
  published_by uuid,
  updated_by uuid,
  updated_at timestamptz
);
CREATE TABLE public.admin_override_logs (
  admin_id uuid,
  action text,
  target_type text,
  target_id text,
  city_id uuid,
  metadata jsonb,
  CONSTRAINT synthetic_override_failure CHECK ((metadata->>'reason') IS DISTINCT FROM 'override-failure')
);
CREATE TABLE public.contributors (
  id uuid PRIMARY KEY,
  display_name text,
  email text,
  bio text,
  avatar_url text,
  city_id uuid,
  auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  deleted_at timestamptz,
  deleted_by uuid,
  is_active boolean,
  updated_by uuid,
  updated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp()
);
CREATE TABLE public.admin_action_logs (
  actor_user_id uuid,
  actor_admin_id uuid,
  actor_role text,
  action text,
  domain text,
  entity_type text,
  entity_id uuid,
  metadata jsonb,
  CONSTRAINT synthetic_audit_failure CHECK ((metadata->>'reason') IS DISTINCT FROM 'fail-audit')
);
CREATE FUNCTION public.log_admin_action(
  actor_user_id uuid, actor_admin_id uuid, actor_role text, action text, domain text,
  entity_type text DEFAULT NULL, entity_id uuid DEFAULT NULL, target_user_id uuid DEFAULT NULL,
  metadata jsonb DEFAULT '{}'::jsonb, ip_address inet DEFAULT NULL, user_agent text DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.admin_action_logs VALUES (
    actor_user_id, actor_admin_id, actor_role, action, domain, entity_type, entity_id, metadata
  );
EXCEPTION WHEN OTHERS THEN
  NULL;
END;
$$;

CREATE FUNCTION public.admin_create_city(
  name text, slug text, domain text, status text, incorporated_year integer,
  country text, state_province text, latitude double precision,
  longitude double precision, population integer, metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid LANGUAGE sql AS $$
  SELECT '00000000-0000-0000-0000-000000000999'::uuid
$$;

INSERT INTO public.admin_users (id, user_id, auth_uid, role, status, city_ids) VALUES
  ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'CEO', 'active', '{}'),
  ('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002', 'PLATFORM_ADMIN', 'active', '{}'),
  ('00000000-0000-0000-0000-000000000103', '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003', 'CITY_ADMIN', 'active', '{00000000-0000-0000-0000-000000000301}'),
  ('00000000-0000-0000-0000-000000000104', '00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000004', 'EDITOR', 'active', '{}'),
  ('00000000-0000-0000-0000-000000000105', '00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000005', 'CEO', 'inactive', '{}'),
  ('00000000-0000-0000-0000-000000000106', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000006', 'CEO', 'active', '{}');
INSERT INTO public.civic_stories (id, city_id, is_published, is_frozen) VALUES
  ('00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-000000000301', true, false),
  ('00000000-0000-0000-0000-000000000402', '00000000-0000-0000-0000-000000000302', true, false);
INSERT INTO public.contributors (id, city_id, is_active) VALUES
  ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000301', true),
  ('00000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-000000000302', true),
  ('00000000-0000-0000-0000-000000000203', '00000000-0000-0000-0000-000000000302', true);

CREATE FUNCTION public.guard_civic_story_financial_publication()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF current_setting('app.publication_transaction', true) = 'on' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.is_published IS TRUE OR NEW.review_status = 'published'
       OR NEW.published_at IS NOT NULL OR NEW.published_by IS NOT NULL THEN
      RAISE EXCEPTION 'Stories must be published through the guarded publication workflow';
    END IF;
  ELSIF (
    (NEW.is_published IS TRUE AND OLD.is_published IS DISTINCT FROM TRUE)
    OR (NEW.review_status = 'published' AND OLD.review_status IS DISTINCT FROM 'published')
    OR NEW.published_at IS DISTINCT FROM OLD.published_at
    OR NEW.published_by IS DISTINCT FROM OLD.published_by
  ) THEN
    RAISE EXCEPTION 'Publication fields can only be changed by the guarded publication workflow';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER civic_stories_guard_publication_update
  BEFORE UPDATE OF is_published, review_status, published_at, published_by
  ON public.civic_stories FOR EACH ROW EXECUTE FUNCTION public.guard_civic_story_financial_publication();

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON public.contributors
  TO anon, authenticated, service_role;

\ir ../supabase/releases/20261223_admin_rpc_consolidated_release.sql

DO $test$
DECLARE
  v_function regprocedure := 'public.admin_create_city(text,text,text,text,integer,text,text,double precision,double precision,integer)'::regprocedure;
  v_delete regprocedure := 'public.admin_soft_delete_contributor(uuid,uuid,uuid,text,text)'::regprocedure;
  v_rpc regprocedure;
BEGIN
  IF has_function_privilege('anon', v_function, 'EXECUTE')
     OR has_function_privilege('authenticated', v_function, 'EXECUTE')
     OR NOT has_function_privilege('service_role', v_function, 'EXECUTE')
     OR EXISTS (
       SELECT 1 FROM pg_catalog.pg_proc AS p
       CROSS JOIN LATERAL pg_catalog.aclexplode(COALESCE(p.proacl, pg_catalog.acldefault('f', p.proowner))) AS acl
       WHERE p.oid = v_function AND acl.grantee = 0 AND acl.privilege_type = 'EXECUTE'
     ) THEN
    RAISE EXCEPTION 'Unexpected city creation privileges';
  END IF;
  IF has_function_privilege('anon', v_delete, 'EXECUTE')
     OR has_function_privilege('authenticated', v_delete, 'EXECUTE')
     OR NOT has_function_privilege('service_role', v_delete, 'EXECUTE')
     OR EXISTS (
       SELECT 1 FROM pg_catalog.pg_proc AS p
       CROSS JOIN LATERAL pg_catalog.aclexplode(COALESCE(p.proacl, pg_catalog.acldefault('f', p.proowner))) AS acl
       WHERE p.oid = v_delete AND acl.grantee = 0 AND acl.privilege_type = 'EXECUTE'
     ) THEN
    RAISE EXCEPTION 'Unexpected contributor deletion privileges';
  END IF;
  FOREACH v_rpc IN ARRAY ARRAY[
    'public.admin_republish_story(uuid)'::regprocedure,
    'public.admin_update_story_status(uuid,text,jsonb)'::regprocedure
  ] LOOP
    IF has_function_privilege('anon', v_rpc, 'EXECUTE')
       OR has_function_privilege('authenticated', v_rpc, 'EXECUTE')
       OR has_function_privilege('service_role', v_rpc, 'EXECUTE') THEN
      RAISE EXCEPTION 'Disabled legacy Story RPC became executable';
    END IF;
  END LOOP;
  FOREACH v_rpc IN ARRAY ARRAY[
    'public.admin_create_city(text,text,text,text,integer,text,text,double precision,double precision,integer,jsonb)'::regprocedure,
    'public.admin_delete_city(uuid,jsonb)'::regprocedure,
    'public.admin_freeze_city(uuid,jsonb)'::regprocedure,
    'public.admin_hide_city(uuid,jsonb)'::regprocedure,
    'public.admin_republish_city(uuid,jsonb)'::regprocedure,
    'public.admin_unfreeze_city(uuid,jsonb)'::regprocedure,
    'public.admin_update_city(uuid,text,text,text,text,integer,text,text,double precision,double precision,integer,jsonb)'::regprocedure
  ] LOOP
    IF has_function_privilege('anon', v_rpc, 'EXECUTE')
       OR NOT has_function_privilege('authenticated', v_rpc, 'EXECUTE')
       OR NOT has_function_privilege('service_role', v_rpc, 'EXECUTE') THEN
      RAISE EXCEPTION 'Unexpected city RPC privileges: %', v_rpc;
    END IF;
  END LOOP;
  FOREACH v_rpc IN ARRAY ARRAY[
    'public.admin_freeze_story(uuid)'::regprocedure,
    'public.admin_hide_story(uuid)'::regprocedure,
    'public.admin_unfreeze_story(uuid)'::regprocedure
  ] LOOP
    IF has_function_privilege('anon', v_rpc, 'EXECUTE')
       OR has_function_privilege('authenticated', v_rpc, 'EXECUTE')
       OR NOT has_function_privilege('service_role', v_rpc, 'EXECUTE') THEN
      RAISE EXCEPTION 'Unexpected Story RPC privileges: %', v_rpc;
    END IF;
  END LOOP;
  IF (SELECT count(*) FROM pg_catalog.pg_proc AS p
      JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public'
        AND p.proname IN (
          'admin_create_city', 'admin_delete_city', 'admin_freeze_city', 'admin_hide_city',
          'admin_republish_city', 'admin_unfreeze_city', 'admin_update_city',
          'admin_freeze_story', 'admin_hide_story', 'admin_unfreeze_story',
          'admin_republish_story', 'admin_update_story_status'
        )
        AND strpos(p.prosrc, 'au.auth_uid = auth.uid()::text') > 0
        AND strpos(p.prosrc, 'au.user_id = auth.uid()') > 0) <> 13 THEN
    RAISE EXCEPTION 'Canonical identity checks are missing';
  END IF;
END;
$test$;

DO $test$
BEGIN
  IF has_table_privilege('anon', 'public.contributors', 'DELETE')
     OR has_table_privilege('authenticated', 'public.contributors', 'DELETE')
     OR has_table_privilege('service_role', 'public.contributors', 'DELETE')
     OR has_table_privilege('anon', 'public.contributors', 'TRUNCATE')
     OR has_table_privilege('authenticated', 'public.contributors', 'TRUNCATE')
     OR has_table_privilege('service_role', 'public.contributors', 'TRUNCATE') THEN
    RAISE EXCEPTION 'A direct API role can physically delete or truncate Contributors';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.contributors', 'SELECT')
     OR NOT has_table_privilege('service_role', 'public.contributors', 'INSERT')
     OR NOT has_table_privilege('service_role', 'public.contributors', 'UPDATE') THEN
    RAISE EXCEPTION 'Contributor deletion restriction changed unrelated service-role grants';
  END IF;
  IF has_function_privilege('anon', 'public.admin_rollback_contributor_provisioning(uuid,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.admin_rollback_contributor_provisioning(uuid,text)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.admin_rollback_contributor_provisioning(uuid,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Contributor provisioning rollback RPC has incorrect execution grants';
  END IF;
  BEGIN
    TRUNCATE public.contributors;
    RAISE EXCEPTION 'Contributor truncation was not blocked';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Contributor truncation is prohibited' THEN RAISE; END IF;
  END;
END;
$test$;

INSERT INTO auth.users(id, email) VALUES
  ('00000000-0000-0000-0000-000000000811', 'linked-cascade@example.test');
INSERT INTO public.contributors(
  id, display_name, email, auth_user_id, is_active
) VALUES (
  '00000000-0000-0000-0000-000000000812',
  'Linked Cascade Test',
  'linked-cascade@example.test',
  '00000000-0000-0000-0000-000000000811',
  true
);
DO $test$
BEGIN
  BEGIN
    DELETE FROM auth.users WHERE id = '00000000-0000-0000-0000-000000000811';
    RAISE EXCEPTION 'Auth deletion cascaded into a Contributor profile';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Contributor deletion through a cascading operation is blocked' THEN
      RAISE;
    END IF;
  END;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = '00000000-0000-0000-0000-000000000811')
     OR NOT EXISTS (SELECT 1 FROM public.contributors WHERE id = '00000000-0000-0000-0000-000000000812') THEN
    RAISE EXCEPTION 'Blocked Auth cascade did not preserve both identities';
  END IF;
END;
$test$;

ALTER TABLE public.contributors
  DROP CONSTRAINT contributors_auth_user_id_fkey;
ALTER TABLE public.contributors
  ADD CONSTRAINT contributors_auth_user_id_fkey
  FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
INSERT INTO auth.users(id, email) VALUES
  ('00000000-0000-0000-0000-000000000813', 'set-null-cascade@example.test');
INSERT INTO public.contributors(
  id, display_name, email, auth_user_id, is_active
) VALUES (
  '00000000-0000-0000-0000-000000000814',
  'Set Null Cascade Test',
  'set-null-cascade@example.test',
  '00000000-0000-0000-0000-000000000813',
  true
);
DO $test$
BEGIN
  BEGIN
    DELETE FROM auth.users WHERE id = '00000000-0000-0000-0000-000000000813';
    RAISE EXCEPTION 'Auth deletion cleared a Contributor Auth reference';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Contributor Auth reference changes through cascading operations are blocked' THEN
      RAISE;
    END IF;
  END;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = '00000000-0000-0000-0000-000000000813')
     OR NOT EXISTS (
       SELECT 1 FROM public.contributors
       WHERE id = '00000000-0000-0000-0000-000000000814'
         AND auth_user_id = '00000000-0000-0000-0000-000000000813'
     ) THEN
    RAISE EXCEPTION 'Blocked SET NULL action did not preserve both identities';
  END IF;
END;
$test$;

SET ROLE service_role;
SELECT provisioned.operation_id, provisioned.rollback_token
FROM (
  SELECT public.admin_begin_contributor_provisioning(
    'Rollback Test', 'rollback-test@example.test', '', NULL, NULL, true,
    '00000000-0000-0000-0000-000000000101',
    '00000000-0000-0000-0000-000000000001'
  ) AS result
) AS call
CROSS JOIN LATERAL (
  SELECT (call.result->>'operation_id')::uuid AS operation_id,
         call.result->>'rollback_token' AS rollback_token
) AS provisioned
\gset rollback_
RESET ROLE;

INSERT INTO auth.users(id, email, raw_user_meta_data)
VALUES (
  '00000000-0000-0000-0000-000000000821',
  'rollback-test@example.test',
  pg_catalog.jsonb_build_object('provisioning_operation_id', :'rollback_operation_id')
);
SELECT pg_catalog.set_config('test.rollback_operation_id', :'rollback_operation_id', false) \gset
SELECT pg_catalog.set_config('test.rollback_token', :'rollback_rollback_token', false) \gset

SET ROLE authenticated;
DO $test$
BEGIN
  BEGIN
    PERFORM public.admin_rollback_contributor_provisioning(
      current_setting('test.rollback_operation_id')::uuid,
      current_setting('test.rollback_token')
    );
    RAISE EXCEPTION 'Authenticated role unexpectedly executed rollback';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$test$;
RESET ROLE;

SET ROLE service_role;
DO $test$
BEGIN
  BEGIN
    DELETE FROM public.contributors
    WHERE id = '00000000-0000-0000-0000-000000000812';
    RAISE EXCEPTION 'service_role directly deleted a Contributor';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    TRUNCATE public.contributors;
    RAISE EXCEPTION 'service_role directly truncated Contributors';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$test$;
SELECT public.admin_rollback_contributor_provisioning(
  :'rollback_operation_id'::uuid,
  :'rollback_rollback_token'
) AS rollback_result \gset
RESET ROLE;

SET ROLE service_role;
DO $test$
BEGIN
  BEGIN
    PERFORM public.admin_rollback_contributor_provisioning(
      current_setting('test.rollback_operation_id')::uuid,
      current_setting('test.rollback_token')
    );
    RAISE EXCEPTION 'Consumed rollback authorization was replayed';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Contributor provisioning rollback authorization was already consumed' THEN
      RAISE;
    END IF;
  END;
END;
$test$;
RESET ROLE;

DELETE FROM auth.users WHERE id = '00000000-0000-0000-0000-000000000821';
DO $test$
BEGIN
  IF EXISTS (SELECT 1 FROM public.contributors WHERE email = 'rollback-test@example.test')
     OR EXISTS (SELECT 1 FROM auth.users WHERE id = '00000000-0000-0000-0000-000000000821')
     OR NOT EXISTS (SELECT 1 FROM public.contributors WHERE id = '00000000-0000-0000-0000-000000000812') THEN
    RAISE EXCEPTION 'Provisioning rollback affected an unrelated Contributor';
  END IF;
END;
$test$;

SET ROLE service_role;
SELECT provisioned.operation_id, provisioned.rollback_token
FROM (
  SELECT public.admin_begin_contributor_provisioning(
    'Wrong Identity Test', 'wrong-identity@example.test', '', NULL, NULL, true,
    '00000000-0000-0000-0000-000000000101',
    '00000000-0000-0000-0000-000000000001'
  ) AS result
) AS call
CROSS JOIN LATERAL (
  SELECT (call.result->>'operation_id')::uuid AS operation_id,
         call.result->>'rollback_token' AS rollback_token
) AS provisioned
\gset wrong_identity_
RESET ROLE;

INSERT INTO auth.users(id, email, raw_user_meta_data)
VALUES (
  '00000000-0000-0000-0000-000000000841',
  'wrong-identity@example.test',
  pg_catalog.jsonb_build_object(
    'provisioning_operation_id',
    '00000000-0000-0000-0000-000000000999'
  )
);
SELECT pg_catalog.set_config('test.wrong_identity_operation_id', :'wrong_identity_operation_id', false) \gset
SELECT pg_catalog.set_config('test.wrong_identity_rollback_token', :'wrong_identity_rollback_token', false) \gset
SET ROLE service_role;
DO $test$
DECLARE
  v_result jsonb;
BEGIN
  v_result := public.admin_rollback_contributor_provisioning(
    current_setting('test.wrong_identity_operation_id')::uuid,
    current_setting('test.wrong_identity_rollback_token')
  );
  IF v_result->>'auth_user_id' IS NOT NULL OR v_result->>'rolled_back' <> 'true' THEN
    RAISE EXCEPTION 'Rollback claimed an Auth identity not created by this operation';
  END IF;
END;
$test$;
RESET ROLE;
DO $test$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = '00000000-0000-0000-0000-000000000841')
     OR EXISTS (SELECT 1 FROM public.contributors WHERE email = 'wrong-identity@example.test') THEN
    RAISE EXCEPTION 'Rollback deleted an unrelated Auth identity or retained its row';
  END IF;
END;
$test$;

SET ROLE service_role;
SELECT provisioned.operation_id, provisioned.rollback_token, provisioned.contributor_id
FROM (
  SELECT public.admin_begin_contributor_provisioning(
    'Successful Test', 'successful-test@example.test', '', NULL, NULL, true,
    '00000000-0000-0000-0000-000000000101',
    '00000000-0000-0000-0000-000000000001'
  ) AS result
) AS call
CROSS JOIN LATERAL (
  SELECT (call.result->>'operation_id')::uuid AS operation_id,
         call.result->>'rollback_token' AS rollback_token,
         (call.result->>'contributor_id')::uuid AS contributor_id
) AS provisioned
\gset success_
RESET ROLE;

INSERT INTO auth.users(id, email, raw_user_meta_data)
VALUES (
  '00000000-0000-0000-0000-000000000831',
  'successful-test@example.test',
  pg_catalog.jsonb_build_object('provisioning_operation_id', :'success_operation_id')
);
SET ROLE service_role;
SELECT public.admin_complete_contributor_provisioning(
  :'success_operation_id'::uuid,
  :'success_rollback_token',
  '00000000-0000-0000-0000-000000000831'
) AS completed_contributor \gset
RESET ROLE;

DO $test$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.contributors
    WHERE email = 'successful-test@example.test'
      AND auth_user_id = '00000000-0000-0000-0000-000000000831'
  ) THEN
    RAISE EXCEPTION 'Successful onboarding did not link the operation-created Auth user';
  END IF;
  BEGIN
    DELETE FROM auth.users WHERE id = '00000000-0000-0000-0000-000000000831';
    RAISE EXCEPTION 'Auth deletion removed a successfully linked Contributor';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Contributor Auth reference changes through cascading operations are blocked' THEN
      RAISE;
    END IF;
  END;
END;
$test$;

BEGIN;
DO $test$
DECLARE
  v_first uuid;
  v_second uuid;
  v_third uuid;
  v_named uuid;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
  v_first := public.admin_create_city(
    name := 'No domain one', slug := 'no-domain-one', domain := NULL, status := 'draft',
    incorporated_year := NULL, country := NULL, state_province := NULL,
    latitude := NULL, longitude := NULL, population := NULL, metadata := '{}'::jsonb
  );
  v_second := public.admin_create_city(
    name := 'No domain two', slug := 'no-domain-two', domain := '', status := 'draft',
    incorporated_year := NULL, country := NULL, state_province := NULL,
    latitude := NULL, longitude := NULL, population := NULL, metadata := '{}'::jsonb
  );
  v_third := public.admin_create_city(
    p_name := 'No domain three', p_slug := 'no-domain-three', p_domain := '',
    p_status := 'draft', p_incorporated_year := NULL, p_country := NULL,
    p_state_province := NULL, p_latitude := NULL, p_longitude := NULL, p_population := NULL
  );
  v_named := public.admin_create_city(
    name := 'Named domain', slug := 'named-domain', domain := 'city.example', status := 'draft',
    incorporated_year := NULL, country := NULL, state_province := NULL,
    latitude := NULL, longitude := NULL, population := NULL, metadata := '{}'::jsonb
  );
  BEGIN
    PERFORM public.admin_create_city(
      name := 'Duplicate domain', slug := 'duplicate-domain', domain := 'city.example', status := 'draft',
      incorporated_year := NULL, country := NULL, state_province := NULL,
      latitude := NULL, longitude := NULL, population := NULL, metadata := '{}'::jsonb
    );
    RAISE EXCEPTION 'Duplicate domain unexpectedly succeeded';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    PERFORM public.admin_update_city(
      city_id := v_first, name := 'No domain one', slug := 'no-domain-one',
      domain := 'city.example', status := 'draft', incorporated_year := NULL,
      country := NULL, state_province := NULL, latitude := NULL, longitude := NULL,
      population := NULL, metadata := '{}'::jsonb
    );
    RAISE EXCEPTION 'Duplicate domain update unexpectedly succeeded';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  PERFORM public.admin_update_city(
    city_id := v_named, name := 'Named domain', slug := 'named-domain', domain := '',
    status := 'draft', incorporated_year := NULL, country := NULL, state_province := NULL,
    latitude := NULL, longitude := NULL, population := NULL, metadata := '{}'::jsonb
  );
  IF (SELECT count(*) FROM public.cities WHERE id IN (v_first, v_second, v_third, v_named)
      AND domain IS NULL) <> 4 THEN
    RAISE EXCEPTION 'Optional domains were not stored as NULL';
  END IF;
END;
$test$;
ROLLBACK;

DO $test$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc AS p
    JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'admin_create_city', 'admin_delete_city', 'admin_freeze_city', 'admin_hide_city',
        'admin_republish_city', 'admin_unfreeze_city', 'admin_update_city',
        'admin_freeze_story', 'admin_hide_story', 'admin_unfreeze_story',
        'admin_republish_story', 'admin_update_story_status'
      )
      AND NOT pg_catalog.has_function_privilege(
        p.proowner,
        'public.admin_rpc_write_audit(uuid,text,text,uuid,uuid,jsonb,boolean)'::regprocedure,
        'EXECUTE'
      )
  ) THEN
    RAISE EXCEPTION 'An RPC owner cannot execute the private audit helper';
  END IF;
END;
$test$;

SET ROLE anon;
DO $test$
BEGIN
  BEGIN
    PERFORM public.admin_create_city(p_name := 'Denied', p_slug := 'denied', p_domain := '', p_status := 'draft',
      p_incorporated_year := 1900, p_country := 'US', p_state_province := 'CA', p_latitude := 1, p_longitude := 2, p_population := 10);
    RAISE EXCEPTION 'Anonymous execution unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END;
$test$;
RESET ROLE;

SET ROLE authenticated;
DO $test$
BEGIN
  BEGIN
    PERFORM public.admin_create_city(p_name := 'Denied', p_slug := 'denied', p_domain := '', p_status := 'draft',
      p_incorporated_year := 1900, p_country := 'US', p_state_province := 'CA', p_latitude := 1, p_longitude := 2, p_population := 10);
    RAISE EXCEPTION 'Authenticated execution unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END;
$test$;
DO $test$
DECLARE
  v_id uuid;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
  BEGIN
    PERFORM public.admin_create_city(
      name := 'Denied', slug := 'denied', domain := '', status := 'draft',
      incorporated_year := 1900, country := 'US', state_province := 'CA',
      latitude := 1, longitude := 2, population := 10, metadata := '{}'::jsonb
    );
    RAISE EXCEPTION 'CITY_ADMIN city creation unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Active admin account not found for the current user' THEN RAISE; END IF;
  END;

  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
  v_id := public.admin_create_city(
    name := 'Existing', slug := 'existing', domain := '', status := 'draft',
    incorporated_year := 1900, country := 'US', state_province := 'CA',
    latitude := 1, longitude := 2, population := 10, metadata := '{}'::jsonb
  );
  PERFORM public.admin_update_city(
    city_id := v_id, name := 'Updated', slug := 'updated', domain := '', status := 'draft',
    incorporated_year := 1900, country := 'US', state_province := 'CA',
    latitude := 1, longitude := 2, population := 10, metadata := '{}'::jsonb
  );
  PERFORM public.admin_freeze_city(v_id, '{}'::jsonb);
  PERFORM public.admin_unfreeze_city(v_id, '{}'::jsonb);
  PERFORM public.admin_hide_city(v_id, '{}'::jsonb);
  PERFORM public.admin_republish_city(v_id, '{}'::jsonb);
  PERFORM public.admin_delete_city(v_id, '{}'::jsonb);

  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
  v_id := public.admin_create_city(
    name := 'Named Platform City', slug := 'named-platform-city', domain := '', status := 'draft',
    incorporated_year := 1900, country := 'US', state_province := 'CA',
    latitude := 1, longitude := 2, population := 10, metadata := '{}'::jsonb
  );
  IF v_id IS NULL THEN RAISE EXCEPTION 'Named-argument application call failed'; END IF;

  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
  BEGIN
    PERFORM public.admin_freeze_city(v_id, '{}'::jsonb);
    RAISE EXCEPTION 'CITY_ADMIN city freeze unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Active admin account not found for the current user' THEN RAISE; END IF;
  END;

  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
  BEGIN
    PERFORM public.admin_freeze_city(v_id, '{"reason":"fail-audit"}'::jsonb);
    RAISE EXCEPTION 'Canonical audit failure did not propagate';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    PERFORM public.admin_freeze_city(v_id, '{"reason":"override-failure"}'::jsonb);
    RAISE EXCEPTION 'Override audit failure did not propagate';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END;
$test$;
RESET ROLE;

SET ROLE service_role;
DO $test$
DECLARE
  v_actor text;
  v_id uuid;
BEGIN
  FOREACH v_actor IN ARRAY ARRAY[
    '',
    '00000000-0000-0000-0000-000000000003',
    '00000000-0000-0000-0000-000000000004',
    '00000000-0000-0000-0000-000000000005',
    '00000000-0000-0000-0000-000000000006',
    '00000000-0000-0000-0000-000000000099'
  ] LOOP
    PERFORM set_config('request.jwt.claim.sub', v_actor, true);
    BEGIN
      PERFORM public.admin_create_city(p_name := 'Denied', p_slug := 'denied', p_domain := '', p_status := 'draft',
        p_incorporated_year := 1900, p_country := 'US', p_state_province := 'CA', p_latitude := 1, p_longitude := 2, p_population := 10);
      RAISE EXCEPTION 'Unauthorized actor % unexpectedly succeeded', v_actor;
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'Active platform administrator required' THEN
        RAISE;
      END IF;
    END;
  END LOOP;

  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
  v_id := public.admin_create_city(p_name := 'CEO City', p_slug := 'ceo-city', p_domain := 'ceo.example', p_status := 'draft',
    p_incorporated_year := 1900, p_country := 'US', p_state_province := 'CA', p_latitude := 1, p_longitude := 2, p_population := 10);
  IF v_id IS NULL THEN RAISE EXCEPTION 'CEO city ID missing'; END IF;

  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
  v_id := public.admin_create_city(p_name := 'Platform City', p_slug := 'platform-city', p_domain := 'platform.example', p_status := 'active',
    p_incorporated_year := 2000, p_country := 'US', p_state_province := 'NY', p_latitude := 3, p_longitude := 4, p_population := 20);
  IF v_id IS NULL THEN RAISE EXCEPTION 'Platform city ID missing'; END IF;
END;
$test$;
RESET ROLE;

ALTER TABLE public.admin_action_logs ADD CONSTRAINT synthetic_ten_argument_audit_failure
  CHECK (action <> 'create_city' OR actor_role <> 'PLATFORM_ADMIN') NOT VALID;
SET ROLE service_role;
DO $test$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
  BEGIN
    PERFORM public.admin_create_city(p_name := 'Audit Failure', p_slug := 'audit-failure', p_domain := '',
      p_status := 'draft', p_incorporated_year := 1900, p_country := 'US',
      p_state_province := 'CA', p_latitude := 1, p_longitude := 2, p_population := 10);
    RAISE EXCEPTION 'Ten-argument audit failure did not propagate';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END;
$test$;
RESET ROLE;

SET ROLE authenticated;
DO $test$
DECLARE v_actor text;
BEGIN
  FOREACH v_actor IN ARRAY ARRAY['', '00000000-0000-0000-0000-000000000003',
    '00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000005',
    '00000000-0000-0000-0000-000000000006'] LOOP
    PERFORM set_config('request.jwt.claim.sub', v_actor, false);
    BEGIN
      PERFORM public.admin_prepare_contributor_soft_delete('00000000-0000-0000-0000-000000000203', NULL);
      RAISE EXCEPTION 'Unauthorized issuance unexpectedly succeeded';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'Only the CEO or a platform admin may delete contributors' THEN RAISE; END IF;
    END;
  END LOOP;

  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false);
  PERFORM set_config('test.ceo', public.admin_prepare_contributor_soft_delete('00000000-0000-0000-0000-000000000201', 'test reason'), false);
  PERFORM set_config('test.failure', public.admin_prepare_contributor_soft_delete('00000000-0000-0000-0000-000000000203', 'fail-audit'), false);
  PERFORM set_config('test.bound', public.admin_prepare_contributor_soft_delete('00000000-0000-0000-0000-000000000203', 'bound'), false);
  PERFORM set_config('test.expired', public.admin_prepare_contributor_soft_delete('00000000-0000-0000-0000-000000000203', NULL), false);
  PERFORM set_config('test.revoked', public.admin_prepare_contributor_soft_delete('00000000-0000-0000-0000-000000000203', NULL), false);
  PERFORM set_config('test.revoked_actor', public.admin_prepare_contributor_soft_delete('00000000-0000-0000-0000-000000000203', NULL), false);
  PERFORM set_config('test.repeat', public.admin_prepare_contributor_soft_delete('00000000-0000-0000-0000-000000000201', NULL), false);
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', false);
  PERFORM set_config('test.platform', public.admin_prepare_contributor_soft_delete('00000000-0000-0000-0000-000000000202', NULL), false);
END;
$test$;
RESET ROLE;

DO $test$
BEGIN
  IF EXISTS (
       SELECT 1 FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS role_name
       CROSS JOIN unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) AS privilege_name
       WHERE has_table_privilege(role_name, 'public.admin_contributor_delete_authorizations', privilege_name)
     )
     OR has_function_privilege('anon', 'public.admin_prepare_contributor_soft_delete(uuid,text)', 'EXECUTE')
     OR has_function_privilege('service_role', 'public.admin_prepare_contributor_soft_delete(uuid,text)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.admin_prepare_contributor_soft_delete(uuid,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.admin_rpc_write_audit(uuid,text,text,uuid,uuid,jsonb,boolean)', 'EXECUTE')
     OR has_function_privilege('service_role', 'public.admin_rpc_write_audit(uuid,text,text,uuid,uuid,jsonb,boolean)', 'EXECUTE')
     OR NOT EXISTS (
       SELECT 1 FROM public.admin_contributor_delete_authorizations
       WHERE token_hash = sha256(decode(current_setting('test.ceo'), 'hex'))
         AND encode(token_hash, 'hex') <> current_setting('test.ceo')
         AND expires_at > clock_timestamp() AND expires_at <= clock_timestamp() + interval '60 seconds'
     ) THEN
    RAISE EXCEPTION 'Authorization storage or grants are invalid';
  END IF;
  UPDATE public.admin_contributor_delete_authorizations SET expires_at = clock_timestamp() - interval '1 second'
  WHERE token_hash = sha256(decode(current_setting('test.expired'), 'hex'));
  UPDATE public.admin_contributor_delete_authorizations SET revoked_at = clock_timestamp()
  WHERE token_hash = sha256(decode(current_setting('test.revoked'), 'hex'));
END;
$test$;

UPDATE public.admin_users SET status = 'inactive' WHERE id = '00000000-0000-0000-0000-000000000101';
SET ROLE service_role;
DO $test$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.headers', jsonb_build_object('x-admin-delete-authorization', current_setting('test.revoked_actor'))::text, true);
  BEGIN
    PERFORM public.admin_soft_delete_contributor('00000000-0000-0000-0000-000000000203',
      '00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000101','CEO');
    RAISE EXCEPTION 'Revoked administrator unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Only the CEO or a platform admin may delete contributors' THEN RAISE; END IF;
  END;
END;
$test$;
RESET ROLE;
UPDATE public.admin_users SET status = 'active' WHERE id = '00000000-0000-0000-0000-000000000101';

SET ROLE service_role;
DO $test$
DECLARE v_token text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '', true);
  FOREACH v_token IN ARRAY ARRAY['', current_setting('test.expired'), current_setting('test.revoked')] LOOP
    PERFORM set_config('request.headers', jsonb_build_object('x-admin-delete-authorization', v_token)::text, true);
    BEGIN
      PERFORM public.admin_soft_delete_contributor('00000000-0000-0000-0000-000000000203',
        '00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000101','CEO',NULL);
      RAISE EXCEPTION 'Missing, expired, or revoked authorization succeeded';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'Invalid or expired contributor deletion authorization' THEN RAISE; END IF;
    END;
  END LOOP;

  PERFORM set_config('request.headers', jsonb_build_object('x-admin-delete-authorization', current_setting('test.bound'))::text, true);
  BEGIN
    PERFORM public.admin_soft_delete_contributor('00000000-0000-0000-0000-000000000201',
      '00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000101','CEO','bound');
    RAISE EXCEPTION 'Mismatched target succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Invalid or expired contributor deletion authorization' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.admin_soft_delete_contributor('00000000-0000-0000-0000-000000000203',
      '00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000101','CEO','changed');
    RAISE EXCEPTION 'Mismatched reason succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Invalid or expired contributor deletion authorization' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.admin_soft_delete_contributor('00000000-0000-0000-0000-000000000203',
      '00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000102','PLATFORM_ADMIN','bound');
    RAISE EXCEPTION 'Mismatched actor succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Invalid or expired contributor deletion authorization' THEN RAISE; END IF;
  END;

  PERFORM set_config('request.headers', jsonb_build_object('x-admin-delete-authorization', current_setting('test.failure'))::text, true);
  BEGIN
    PERFORM public.admin_soft_delete_contributor('00000000-0000-0000-0000-000000000203',
      '00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000101','CEO','fail-audit');
    RAISE EXCEPTION 'Audit failure was not propagated';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  PERFORM set_config('request.headers', jsonb_build_object('x-admin-delete-authorization', current_setting('test.ceo'))::text, true);
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
  BEGIN
    PERFORM public.admin_soft_delete_contributor('00000000-0000-0000-0000-000000000201',
      '00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000101','CEO','test reason');
    RAISE EXCEPTION 'Mismatched service subject unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Only the CEO or a platform admin may delete contributors' THEN RAISE; END IF;
  END;
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM public.admin_soft_delete_contributor('00000000-0000-0000-0000-000000000201',
    '00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000101','CEO','test reason');
  BEGIN
    PERFORM public.admin_soft_delete_contributor('00000000-0000-0000-0000-000000000201',
      '00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000101','CEO','test reason');
    RAISE EXCEPTION 'Replay unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Invalid or expired contributor deletion authorization' THEN RAISE; END IF;
  END;
  PERFORM set_config('request.headers', jsonb_build_object('x-admin-delete-authorization', current_setting('test.platform'))::text, true);
  PERFORM public.admin_soft_delete_contributor('00000000-0000-0000-0000-000000000202',
    '00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000102','PLATFORM_ADMIN');
  PERFORM set_config('request.headers', jsonb_build_object('x-admin-delete-authorization', current_setting('test.repeat'))::text, true);
  BEGIN
    PERFORM public.admin_soft_delete_contributor('00000000-0000-0000-0000-000000000201',
      '00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000101','CEO');
    RAISE EXCEPTION 'Repeat deletion unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Contributor not found or already deleted' THEN RAISE; END IF;
  END;
END;
$test$;
RESET ROLE;

SET ROLE service_role;
DO $test$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
  PERFORM public.admin_hide_story('00000000-0000-0000-0000-000000000401');
  BEGIN
    PERFORM public.admin_hide_story('00000000-0000-0000-0000-000000000402');
    RAISE EXCEPTION 'Cross-city hide unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Story is outside the administrator city scope' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.admin_freeze_story('00000000-0000-0000-0000-000000000401');
    RAISE EXCEPTION 'CITY_ADMIN freeze unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Active admin account not found for the current user' THEN RAISE; END IF;
  END;
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
  PERFORM public.admin_hide_story('00000000-0000-0000-0000-000000000402');
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
  PERFORM public.admin_freeze_story('00000000-0000-0000-0000-000000000402');
  PERFORM public.admin_unfreeze_story('00000000-0000-0000-0000-000000000402');
END;
$test$;
RESET ROLE;

DO $test$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
  BEGIN
    PERFORM public.admin_republish_story('00000000-0000-0000-0000-000000000402');
    RAISE EXCEPTION 'Owner bypassed the publication guard';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Publication fields can only be changed by the guarded publication workflow' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.admin_update_story_status(
      '00000000-0000-0000-0000-000000000402', 'republish', '{}'::jsonb
    );
    RAISE EXCEPTION 'Legacy status RPC bypassed the publication guard';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Publication fields can only be changed by the guarded publication workflow' THEN RAISE; END IF;
  END;
END;
$test$;

ALTER TABLE public.admin_action_logs ADD CONSTRAINT synthetic_story_audit_failure
  CHECK (action <> 'freeze_story') NOT VALID;
SET ROLE service_role;
DO $test$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
  BEGIN
    PERFORM public.admin_freeze_story('00000000-0000-0000-0000-000000000402');
    RAISE EXCEPTION 'Story audit failure did not propagate';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END;
$test$;
RESET ROLE;

DO $test$
BEGIN
  IF (SELECT count(*) FROM public.cities) <> 3
     OR NOT EXISTS (
       SELECT 1 FROM public.cities
       WHERE name = 'CEO City' AND slug = 'ceo-city' AND domain = 'ceo.example'
         AND status = 'draft' AND incorporated_year = 1900 AND country = 'US'
         AND state_province = 'CA' AND latitude = 1 AND longitude = 2 AND population = 10
     ) THEN
    RAISE EXCEPTION 'Unexpected city creation results';
  END IF;
  IF (SELECT count(*) FROM public.admin_override_logs WHERE target_type = 'city') <> 8
     OR (SELECT count(*) FROM public.admin_override_logs WHERE target_type = 'story') <> 4
     OR (SELECT count(*) FROM public.admin_action_logs WHERE entity_type = 'city') <> 10
     OR (SELECT count(*) FROM public.admin_action_logs WHERE entity_type = 'story') <> 4
     OR EXISTS (
       SELECT 1 FROM public.admin_override_logs AS legacy
       WHERE NOT EXISTS (
         SELECT 1 FROM public.admin_action_logs AS canonical
         WHERE canonical.action = legacy.action AND canonical.entity_type = legacy.target_type
           AND canonical.entity_id::text = legacy.target_id
           AND canonical.actor_admin_id = legacy.admin_id
           AND canonical.metadata->>'city_id' = legacy.city_id::text
           AND canonical.metadata - 'city_id' = legacy.metadata - 'city_id'
       )
     )
     OR NOT EXISTS (
       SELECT 1 FROM public.admin_action_logs
       WHERE action = 'create_city' AND domain = 'cities'
         AND actor_user_id = '00000000-0000-0000-0000-000000000001'
         AND actor_admin_id = '00000000-0000-0000-0000-000000000101'
         AND actor_role = 'CEO'
         AND entity_id = (SELECT id FROM public.cities WHERE slug = 'ceo-city')
     )
     OR EXISTS (SELECT 1 FROM public.admin_action_logs WHERE metadata->>'reason' IN ('fail-audit', 'override-failure'))
     OR EXISTS (SELECT 1 FROM public.cities WHERE slug = 'audit-failure')
     OR NOT EXISTS (SELECT 1 FROM public.cities WHERE slug = 'named-platform-city' AND status = 'draft')
     OR (SELECT is_frozen FROM public.civic_stories WHERE id = '00000000-0000-0000-0000-000000000402') THEN
    RAISE EXCEPTION 'RPC audit behavior or rollback was not preserved';
  END IF;
  IF (SELECT count(*) FROM public.contributors WHERE deleted_at IS NOT NULL AND is_active = false) <> 2
     OR NOT EXISTS (
       SELECT 1 FROM public.contributors
       WHERE id = '00000000-0000-0000-0000-000000000201'
         AND deleted_by = '00000000-0000-0000-0000-000000000001'
         AND updated_by = deleted_by AND updated_at IS NOT NULL
     )
     OR NOT EXISTS (
       SELECT 1 FROM public.contributors
       WHERE id = '00000000-0000-0000-0000-000000000203'
         AND deleted_at IS NULL AND is_active = true
     )
     OR (SELECT count(*) FROM public.admin_action_logs WHERE entity_type = 'contributor') <> 2
     OR NOT EXISTS (
       SELECT 1 FROM public.admin_contributor_delete_authorizations
       WHERE token_hash = sha256(decode(current_setting('test.failure'), 'hex'))
     )
     OR NOT EXISTS (
       SELECT 1 FROM public.admin_action_logs
       WHERE actor_user_id = '00000000-0000-0000-0000-000000000001'
         AND actor_admin_id = '00000000-0000-0000-0000-000000000101'
         AND actor_role = 'CEO' AND action = 'contributor_soft_deleted'
         AND domain = 'contributors' AND entity_type = 'contributor'
         AND entity_id = '00000000-0000-0000-0000-000000000201'
         AND metadata->>'reason' = 'test reason' AND metadata->>'soft_delete' = 'true'
         AND metadata->>'city_id' = '00000000-0000-0000-0000-000000000301'
     ) THEN
    RAISE EXCEPTION 'Contributor deletion or audit behavior was not preserved';
  END IF;
END;
$test$;
