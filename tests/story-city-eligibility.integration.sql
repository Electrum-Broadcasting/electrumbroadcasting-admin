\set ON_ERROR_STOP on
\ir editorial-foundation.integration.sql

CREATE TABLE public.publication_rate_cards (
  content_tier text PRIMARY KEY,
  gross_cost bigint NOT NULL,
  contributor_payout bigint NOT NULL,
  editor_payout bigint NOT NULL,
  is_active boolean NOT NULL
);
CREATE TABLE public.city_budget (
  id uuid PRIMARY KEY,
  city_id uuid NOT NULL,
  status text NOT NULL,
  allocated_cents bigint NOT NULL,
  spent_amount_cents bigint NOT NULL,
  updated_at timestamptz
);
ALTER TABLE public.production_units
  ADD COLUMN id uuid DEFAULT pg_catalog.gen_random_uuid(),
  ADD COLUMN city_id uuid,
  ADD COLUMN city_budget_id uuid,
  ADD COLUMN created_by uuid,
  ADD COLUMN title text,
  ADD COLUMN description text,
  ADD COLUMN content_tier text,
  ADD COLUMN gross_cost bigint,
  ADD COLUMN contributor_payout bigint,
  ADD COLUMN editor_payout bigint,
  ADD COLUMN status text;
CREATE TABLE public.payout_batch_items (
  payout_batch_id uuid,
  city_id uuid,
  civic_story_id uuid,
  production_unit_id uuid,
  payee_id uuid,
  payee_user_id uuid,
  payout_role text,
  contributor_id uuid,
  editor_admin_id uuid,
  description text,
  amount_cents bigint,
  status text
);
CREATE FUNCTION public.publication_write_audit(
  p_admin_id uuid, p_role text, p_action text, p_domain text,
  p_entity_type text, p_entity_id uuid, p_metadata jsonb
) RETURNS void LANGUAGE sql AS $$
  INSERT INTO public.admin_action_logs (
    actor_user_id, actor_admin_id, actor_role, action, domain,
    entity_type, entity_id, metadata
  ) VALUES (
    auth.uid(), p_admin_id, p_role, p_action, p_domain,
    p_entity_type, p_entity_id, p_metadata
  )
$$;

SELECT substring(
  pg_catalog.pg_read_file(:'publication_source')
  FROM '(?s)CREATE OR REPLACE FUNCTION public[.]publish_civic_story[(].*?[$]function[$];'
) \gexec
REVOKE ALL ON FUNCTION public.publish_civic_story(uuid, text) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.publish_civic_story(uuid, text) TO authenticated;

CREATE TEMP TABLE original_functions AS
SELECT p.oid, p.prosrc, p.proowner, p.proacl, p.prosecdef, p.proconfig
FROM pg_catalog.pg_proc AS p
WHERE p.oid IN (
  'public.create_contributor_story_draft(text)'::regprocedure,
  'public.submit_civic_story(uuid)'::regprocedure,
  'public.publish_civic_story(uuid,text)'::regprocedure
);

\ir ../supabase/migrations/20261216010000_story_city_eligibility.sql

DO $$
DECLARE
  item record;
  old_condition text;
  new_condition text;
BEGIN
  FOR item IN
    SELECT original.*, current_function.prosrc AS new_source,
           current_function.proowner AS new_owner, current_function.proacl AS new_acl,
           current_function.prosecdef AS new_security, current_function.proconfig AS new_config
    FROM original_functions AS original
    JOIN pg_catalog.pg_proc AS current_function ON current_function.oid = original.oid
  LOOP
    IF item.oid = 'public.publish_civic_story(uuid,text)'::regprocedure THEN
      old_condition := 'v_city_status IS DISTINCT FROM ''active''';
      new_condition := 'v_city_status IS DISTINCT FROM ''active'' AND v_city_status IS DISTINCT FROM ''published''';
    ELSE
      old_condition := 'city.status = ''active''';
      new_condition := 'city.status IN (''active'', ''published'')';
    END IF;
    IF item.new_source IS DISTINCT FROM pg_catalog.replace(item.prosrc, old_condition, new_condition)
       OR item.proowner IS DISTINCT FROM item.new_owner
       OR item.proacl IS DISTINCT FROM item.new_acl
       OR item.prosecdef IS DISTINCT FROM item.new_security
       OR item.proconfig IS DISTINCT FROM item.new_config THEN
      RAISE EXCEPTION 'Unexpected function or privilege change: %', item.oid::regprocedure;
    END IF;
  END LOOP;
END;
$$;

