-- Production Story trigger definitions exported 2026-12-22; dependencies are synthetic.

CREATE OR REPLACE FUNCTION public.guard_civic_story_editorial_workflow()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_token public.story_editorial_write_tokens%ROWTYPE;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.review_status IS NOT NULL
       OR NEW.submitted_at IS NOT NULL
       OR NEW.revision_requested IS TRUE
       OR NEW.revision_notes IS NOT NULL
       OR NEW.revision_submitted_at IS NOT NULL
       OR NEW.editor_id IS NOT NULL
       OR NEW.reviewed_at IS NOT NULL
       OR NEW.review_notes IS NOT NULL THEN
      RAISE EXCEPTION 'Editorial workflow fields can only be set by the guarded workflow';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.review_status IS DISTINCT FROM NEW.review_status
     OR OLD.submitted_at IS DISTINCT FROM NEW.submitted_at
     OR OLD.revision_requested IS DISTINCT FROM NEW.revision_requested
     OR OLD.revision_notes IS DISTINCT FROM NEW.revision_notes
     OR OLD.revision_submitted_at IS DISTINCT FROM NEW.revision_submitted_at
     OR OLD.editor_id IS DISTINCT FROM NEW.editor_id
     OR OLD.reviewed_at IS DISTINCT FROM NEW.reviewed_at
     OR OLD.review_notes IS DISTINCT FROM NEW.review_notes THEN
    IF OLD.review_status = 'published'
       AND NEW.review_status = 'approved'
       AND OLD.is_published IS TRUE
       AND NEW.is_published IS FALSE
       AND OLD.submitted_at IS NOT DISTINCT FROM NEW.submitted_at
       AND OLD.revision_requested IS NOT DISTINCT FROM NEW.revision_requested
       AND OLD.revision_notes IS NOT DISTINCT FROM NEW.revision_notes
       AND OLD.revision_submitted_at IS NOT DISTINCT FROM NEW.revision_submitted_at
       AND OLD.editor_id IS NOT DISTINCT FROM NEW.editor_id
       AND OLD.reviewed_at IS NOT DISTINCT FROM NEW.reviewed_at
       AND OLD.review_notes IS NOT DISTINCT FROM NEW.review_notes
       AND auth.role() = 'service_role' THEN
      RETURN NEW;
    END IF;

    IF OLD.review_status = 'approved'
       AND NEW.review_status = 'published'
       AND NEW.is_published IS TRUE
       AND OLD.submitted_at IS NOT DISTINCT FROM NEW.submitted_at
       AND OLD.revision_requested IS NOT DISTINCT FROM NEW.revision_requested
       AND OLD.revision_notes IS NOT DISTINCT FROM NEW.revision_notes
       AND OLD.revision_submitted_at IS NOT DISTINCT FROM NEW.revision_submitted_at
       AND OLD.editor_id IS NOT DISTINCT FROM NEW.editor_id
       AND OLD.reviewed_at IS NOT DISTINCT FROM NEW.reviewed_at
       AND OLD.review_notes IS NOT DISTINCT FROM NEW.review_notes
       AND (
         current_setting('app.publication_transaction', true) = 'on'
         OR EXISTS (
           SELECT 1
           FROM public.story_visibility_restore_tokens AS restore_token
           WHERE restore_token.transaction_id = pg_catalog.txid_current()
             AND restore_token.story_id = OLD.id
         )
       ) THEN
      RETURN NEW;
    END IF;

    DELETE FROM public.story_editorial_write_tokens
    WHERE transaction_id = pg_catalog.txid_current()
      AND story_id = OLD.id
      AND next_review_status IS NOT DISTINCT FROM NEW.review_status
      AND actor_user_id = auth.uid()
    RETURNING * INTO v_token;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Editorial workflow fields can only be changed by the guarded workflow';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.guard_civic_story_financial_publication()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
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

