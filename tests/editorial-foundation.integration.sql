\set ON_ERROR_STOP on

CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;

CREATE SCHEMA auth;
CREATE FUNCTION auth.uid()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
CREATE FUNCTION auth.role()
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.role', true), '')
$$;
GRANT USAGE ON SCHEMA auth TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.role() TO authenticated, service_role;

CREATE TABLE public.cities (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  status text NOT NULL
);
CREATE TABLE public.contributors (
  id uuid PRIMARY KEY,
  auth_user_id uuid,
  city_id uuid,
  is_active boolean,
  deleted_at timestamptz,
  display_name text NOT NULL
);
CREATE TABLE public.admin_users (
  id uuid PRIMARY KEY,
  user_id uuid,
  status text NOT NULL,
  role text NOT NULL,
  city_ids uuid[]
);
CREATE TABLE public.civic_stories (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  title text NOT NULL,
  body text,
  summary text,
  city_id uuid,
  contributor_id uuid,
  editor_id uuid,
  is_published boolean DEFAULT false,
  is_frozen boolean DEFAULT false,
  safety_hold boolean DEFAULT false,
  review_status text,
  submitted_at timestamptz,
  revision_requested boolean DEFAULT false,
  revision_notes text,
  revision_submitted_at timestamptz,
  reviewed_at timestamptz,
  review_notes text,
  updated_at timestamptz DEFAULT now(),
  updated_by uuid,
  published_at timestamptz,
  published_by uuid
);
CREATE TABLE public.admin_action_logs (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  actor_user_id uuid,
  actor_admin_id uuid,
  actor_role text,
  action text NOT NULL,
  domain text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.story_visibility_restore_tokens (
  transaction_id bigint NOT NULL,
  story_id uuid NOT NULL,
  PRIMARY KEY (transaction_id, story_id)
);
CREATE TABLE public.production_units (
  story_id uuid NOT NULL
);
GRANT SELECT ON public.production_units TO service_role;

CREATE FUNCTION public.synthetic_publication_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND OLD.published_at IS NOT NULL
     AND OLD.published_by IS NOT NULL
     AND OLD.is_published IS DISTINCT FROM TRUE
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
    RAISE EXCEPTION 'Previously published stories require an authorized visibility restore';
  END IF;
  IF current_setting('app.publication_transaction', true) = 'on' THEN
    RETURN NEW;
  END IF;
  IF NEW.is_published IS TRUE OR NEW.review_status = 'published' THEN
    RAISE EXCEPTION 'guarded publication transaction required';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER civic_stories_guard_publication_insert
  BEFORE INSERT ON public.civic_stories
  FOR EACH ROW EXECUTE FUNCTION public.synthetic_publication_guard();
CREATE TRIGGER civic_stories_guard_publication_update
  BEFORE UPDATE OF review_status, is_published ON public.civic_stories
  FOR EACH ROW EXECUTE FUNCTION public.synthetic_publication_guard();

\ir ../supabase/migrations/20261215001002_editorial_foundation.sql

INSERT INTO public.cities (id, name, status)
VALUES ('11111111-1111-4111-8111-111111111111', 'Test City', 'active');
INSERT INTO public.contributors (
  id, auth_user_id, city_id, is_active, display_name
)
VALUES (
  '22222222-2222-4222-8222-222222222222',
  '33333333-3333-4333-8333-333333333333',
  '11111111-1111-4111-8111-111111111111',
  true,
  'Contributor One'
);
INSERT INTO public.admin_users (id, user_id, status, role, city_ids)
VALUES (
  '44444444-4444-4444-8444-444444444444',
  '55555555-5555-4555-8555-555555555555',
  'active',
  'EDITOR',
  ARRAY['11111111-1111-4111-8111-111111111111'::uuid]
);

SELECT set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', false);
SELECT set_config('request.jwt.claim.role', 'authenticated', false);
SET ROLE authenticated;
SELECT public.create_contributor_story_draft(
  'A Test Story'
) AS story_id \gset
SELECT set_config('test.story_id', :'story_id', false);
SELECT public.save_contributor_story_draft(
  :'story_id'::uuid,
  'A Test Story',
  pg_catalog.array_to_string(pg_catalog.array_fill('short'::text, ARRAY[499]), ' '),
  'A concise summary'
);
DO $$
DECLARE
  v_error text;
BEGIN
  BEGIN
    PERFORM public.submit_civic_story(
      current_setting('test.story_id')::uuid
    );
    RAISE EXCEPTION 'A story below the word minimum was submitted';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_error = MESSAGE_TEXT;
    IF v_error <> 'Story must contain at least 500 words' THEN
      RAISE;
    END IF;
  END;
END;
$$;
SELECT public.save_contributor_story_draft(
  :'story_id'::uuid,
  'A Test Story',
  pg_catalog.array_to_string(pg_catalog.array_fill('word'::text, ARRAY[500]), ' '),
  'A concise summary'
);
SELECT public.submit_civic_story(:'story_id'::uuid);
RESET ROLE;

DO $$
DECLARE
  v_story public.civic_stories%ROWTYPE;
  v_story_id uuid := (
    current_setting('test.story_id')::uuid
  );
BEGIN
  SELECT * INTO STRICT v_story FROM public.civic_stories WHERE id = v_story_id;
  IF v_story.review_status <> 'submitted'
     OR v_story.submitted_at IS NULL
     OR v_story.is_published IS TRUE THEN
    RAISE EXCEPTION 'Initial submission did not enter the expected state';
  END IF;
  IF (
    SELECT count(*) FROM public.story_reviews
    WHERE story_id = v_story_id AND event_type = 'ai_review_queued'
  ) <> 1 THEN
    RAISE EXCEPTION 'Submission did not queue an AI review record';
  END IF;
END;
$$;

GRANT SELECT, UPDATE (review_status) ON public.civic_stories TO authenticated;
SET ROLE authenticated;
DO $$
DECLARE
  v_error text;
BEGIN
  BEGIN
    UPDATE public.civic_stories
    SET review_status = 'approved'
    WHERE id = current_setting('test.story_id')::uuid;
    RAISE EXCEPTION 'Direct lifecycle update unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_error = MESSAGE_TEXT;
    IF v_error <> 'Editorial workflow fields can only be changed by the guarded workflow' THEN
      RAISE;
    END IF;
  END;
END;
$$;
RESET ROLE;
REVOKE SELECT, UPDATE (review_status) ON public.civic_stories FROM authenticated;

INSERT INTO public.admin_users (id, user_id, status, role, city_ids) VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
   'active', 'EDITOR', ARRAY['cccccccc-cccc-4ccc-8ccc-cccccccccccc'::uuid]),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
   'active', 'CITY_ADMIN', ARRAY['11111111-1111-4111-8111-111111111111'::uuid]);