SELECT set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', false);
SELECT set_config('request.jwt.claim.role', 'authenticated', false);
DO $$
DECLARE
  city_status text;
  story_id uuid;
  error_message text;
  held_field text;
BEGIN
  FOREACH city_status IN ARRAY ARRAY['active', 'published', 'draft', 'frozen', 'other'] LOOP
    UPDATE public.cities SET status = city_status WHERE id = '11111111-1111-4111-8111-111111111111';
    BEGIN
      story_id := public.create_contributor_story_draft('City eligibility test');
      IF city_status NOT IN ('active', 'published') THEN
        RAISE EXCEPTION 'Ineligible city accepted: %', city_status;
      END IF;
      PERFORM public.save_contributor_story_draft(
        story_id, 'City eligibility test',
        pg_catalog.array_to_string(pg_catalog.array_fill('word'::text, ARRAY[500]), ' '), NULL
      );
      PERFORM public.submit_civic_story(story_id);
      IF city_status = 'published' THEN
        PERFORM pg_catalog.set_config('test.eligible_story', story_id::text, false);
      ELSE
        PERFORM pg_catalog.set_config('test.active_story', story_id::text, false);
      END IF;
    EXCEPTION WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS error_message = MESSAGE_TEXT;
      IF city_status IN ('active', 'published') OR error_message <> 'Story city is not active' THEN
        RAISE;
      END IF;
    END;
  END LOOP;

  UPDATE public.cities SET status = 'active' WHERE id = '11111111-1111-4111-8111-111111111111';
  story_id := public.create_contributor_story_draft('Submission eligibility test');
  PERFORM public.save_contributor_story_draft(
    story_id, 'Submission eligibility test',
    pg_catalog.array_to_string(pg_catalog.array_fill('word'::text, ARRAY[500]), ' '), NULL
  );
  FOREACH held_field IN ARRAY ARRAY['safety_hold', 'is_frozen'] LOOP
    EXECUTE pg_catalog.format('UPDATE public.civic_stories SET %I = true WHERE id = $1', held_field)
      USING story_id;
    BEGIN
      PERFORM public.submit_civic_story(story_id);
      RAISE EXCEPTION 'Held story submission unexpectedly succeeded';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'This story cannot be submitted while published or on hold' THEN RAISE; END IF;
    END;
    EXECUTE pg_catalog.format('UPDATE public.civic_stories SET %I = false WHERE id = $1', held_field)
      USING story_id;
  END LOOP;
  FOREACH city_status IN ARRAY ARRAY['draft', 'frozen', 'other'] LOOP
    UPDATE public.cities SET status = city_status WHERE id = '11111111-1111-4111-8111-111111111111';
    BEGIN
      PERFORM public.submit_civic_story(story_id);
      RAISE EXCEPTION 'Ineligible city submission accepted: %', city_status;
    EXCEPTION WHEN raise_exception THEN
      GET STACKED DIAGNOSTICS error_message = MESSAGE_TEXT;
      IF error_message <> 'Story title, body, and active city are required' THEN RAISE; END IF;
    END;
  END LOOP;
END;
$$;

UPDATE public.cities SET status = 'published' WHERE id = '11111111-1111-4111-8111-111111111111';
SELECT set_config('request.jwt.claim.role', 'service_role', false);
SELECT public.complete_story_ai_review(current_setting('test.eligible_story')::uuid, 1, 'ready', '{}'::jsonb);
SELECT public.complete_story_ai_review(current_setting('test.active_story')::uuid, 1, 'ready', '{}'::jsonb);
SELECT set_config('request.jwt.claim.role', 'authenticated', false);
SELECT set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', false);
SELECT public.claim_civic_story_for_review(current_setting('test.eligible_story')::uuid);
SELECT public.decide_civic_story_review(current_setting('test.eligible_story')::uuid, 'approve', 'Approved');
SELECT public.claim_civic_story_for_review(current_setting('test.active_story')::uuid);
SELECT public.decide_civic_story_review(current_setting('test.active_story')::uuid, 'approve', 'Approved');

INSERT INTO public.admin_users (id, user_id, status, role, city_ids) VALUES
  ('66666666-6666-4666-8666-666666666666', '77777777-7777-4777-8777-777777777777', 'active', 'CITY_ADMIN', ARRAY['11111111-1111-4111-8111-111111111111'::uuid]),
  ('88888888-8888-4888-8888-888888888888', '99999999-9999-4999-8999-999999999999', 'active', 'CEO', ARRAY['11111111-1111-4111-8111-111111111111'::uuid]);
INSERT INTO public.publication_rate_cards VALUES ('standard', 5000, 3000, 2000, true);
INSERT INTO public.city_budget VALUES (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111',
  'active', 10000, 0, NULL
);

