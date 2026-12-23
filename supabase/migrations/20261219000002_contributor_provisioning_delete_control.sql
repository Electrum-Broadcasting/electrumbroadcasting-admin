BEGIN;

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