SELECT set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', false);
SET ROLE authenticated;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.get_editorial_review_queue()) THEN
    RAISE EXCEPTION 'Editor saw a story outside their assigned city';
  END IF;
  BEGIN
    PERFORM public.claim_civic_story_for_review(current_setting('test.story_id')::uuid);
    RAISE EXCEPTION 'Editor claimed a story outside their assigned city';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Story not found in an assigned city' THEN RAISE; END IF;
  END;
END;
$$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', false);
SET ROLE authenticated;
DO $$
BEGIN
  BEGIN
    PERFORM public.get_editorial_review_queue();
    RAISE EXCEPTION 'Non-Editor accessed the review queue';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'An active Editor account is required' THEN RAISE; END IF;
  END;
END;
$$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', false);
SELECT set_config('request.jwt.claim.role', 'authenticated', false);
DO $$
DECLARE
  v_queue_row record;
BEGIN
  SELECT * INTO STRICT v_queue_row
  FROM public.get_editorial_review_queue()
  WHERE story_id = current_setting('test.story_id')::uuid;

  IF v_queue_row.ai_review_status IS DISTINCT FROM 'awaiting_ai'
     OR v_queue_row.review_status IS DISTINCT FROM 'submitted'
     OR v_queue_row.contributor_name IS DISTINCT FROM 'Contributor One' THEN
    RAISE EXCEPTION 'Editor queue did not expose the pending story correctly';
  END IF;
END;
$$;
DO $$
BEGIN
  BEGIN
    PERFORM public.claim_civic_story_for_review(
      current_setting('test.story_id')::uuid
    );
    RAISE EXCEPTION 'Claim unexpectedly succeeded while AI review was pending';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Story is awaiting AI review' THEN
      RAISE;
    END IF;
  END;
END;
$$;

DO $$
DECLARE
  v_error text;
BEGIN
  BEGIN
    PERFORM public.complete_story_ai_review(
      current_setting('test.story_id')::uuid,
      1, 'ready', '{}'::jsonb
    );
    RAISE EXCEPTION 'Authenticated caller unexpectedly completed an AI review';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_error = MESSAGE_TEXT;
    IF v_error <> 'Only the trusted AI review service may complete an AI review' THEN
      RAISE;
    END IF;
  END;
END;
$$;

SELECT set_config('request.jwt.claim.role', 'service_role', false);
GRANT SELECT, UPDATE ON public.civic_stories TO service_role;
SET ROLE service_role;
DO $$
DECLARE
  v_error text;
BEGIN
  BEGIN
    PERFORM public.complete_story_ai_review(
      current_setting('test.story_id')::uuid,
      1,
      'ready',
      '{"raw_output":"do not expose"}'::jsonb
    );
    RAISE EXCEPTION 'Raw AI output unexpectedly passed findings validation';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_error = MESSAGE_TEXT;
    IF v_error <> 'AI findings must use the approved structured fields' THEN
      RAISE;
    END IF;
  END;
