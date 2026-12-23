\set ON_ERROR_STOP on

ALTER TABLE public.admin_action_logs DROP CONSTRAINT synthetic_story_audit_failure;

ALTER TABLE public.civic_stories
  ADD COLUMN submitted_at timestamptz,
  ADD COLUMN revision_requested boolean,
  ADD COLUMN revision_notes text,
  ADD COLUMN revision_submitted_at timestamptz,
  ADD COLUMN editor_id uuid,
  ADD COLUMN reviewed_at timestamptz,
  ADD COLUMN review_notes text;

CREATE TABLE public.story_editorial_write_tokens (
  transaction_id bigint,
  story_id uuid,
  next_review_status text,
  actor_user_id uuid
);
CREATE TABLE public.story_visibility_restore_tokens (transaction_id bigint, story_id uuid);
CREATE TABLE public.production_units (story_id uuid);
CREATE TABLE public.story_reviews (
  story_id uuid,
  event_type text,
  submission_version integer,
  event_sequence integer
);
CREATE TABLE public.panoramas (
  civic_object_type text,
  civic_object_id uuid,
  city_id uuid,
  status text
);
CREATE TABLE public.story_page_settings (city_id uuid, civic_story_id uuid UNIQUE);
CREATE TABLE public.search_index (
  entity_id uuid,
  entity_type text,
  facet text,
  is_published boolean,
  indexed_at timestamptz
);
CREATE TABLE public.synthetic_search_calls (story_id uuid);

CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$
  SELECT current_setting('request.jwt.claim.role', true)
$$;
CREATE FUNCTION public.city_requires_published_panorama(uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$ SELECT false $$;
CREATE FUNCTION public.search_index_civic_record(text, uuid) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  IF current_setting('test.fail_search', true) = 'true' THEN
    RAISE EXCEPTION 'synthetic search failure';
  END IF;
  INSERT INTO public.synthetic_search_calls VALUES ($2);
END;
$$;

INSERT INTO public.civic_stories (
  id, city_id, is_published, is_frozen, review_status, published_at, published_by
) VALUES
  ('00000000-0000-0000-0000-000000000403', '00000000-0000-0000-0000-000000000301',
   true, false, 'published', now(), '00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000404', '00000000-0000-0000-0000-000000000301',
   true, false, 'published', now(), '00000000-0000-0000-0000-000000000001');

DROP TRIGGER civic_stories_guard_publication_update ON public.civic_stories;
\ir admin-story-trigger-definitions.fixture.sql

SET ROLE service_role;
DO $test$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
  PERFORM public.admin_freeze_story('00000000-0000-0000-0000-000000000403');
  PERFORM public.admin_unfreeze_story('00000000-0000-0000-0000-000000000403');
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
  PERFORM public.admin_hide_story('00000000-0000-0000-0000-000000000403');

  PERFORM set_config('test.fail_search', 'true', true);
  BEGIN
    PERFORM public.admin_hide_story('00000000-0000-0000-0000-000000000404');
    RAISE EXCEPTION 'Search failure did not propagate';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'synthetic search failure' THEN RAISE; END IF;
  END;
END;
$test$;
RESET ROLE;

DO $test$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.civic_stories
    WHERE id = '00000000-0000-0000-0000-000000000403'
      AND is_published = false AND is_frozen = false
  ) OR NOT EXISTS (
    SELECT 1 FROM public.story_page_settings
    WHERE civic_story_id = '00000000-0000-0000-0000-000000000403'
  ) OR (SELECT count(*) FROM public.synthetic_search_calls
        WHERE story_id = '00000000-0000-0000-0000-000000000403') <> 3
    OR (SELECT count(*) FROM public.admin_action_logs
        WHERE entity_id = '00000000-0000-0000-0000-000000000403') <> 3
    OR NOT EXISTS (
      SELECT 1 FROM public.civic_stories
      WHERE id = '00000000-0000-0000-0000-000000000404' AND is_published = true
    )
    OR EXISTS (
      SELECT 1 FROM public.admin_action_logs
      WHERE entity_id = '00000000-0000-0000-0000-000000000404'
    ) THEN
    RAISE EXCEPTION 'Story triggers did not preserve mutation, audit, or rollback behavior';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
  BEGIN
    PERFORM public.admin_republish_story('00000000-0000-0000-0000-000000000403');
    RAISE EXCEPTION 'Legacy republish bypassed the production guard';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Previously published stories require an authorized visibility restore' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.admin_update_story_status(
      '00000000-0000-0000-0000-000000000403', 'republish', '{}'::jsonb
    );
    RAISE EXCEPTION 'Legacy status RPC bypassed the production guard';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Previously published stories require an authorized visibility restore' THEN RAISE; END IF;
  END;
END;
$test$;
