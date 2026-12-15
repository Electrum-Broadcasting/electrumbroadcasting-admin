BEGIN;

CREATE TABLE public.story_visibility_restore_tokens (
  transaction_id bigint NOT NULL,
  story_id uuid NOT NULL,
  PRIMARY KEY (transaction_id, story_id)
);

REVOKE ALL ON public.story_visibility_restore_tokens
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.guard_civic_story_financial_publication()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  IF TG_OP = 'UPDATE'
     AND OLD.published_at IS NOT NULL
     AND OLD.published_by IS NOT NULL
     AND (
       (NEW.is_published IS TRUE AND OLD.is_published IS DISTINCT FROM TRUE)
       OR (NEW.review_status = 'published' AND OLD.review_status IS DISTINCT FROM 'published')
     ) THEN
    IF OLD.is_published IS NOT TRUE
       AND NEW.is_published IS TRUE
       AND OLD.review_status IN ('approved', 'published')
       AND NEW.review_status = 'published'
       AND NEW.published_at IS NOT DISTINCT FROM OLD.published_at
       AND NEW.published_by IS NOT DISTINCT FROM OLD.published_by
       AND EXISTS (
         SELECT 1 FROM public.production_units AS unit
         WHERE unit.story_id = OLD.id
       ) THEN
      DELETE FROM public.story_visibility_restore_tokens
      WHERE transaction_id = pg_catalog.txid_current()
        AND story_id = OLD.id;
      IF FOUND THEN
        RETURN NEW;
      END IF;
    END IF;
    RAISE EXCEPTION 'Previously published stories require an authorized visibility restore';
  END IF;

  IF current_setting('app.publication_transaction', true) = 'on' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.is_published IS TRUE
       OR NEW.review_status = 'published'
       OR NEW.published_at IS NOT NULL
       OR NEW.published_by IS NOT NULL THEN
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
$function$;

CREATE FUNCTION public.admin_restore_story_visibility(
  p_story_id uuid,
  p_expected_city_id uuid,
  p_actor_admin_id uuid,
  p_actor_auth_uid uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_admin public.admin_users%ROWTYPE;
  v_story public.civic_stories%ROWTYPE;
  v_log_id uuid;
BEGIN
  IF p_story_id IS NULL OR p_expected_city_id IS NULL
     OR p_actor_admin_id IS NULL OR p_actor_auth_uid IS NULL THEN
    RAISE EXCEPTION 'Missing required identifier';
  END IF;

  SELECT * INTO v_admin
  FROM public.admin_users
  WHERE id = p_actor_admin_id
  FOR SHARE;
  IF NOT FOUND OR v_admin.auth_uid IS DISTINCT FROM p_actor_auth_uid::text
     OR v_admin.status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'Actor is not an active linked administrator';
  END IF;

  SELECT * INTO v_story
  FROM public.civic_stories
  WHERE id = p_story_id
  FOR UPDATE;
  IF NOT FOUND OR v_story.city_id IS DISTINCT FROM p_expected_city_id THEN
    RAISE EXCEPTION 'Story not found or city changed';
  END IF;

  IF v_admin.role = 'CITY_ADMIN' THEN
    IF NOT COALESCE(v_story.city_id = ANY(v_admin.city_ids), false) THEN
      RAISE EXCEPTION 'Story is outside the administrator city scope';
    END IF;
  ELSIF v_admin.role IN ('CEO', 'PLATFORM_ADMIN') THEN
    IF v_story.review_status IS DISTINCT FROM 'published' THEN
      RAISE EXCEPTION 'Only CITY_ADMIN may restore an editorially unpublished story';
    END IF;
  ELSE
    RAISE EXCEPTION 'Operation is not allowed for this role';
  END IF;

  IF v_story.is_published IS TRUE
     OR v_story.review_status IS NULL
     OR v_story.review_status NOT IN ('approved', 'published') THEN
    RAISE EXCEPTION 'Story is not eligible for visibility restoration';
  END IF;
  IF v_story.published_at IS NULL OR v_story.published_by IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM public.production_units AS unit
       WHERE unit.story_id = v_story.id
     ) THEN
    RAISE EXCEPTION 'Original publication and production unit are required';
  END IF;
  IF v_story.safety_hold IS DISTINCT FROM false
     OR COALESCE(v_story.is_frozen, false) THEN
    RAISE EXCEPTION 'Story is on hold or frozen';
  END IF;

  INSERT INTO public.story_visibility_restore_tokens (transaction_id, story_id)
  VALUES (pg_catalog.txid_current(), v_story.id);

  UPDATE public.civic_stories
  SET is_published = true,
      review_status = CASE
        WHEN v_admin.role = 'CITY_ADMIN' THEN 'published'
        ELSE review_status
      END
  WHERE id = v_story.id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Story visibility restoration did not persist';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.story_visibility_restore_tokens
    WHERE transaction_id = pg_catalog.txid_current() AND story_id = v_story.id
  ) THEN
    RAISE EXCEPTION 'Story visibility restore guard did not consume its authorization';
  END IF;

  INSERT INTO public.admin_action_logs (
    actor_user_id, actor_admin_id, actor_role, action,
    domain, entity_type, entity_id, metadata
  ) VALUES (
    p_actor_auth_uid, v_admin.id, v_admin.role,
    CASE WHEN v_admin.role = 'CITY_ADMIN'
      THEN 'story_visibility_restored'
      ELSE 'story_admin_republished'
    END,
    'editorial', 'story', v_story.id,
    jsonb_build_object('city_id', v_story.city_id)
  ) RETURNING id INTO v_log_id;

  SELECT * INTO STRICT v_story FROM public.civic_stories WHERE id = p_story_id;
  RETURN jsonb_build_object(
    'story_id', v_story.id, 'city_id', v_story.city_id,
    'operation', 'restore_visibility', 'audit_id', v_log_id,
    'is_published', v_story.is_published, 'review_status', v_story.review_status,
    'safety_hold', v_story.safety_hold, 'safety_hold_notes', v_story.safety_hold_notes
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_restore_story_visibility(uuid, uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_restore_story_visibility(uuid, uuid, uuid, uuid)
  TO service_role;

COMMIT;