END;
$$;
SELECT public.complete_story_ai_review(
  :'story_id'::uuid, 1, 'ready', '{"assertions_identified": 2}'::jsonb
);
RESET ROLE;

SELECT set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', false);
SELECT set_config('request.jwt.claim.role', 'authenticated', false);
SET ROLE authenticated;
DO $$
DECLARE
  v_story record;
BEGIN
  SELECT * INTO STRICT v_story
  FROM public.get_contributor_story(current_setting('test.story_id')::uuid);

  IF v_story.ai_review_status IS DISTINCT FROM 'completed'
     OR v_story.ai_recommendation IS DISTINCT FROM 'ready'
     OR v_story.ai_findings->>'assertions_identified' IS DISTINCT FROM '2' THEN
    RAISE EXCEPTION 'AI recommendation was not exposed as advisory story data';
  END IF;
END;
$$;
RESET ROLE;

SELECT set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', false);
SELECT set_config('request.jwt.claim.role', 'authenticated', false);
SET ROLE authenticated;
SELECT public.claim_civic_story_for_review(:'story_id'::uuid);
SELECT public.decide_civic_story_review(
  :'story_id'::uuid, 'request_revision', 'Add a primary-source citation.'
);
RESET ROLE;

DO $$
DECLARE
  v_story public.civic_stories%ROWTYPE;
  v_story_id uuid := (
    current_setting('test.story_id')::uuid
  );
BEGIN
  SELECT * INTO STRICT v_story FROM public.civic_stories WHERE id = v_story_id;
  IF v_story.review_status <> 'revision_requested'
     OR v_story.revision_requested IS NOT TRUE
     OR v_story.revision_notes <> 'Add a primary-source citation.'
     OR v_story.reviewed_at IS NOT NULL THEN
    RAISE EXCEPTION 'Revision request did not preserve the workflow contract';
  END IF;
END;
$$;

SELECT set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', false);
SELECT set_config('request.jwt.claim.role', 'authenticated', false);
SET ROLE authenticated;
SELECT public.save_contributor_story_draft(
  :'story_id'::uuid,
  'A Test Story Revised',
  pg_catalog.array_to_string(pg_catalog.array_fill('revised'::text, ARRAY[500]), ' '),
  'Revised summary'
);
SELECT public.submit_civic_story(:'story_id'::uuid);
RESET ROLE;

DO $$
DECLARE
  v_story public.civic_stories%ROWTYPE;
  v_story_id uuid := (
    current_setting('test.story_id')::uuid
  );
BEGIN
  SELECT * INTO STRICT v_story FROM public.civic_stories WHERE id = v_story_id;
  IF v_story.review_status <> 'in_review'
     OR v_story.revision_requested IS TRUE
     OR v_story.revision_notes IS NOT NULL
     OR v_story.revision_submitted_at IS NULL
     OR v_story.editor_id <> '44444444-4444-4444-8444-444444444444' THEN
    RAISE EXCEPTION 'Revision resubmission did not preserve assignment/state';
  END IF;
END;
$$;

SELECT set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', false);
SELECT set_config('request.jwt.claim.role', 'authenticated', false);
SET ROLE authenticated;
DO $$
BEGIN
  BEGIN
    PERFORM public.decide_civic_story_review(
      current_setting('test.story_id')::uuid, 'approve', 'Premature approval'
    );
    RAISE EXCEPTION 'A resubmitted story was approved before its AI review';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Editorial decisions require a completed AI review' THEN RAISE; END IF;
  END;
END;
$$;
RESET ROLE;

SELECT set_config('request.jwt.claim.role', 'service_role', false);
SET ROLE service_role;
SELECT public.complete_story_ai_review(
  :'story_id'::uuid, 2, 'ready', '{"assertions_identified": 3}'::jsonb
);
RESET ROLE;

SELECT set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', false);
SELECT set_config('request.jwt.claim.role', 'authenticated', false);
SET ROLE authenticated;
SELECT public.decide_civic_story_review(
  :'story_id'::uuid, 'approve', 'Evidence reviewed and approved.'
);
RESET ROLE;

DO $$
DECLARE
  v_story public.civic_stories%ROWTYPE;
  v_story_id uuid := (
    current_setting('test.story_id')::uuid
  );