CREATE OR REPLACE FUNCTION public.require_ai_review_before_publication()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_latest_ai_event text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.review_status = 'published' OR NEW.is_published IS TRUE THEN
      RAISE EXCEPTION 'Stories must be published through the guarded publication workflow';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.review_status = 'published' AND NEW.review_status = 'published' THEN
    RETURN NEW;
  END IF;

  IF NEW.review_status = 'published'
     OR (NEW.is_published IS TRUE AND OLD.is_published IS DISTINCT FROM TRUE) THEN
    IF OLD.review_status IS DISTINCT FROM 'approved'
       OR NEW.review_status IS DISTINCT FROM 'published'
       OR NEW.is_published IS DISTINCT FROM TRUE THEN
      RAISE EXCEPTION 'Only an approved story may enter publication';
    END IF;

    IF OLD.published_at IS NOT NULL AND OLD.published_by IS NOT NULL THEN
      RETURN NEW;
    END IF;

    SELECT review.event_type
    INTO v_latest_ai_event
    FROM public.story_reviews AS review
    WHERE review.story_id = OLD.id
      AND review.event_type IN (
        'ai_review_queued', 'ai_review_completed', 'ai_review_failed'
      )
    ORDER BY review.submission_version DESC, review.event_sequence DESC
    LIMIT 1;

    IF v_latest_ai_event IS DISTINCT FROM 'ai_review_completed' THEN
      RAISE EXCEPTION 'Publication requires a completed AI review';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.civic_require_published_panorama()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.is_published IS TRUE THEN
    RETURN NEW;
  END IF;

  IF NEW.city_id IS NOT NULL
     AND public.city_requires_published_panorama(NEW.city_id)
     AND NOT EXISTS (
       SELECT 1
       FROM public.panoramas AS p
       WHERE p.civic_object_type = TG_ARGV[0]
         AND p.civic_object_id = NEW.id
         AND p.city_id = NEW.city_id
         AND p.status = 'published'
     ) THEN
    RAISE EXCEPTION 'this city requires a published panorama before publishing'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_story_page_settings()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF NEW.review_status = 'published' AND NEW.is_published IS TRUE THEN
    INSERT INTO public.story_page_settings (city_id, civic_story_id)
    VALUES (NEW.city_id, NEW.id)
    ON CONFLICT (civic_story_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.search_index_civic_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_entity_type text := CASE WHEN TG_TABLE_NAME = 'civic_stories' THEN 'story' ELSE 'object' END;
  v_old_id uuid;
BEGIN
  IF TG_OP = 'DELETE' OR (TG_OP = 'UPDATE' AND OLD.id IS DISTINCT FROM NEW.id) THEN
    v_old_id := OLD.id;
    PERFORM pg_advisory_xact_lock(hashtextextended(v_old_id::text, 0));
    UPDATE public.search_index
    SET is_published = false, indexed_at = now()
    WHERE entity_id = v_old_id AND (
      (entity_type = v_entity_type AND facet = 'primary')
      OR (TG_TABLE_NAME = 'civic_eras' AND entity_type = 'codex' AND facet = 'codex')
    );
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  PERFORM public.search_index_civic_record(TG_TABLE_NAME, NEW.id);
  RETURN NEW;
END;
$function$;

CREATE TRIGGER civic_stories_guard_editorial_workflow_insert BEFORE INSERT ON civic_stories FOR EACH ROW EXECUTE FUNCTION guard_civic_story_editorial_workflow();
CREATE TRIGGER civic_stories_guard_editorial_workflow_update BEFORE UPDATE OF review_status, submitted_at, revision_requested, revision_notes, revision_submitted_at, editor_id, reviewed_at, review_notes ON civic_stories FOR EACH ROW EXECUTE FUNCTION guard_civic_story_editorial_workflow();
CREATE TRIGGER civic_stories_guard_publication_insert BEFORE INSERT ON civic_stories FOR EACH ROW EXECUTE FUNCTION guard_civic_story_financial_publication();
CREATE TRIGGER civic_stories_guard_publication_update BEFORE UPDATE OF is_published, review_status, published_at, published_by ON civic_stories FOR EACH ROW EXECUTE FUNCTION guard_civic_story_financial_publication();
CREATE TRIGGER civic_stories_require_ai_review_before_publication BEFORE INSERT OR UPDATE OF review_status, is_published ON civic_stories FOR EACH ROW EXECUTE FUNCTION require_ai_review_before_publication();
CREATE TRIGGER set_updated_at_stories BEFORE UPDATE ON civic_stories FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_civic_stories_require_published_panorama BEFORE INSERT OR UPDATE OF is_published ON civic_stories FOR EACH ROW WHEN (new.is_published IS TRUE) EXECUTE FUNCTION civic_require_published_panorama('civic_story');
CREATE TRIGGER trg_story_page_settings_on_publish AFTER INSERT OR UPDATE ON civic_stories FOR EACH ROW EXECUTE FUNCTION create_story_page_settings();
CREATE TRIGGER trg_sync_search_civic_stories AFTER INSERT OR DELETE OR UPDATE ON civic_stories FOR EACH ROW EXECUTE FUNCTION search_index_civic_trigger();