SELECT set_config('request.jwt.claim.sub', '99999999-9999-4999-8999-999999999999', false);
DO $$
BEGIN
  BEGIN
    PERFORM public.publish_civic_story(current_setting('test.eligible_story')::uuid, 'standard');
    RAISE EXCEPTION 'CEO publication unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Only CITY_ADMIN may publish stories' THEN RAISE; END IF;
  END;
END;
$$;

SELECT set_config('request.jwt.claim.sub', '77777777-7777-4777-8777-777777777777', false);
DO $$
DECLARE
  city_status text;
BEGIN
  FOREACH city_status IN ARRAY ARRAY['draft', 'frozen', 'other'] LOOP
    UPDATE public.cities SET status = city_status WHERE id = '11111111-1111-4111-8111-111111111111';
    BEGIN
      PERFORM public.publish_civic_story(current_setting('test.eligible_story')::uuid, 'standard');
      RAISE EXCEPTION 'Ineligible city publication accepted: %', city_status;
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'Story city is not active' THEN RAISE; END IF;
    END;
  END LOOP;
END;
$$;
UPDATE public.cities SET status = 'published' WHERE id = '11111111-1111-4111-8111-111111111111';
DO $$
DECLARE
  held_field text;
BEGIN
  FOREACH held_field IN ARRAY ARRAY['safety_hold', 'is_frozen'] LOOP
    EXECUTE pg_catalog.format('UPDATE public.civic_stories SET %I = true WHERE id = $1', held_field)
      USING current_setting('test.eligible_story')::uuid;
    BEGIN
      PERFORM public.publish_civic_story(current_setting('test.eligible_story')::uuid, 'standard');
      RAISE EXCEPTION 'Held story publication unexpectedly succeeded';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'Story is on hold or frozen' THEN RAISE; END IF;
    END;
    EXECUTE pg_catalog.format('UPDATE public.civic_stories SET %I = false WHERE id = $1', held_field)
      USING current_setting('test.eligible_story')::uuid;
  END LOOP;
END;
$$;

BEGIN;
UPDATE public.cities SET status = 'active' WHERE id = '11111111-1111-4111-8111-111111111111';
SELECT public.publish_civic_story(current_setting('test.active_story')::uuid, 'standard');
DO $$
BEGIN
  IF (SELECT spent_amount_cents FROM public.city_budget WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') <> 5000
     OR (SELECT count(*) FROM public.payout_batch_items WHERE civic_story_id = current_setting('test.active_story')::uuid) <> 2 THEN
    RAISE EXCEPTION 'Legacy active city publication failed';
  END IF;
END;
$$;
ROLLBACK;

SELECT public.publish_civic_story(current_setting('test.eligible_story')::uuid, 'standard');

DO $$
BEGIN
  IF (SELECT spent_amount_cents FROM public.city_budget WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') <> 5000
     OR (SELECT count(*) FROM public.production_units WHERE story_id = current_setting('test.eligible_story')::uuid) <> 1
     OR (SELECT count(*) FROM public.payout_batch_items WHERE civic_story_id = current_setting('test.eligible_story')::uuid) <> 2
     OR (SELECT sum(amount_cents) FROM public.payout_batch_items WHERE civic_story_id = current_setting('test.eligible_story')::uuid) <> 5000
     OR (SELECT count(*) FROM public.admin_action_logs WHERE actor_admin_id = '66666666-6666-4666-8666-666666666666') <> 6 THEN
    RAISE EXCEPTION 'Publication financial or audit invariants changed';
  END IF;
END;
$$;

SELECT set_config('request.jwt.claim.role', 'service_role', false);
UPDATE public.civic_stories SET review_status = 'approved', is_published = false
WHERE id = current_setting('test.eligible_story')::uuid;
BEGIN;
INSERT INTO public.story_visibility_restore_tokens (transaction_id, story_id)
VALUES (pg_catalog.txid_current(), current_setting('test.eligible_story')::uuid);
UPDATE public.civic_stories SET review_status = 'published', is_published = true
WHERE id = current_setting('test.eligible_story')::uuid;
COMMIT;
DO $$
BEGIN
  IF (SELECT spent_amount_cents FROM public.city_budget WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') <> 5000
     OR (SELECT count(*) FROM public.production_units WHERE story_id = current_setting('test.eligible_story')::uuid) <> 1
     OR (SELECT count(*) FROM public.payout_batch_items WHERE civic_story_id = current_setting('test.eligible_story')::uuid) <> 2 THEN
    RAISE EXCEPTION 'Visibility restore changed publication financial state';
  END IF;
END;
$$;