BEGIN
  SELECT * INTO STRICT v_story FROM public.civic_stories WHERE id = v_story_id;
  IF v_story.review_status <> 'approved'
     OR v_story.reviewed_at IS NULL
     OR v_story.review_notes <> 'Evidence reviewed and approved.'
     OR v_story.is_published IS TRUE THEN
    RAISE EXCEPTION 'Editorial approval changed the wrong workflow fields';
  END IF;
  IF (
    SELECT count(*) FROM public.admin_action_logs
    WHERE entity_id = v_story_id
      AND action IN (
        'story_submitted', 'story_review_started',
        'story_revision_requested', 'story_revision_resubmitted',
        'story_editorially_approved'
      )
  ) <> 5 THEN
    RAISE EXCEPTION 'Workflow audit events are missing';
  END IF;
  IF (
    SELECT count(*) FROM public.story_reviews
    WHERE story_id = v_story_id AND event_type = 'ai_review_completed'
  ) <> 2 THEN
    RAISE EXCEPTION 'AI results were not retained per submission';
  END IF;
END;
$$;

DO $$
DECLARE
  v_error text;
BEGIN
  BEGIN
    UPDATE public.story_reviews
    SET notes = 'rewritten'
    WHERE story_id = current_setting('test.story_id')::uuid
      AND event_type = 'approved';
    RAISE EXCEPTION 'Editorial review history was unexpectedly mutable';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_error = MESSAGE_TEXT;
    IF v_error <> 'Story review history is append-only' THEN
      RAISE;
    END IF;
  END;
END;
$$;

BEGIN;
SELECT set_config('app.publication_transaction', 'on', true);
INSERT INTO public.production_units (story_id)
VALUES (current_setting('test.story_id')::uuid);
UPDATE public.civic_stories
SET review_status = 'published',
    is_published = true,
    published_at = now(),
    published_by = '44444444-4444-4444-8444-444444444444'
WHERE id = current_setting('test.story_id')::uuid;
COMMIT;

SELECT set_config('request.jwt.claim.role', 'service_role', false);
SET ROLE service_role;
UPDATE public.civic_stories
SET review_status = 'approved',
    is_published = false
WHERE id = current_setting('test.story_id')::uuid;
RESET ROLE;

BEGIN;
INSERT INTO public.story_visibility_restore_tokens (transaction_id, story_id)
VALUES (pg_catalog.txid_current(), current_setting('test.story_id')::uuid);
UPDATE public.civic_stories
SET review_status = 'published',
    is_published = true
WHERE id = current_setting('test.story_id')::uuid;
COMMIT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.civic_stories
    WHERE id = current_setting('test.story_id')::uuid
      AND review_status = 'published'
      AND is_published IS TRUE
      AND published_at IS NOT NULL
      AND published_by = '44444444-4444-4444-8444-444444444444'
  ) THEN
    RAISE EXCEPTION 'Existing publication visibility restore was not preserved';
  END IF;
END;
$$;

SELECT set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', false);
SELECT set_config('request.jwt.claim.role', 'authenticated', false);
SET ROLE authenticated;
SELECT public.create_contributor_story_draft(
  'AI Gate Story'
) AS ai_gate_story_id \gset
SELECT set_config('test.ai_gate_story_id', :'ai_gate_story_id', false);
SELECT public.save_contributor_story_draft(
  :'ai_gate_story_id'::uuid,
  'AI Gate Story',
  pg_catalog.array_to_string(pg_catalog.array_fill('pending'::text, ARRAY[500]), ' '),
  NULL
);
SELECT public.submit_civic_story(:'ai_gate_story_id'::uuid);
RESET ROLE;

BEGIN;
INSERT INTO public.story_editorial_write_tokens (
  transaction_id, story_id, next_review_status, actor_user_id
)
VALUES (
  pg_catalog.txid_current(),
  current_setting('test.ai_gate_story_id')::uuid,
  'approved',
  '33333333-3333-4333-8333-333333333333'
);
UPDATE public.civic_stories
SET review_status = 'approved'
WHERE id = :'ai_gate_story_id'::uuid;

COMMIT;

BEGIN;
INSERT INTO public.story_editorial_write_tokens (
  transaction_id, story_id, next_review_status, actor_user_id
)
VALUES (
  pg_catalog.txid_current(),
  current_setting('test.ai_gate_story_id')::uuid,
  'published',
  '33333333-3333-4333-8333-333333333333'
);
SELECT set_config('app.publication_transaction', 'on', false);
DO $$
DECLARE
  v_error text;
BEGIN
  BEGIN
    UPDATE public.civic_stories
    SET review_status = 'published',
        is_published = true,
        published_at = now(),
        published_by = '44444444-4444-4444-8444-444444444444'
    WHERE id = current_setting('test.ai_gate_story_id')::uuid;
    RAISE EXCEPTION 'Publication unexpectedly bypassed the AI review gate';
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_error = MESSAGE_TEXT;
    IF v_error <> 'Publication requires a completed AI review' THEN
      RAISE;
    END IF;
  END;
END;
$$;
COMMIT;

RESET ROLE;
