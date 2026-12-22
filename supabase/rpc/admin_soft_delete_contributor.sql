-- Soft delete a contributor. Never removes the row.
-- Requires contributors.deleted_at (timestamptz) and contributors.deleted_by (uuid).
-- Requires the single-use authorization infrastructure from the reconciliation migration.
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
           SELECT 1 FROM public.admin_users AS au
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

REVOKE ALL ON FUNCTION public.admin_soft_delete_contributor(uuid, uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_soft_delete_contributor(uuid, uuid, uuid, text, text) TO service_role;
