BEGIN;

ALTER TABLE public.civic_stories
  ADD COLUMN IF NOT EXISTS submitted_at timestamptz;

CREATE TABLE public.story_reviews (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  event_sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  story_id uuid NOT NULL REFERENCES public.civic_stories(id) ON DELETE RESTRICT,
  submission_version integer NOT NULL CHECK (submission_version > 0),
  event_type text NOT NULL CHECK (event_type IN (
    'ai_review_queued',
    'ai_review_completed',
    'ai_review_failed',
    'review_started',
    'revision_requested',
    'approved',
    'rejected'
  )),
  recommendation text CHECK (
    recommendation IS NULL
    OR recommendation IN ('ready', 'needs_attention', 'inconclusive')
  ),
  findings jsonb,
  reviewer_admin_id uuid REFERENCES public.admin_users(id) ON DELETE RESTRICT,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT story_reviews_event_shape_check CHECK (
    (
      event_type = 'ai_review_queued'
      AND recommendation IS NULL
      AND findings IS NULL
      AND reviewer_admin_id IS NULL
      AND notes IS NULL
    )
    OR (
      event_type = 'ai_review_completed'
      AND recommendation IS NOT NULL
      AND findings IS NOT NULL
      AND pg_catalog.jsonb_typeof(findings) = 'object'
      AND reviewer_admin_id IS NULL
      AND notes IS NULL
    )
    OR (
      event_type = 'ai_review_failed'
      AND recommendation IS NULL
      AND findings IS NULL
      AND reviewer_admin_id IS NULL
      AND notes IS NOT NULL
      AND pg_catalog.length(pg_catalog.btrim(notes)) > 0
    )
    OR (
      event_type IN ('review_started', 'revision_requested', 'approved', 'rejected')
      AND recommendation IS NULL
      AND findings IS NULL
      AND reviewer_admin_id IS NOT NULL
      AND (
        (event_type = 'review_started' AND notes IS NULL)
        OR (
          event_type IN ('revision_requested', 'approved', 'rejected')
          AND notes IS NOT NULL
          AND pg_catalog.length(pg_catalog.btrim(notes)) > 0
        )
      )
    )
  )
);

CREATE UNIQUE INDEX story_reviews_one_ai_queue_per_submission
  ON public.story_reviews (story_id, submission_version)
  WHERE event_type = 'ai_review_queued';

CREATE INDEX story_reviews_latest_story_event
  ON public.story_reviews (story_id, submission_version DESC, event_sequence DESC);

ALTER TABLE public.story_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.story_reviews FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public.story_editorial_write_tokens (
  transaction_id bigint NOT NULL,
  story_id uuid NOT NULL REFERENCES public.civic_stories(id) ON DELETE CASCADE,
  next_review_status text NOT NULL,
  actor_user_id uuid NOT NULL,
  PRIMARY KEY (transaction_id, story_id)
);

ALTER TABLE public.story_editorial_write_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.story_editorial_write_tokens FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.guard_civic_story_editorial_workflow()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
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

CREATE TRIGGER civic_stories_guard_editorial_workflow_insert
  BEFORE INSERT ON public.civic_stories
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_civic_story_editorial_workflow();

CREATE TRIGGER civic_stories_guard_editorial_workflow_update
  BEFORE UPDATE OF review_status, submitted_at, revision_requested,
    revision_notes, revision_submitted_at, editor_id, reviewed_at, review_notes
  ON public.civic_stories
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_civic_story_editorial_workflow();

CREATE FUNCTION public.guard_story_review_history()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  RAISE EXCEPTION 'Story review history is append-only';
END;
$function$;

CREATE TRIGGER story_reviews_append_only
  BEFORE UPDATE OR DELETE ON public.story_reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_story_review_history();

CREATE FUNCTION public.require_ai_review_before_publication()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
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

CREATE TRIGGER civic_stories_require_ai_review_before_publication
  BEFORE INSERT OR UPDATE OF review_status, is_published
  ON public.civic_stories
  FOR EACH ROW
  EXECUTE FUNCTION public.require_ai_review_before_publication();

CREATE FUNCTION public.create_contributor_story_draft(
  p_title text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_contributor_id uuid;
  v_city_id uuid;
  v_story_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication is required';
  END IF;

  SELECT contributor.id, contributor.city_id
  INTO v_contributor_id, v_city_id
  FROM public.contributors AS contributor
  WHERE contributor.auth_user_id = auth.uid()
    AND contributor.is_active IS TRUE
    AND contributor.deleted_at IS NULL;

  IF v_contributor_id IS NULL THEN
    RAISE EXCEPTION 'An active, verified Contributor assigned to this city is required';
  END IF;

  IF p_title IS NULL OR pg_catalog.length(pg_catalog.btrim(p_title)) = 0 THEN
    RAISE EXCEPTION 'Story title is required';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.cities AS city
    WHERE city.id = v_city_id AND city.status = 'active'
  ) THEN
    RAISE EXCEPTION 'Story city is not active';
  END IF;

  INSERT INTO public.civic_stories (
    title, city_id, contributor_id, is_published,
    review_status, submitted_at, revision_requested, revision_notes,
    revision_submitted_at, editor_id, reviewed_at, review_notes
  )
  VALUES (
    pg_catalog.btrim(p_title), v_city_id, v_contributor_id, false,
    NULL, NULL, false, NULL, NULL, NULL, NULL, NULL
  )
  RETURNING id INTO v_story_id;

  RETURN v_story_id;
END;
$function$;

CREATE FUNCTION public.save_contributor_story_draft(
  p_story_id uuid,
  p_title text,
  p_body text,
  p_summary text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_contributor_id uuid;
  v_story public.civic_stories%ROWTYPE;
BEGIN
  SELECT contributor.id
  INTO v_contributor_id
  FROM public.contributors AS contributor
  WHERE contributor.auth_user_id = auth.uid()
    AND contributor.is_active IS TRUE
    AND contributor.deleted_at IS NULL;

  IF v_contributor_id IS NULL THEN
    RAISE EXCEPTION 'An active, verified Contributor account is required';
  END IF;

  SELECT story.*
  INTO v_story
  FROM public.civic_stories AS story
  WHERE story.id = p_story_id
    AND story.contributor_id = v_contributor_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Story not found';
  END IF;

  IF v_story.is_published IS TRUE
     OR COALESCE(v_story.is_frozen, false)
     OR COALESCE(v_story.safety_hold, false)
     OR v_story.review_status NOT IN ('revision_requested')
        AND v_story.review_status IS NOT NULL THEN
    RAISE EXCEPTION 'This story is not available for Contributor editing';
  END IF;

  IF p_title IS NULL OR pg_catalog.length(pg_catalog.btrim(p_title)) = 0 THEN
    RAISE EXCEPTION 'Story title is required';
  END IF;

  UPDATE public.civic_stories
  SET title = pg_catalog.btrim(p_title),
      body = p_body,
      summary = p_summary,
      updated_at = pg_catalog.now(),
      updated_by = auth.uid()
  WHERE id = p_story_id;
END;
$function$;

CREATE FUNCTION public.get_contributor_stories()
RETURNS TABLE (
  story_id uuid,
  title text,
  review_status text,
  is_published boolean,
  submitted_at timestamptz,
  updated_at timestamptz,
  city_name text,
  revision_requested boolean,
  revision_notes text,
  reviewed_at timestamptz,
  review_notes text,
  ai_review_status text,
  ai_recommendation text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_contributor_id uuid;
BEGIN
  SELECT contributor.id
  INTO v_contributor_id
  FROM public.contributors AS contributor
  WHERE contributor.auth_user_id = auth.uid()
    AND contributor.is_active IS TRUE
    AND contributor.deleted_at IS NULL;

  IF v_contributor_id IS NULL THEN
    RAISE EXCEPTION 'An active, verified Contributor account is required';
  END IF;

  RETURN QUERY
  SELECT story.id,
         story.title,
         story.review_status,
         story.is_published,
         story.submitted_at,
         story.updated_at,
         city.name,
         story.revision_requested,
         story.revision_notes,
         story.reviewed_at,
         story.review_notes,
         CASE latest_ai.event_type
           WHEN 'ai_review_queued' THEN 'awaiting_ai'
           WHEN 'ai_review_completed' THEN 'completed'
           WHEN 'ai_review_failed' THEN 'failed'
           ELSE 'not_requested'
         END,
         latest_ai.recommendation
  FROM public.civic_stories AS story
  LEFT JOIN LATERAL (
    SELECT review.event_type, review.recommendation
    FROM public.story_reviews AS review
    WHERE review.story_id = story.id
      AND review.event_type IN (
        'ai_review_queued', 'ai_review_completed', 'ai_review_failed'
      )
    ORDER BY review.submission_version DESC, review.event_sequence DESC
    LIMIT 1
  ) AS latest_ai ON true
  LEFT JOIN public.cities AS city ON city.id = story.city_id
  WHERE story.contributor_id = v_contributor_id
  ORDER BY story.updated_at DESC NULLS LAST, story.id;
END;
$function$;

CREATE FUNCTION public.get_contributor_story(p_story_id uuid)
RETURNS TABLE (
  story_id uuid,
  title text,
  body text,
  summary text,
  city_id uuid,
  city_name text,
  review_status text,
  is_published boolean,
  submitted_at timestamptz,
  updated_at timestamptz,
  revision_requested boolean,
  revision_notes text,
  reviewed_at timestamptz,
  review_notes text,
  ai_review_status text,
  ai_recommendation text,
  ai_findings jsonb
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_contributor_id uuid;
BEGIN
  SELECT contributor.id
  INTO v_contributor_id
  FROM public.contributors AS contributor
  WHERE contributor.auth_user_id = auth.uid()
    AND contributor.is_active IS TRUE
    AND contributor.deleted_at IS NULL;

  IF v_contributor_id IS NULL THEN
    RAISE EXCEPTION 'An active, verified Contributor account is required';
  END IF;

  RETURN QUERY
  SELECT story.id,
         story.title,
         story.body,
         story.summary,
         story.city_id,
         city.name,
         story.review_status,
         story.is_published,
         story.submitted_at,
         story.updated_at,
         story.revision_requested,
         story.revision_notes,
         story.reviewed_at,
         story.review_notes,
         CASE latest_ai.event_type
           WHEN 'ai_review_queued' THEN 'awaiting_ai'
           WHEN 'ai_review_completed' THEN 'completed'
           WHEN 'ai_review_failed' THEN 'failed'
           ELSE 'not_requested'
         END,
         latest_ai.recommendation,
         latest_ai.findings
  FROM public.civic_stories AS story
  LEFT JOIN LATERAL (
    SELECT review.event_type, review.recommendation, review.findings
    FROM public.story_reviews AS review
    WHERE review.story_id = story.id
      AND review.event_type IN (
        'ai_review_queued', 'ai_review_completed', 'ai_review_failed'
      )
    ORDER BY review.submission_version DESC, review.event_sequence DESC
    LIMIT 1
  ) AS latest_ai ON true
  LEFT JOIN public.cities AS city ON city.id = story.city_id
  WHERE story.id = p_story_id
    AND story.contributor_id = v_contributor_id;
END;
$function$;

CREATE FUNCTION public.submit_civic_story(p_story_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_contributor_id uuid;
  v_story public.civic_stories%ROWTYPE;
  v_submission_version integer;
  v_word_count integer;
  v_is_resubmission boolean;
BEGIN
  SELECT contributor.id
  INTO v_contributor_id
  FROM public.contributors AS contributor
  WHERE contributor.auth_user_id = auth.uid()
    AND contributor.is_active IS TRUE
    AND contributor.deleted_at IS NULL;

  IF v_contributor_id IS NULL THEN
    RAISE EXCEPTION 'An active, verified Contributor account is required';
  END IF;

  SELECT story.*
  INTO v_story
  FROM public.civic_stories AS story
  WHERE story.id = p_story_id
    AND story.contributor_id = v_contributor_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Story not found';
  END IF;

  IF v_story.is_published IS TRUE
     OR COALESCE(v_story.is_frozen, false)
     OR COALESCE(v_story.safety_hold, false) THEN
    RAISE EXCEPTION 'This story cannot be submitted while published or on hold';
  END IF;

  v_is_resubmission := v_story.review_status = 'revision_requested';
  IF NOT v_is_resubmission AND v_story.review_status IS NOT NULL THEN
    RAISE EXCEPTION 'Story is not a draft available for submission';
  END IF;

  IF v_story.city_id IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM public.cities AS city
       WHERE city.id = v_story.city_id AND city.status = 'active'
     )
     OR v_story.title IS NULL
     OR pg_catalog.length(pg_catalog.btrim(v_story.title)) = 0
     OR v_story.body IS NULL
     OR pg_catalog.length(pg_catalog.btrim(v_story.body)) = 0 THEN
    RAISE EXCEPTION 'Story title, body, and active city are required';
  END IF;

  SELECT pg_catalog.count(*)::integer
  INTO v_word_count
  FROM pg_catalog.regexp_split_to_table(
    pg_catalog.btrim(v_story.body), E'\\s+'
  ) AS words(word)
  WHERE words.word <> '';

  IF v_word_count < 500 THEN
    RAISE EXCEPTION 'Story must contain at least 500 words';
  END IF;

  SELECT COALESCE(pg_catalog.max(review.submission_version), 0) + 1
  INTO v_submission_version
  FROM public.story_reviews AS review
  WHERE review.story_id = v_story.id
    AND review.event_type IN (
      'ai_review_queued', 'ai_review_completed', 'ai_review_failed'
    );

  INSERT INTO public.story_editorial_write_tokens (
    transaction_id, story_id, next_review_status, actor_user_id
  )
  VALUES (
    pg_catalog.txid_current(), v_story.id,
    CASE WHEN v_is_resubmission THEN 'in_review' ELSE 'submitted' END,
    auth.uid()
  );

  UPDATE public.civic_stories
  SET review_status = CASE
        WHEN v_is_resubmission THEN 'in_review'
        ELSE 'submitted'
      END,
      submitted_at = COALESCE(submitted_at, pg_catalog.now()),
      revision_requested = false,
      revision_notes = NULL,
      revision_submitted_at = CASE
        WHEN v_is_resubmission THEN pg_catalog.now()
        ELSE revision_submitted_at
      END,
      reviewed_at = NULL,
      review_notes = NULL,
      updated_at = pg_catalog.now(),
      updated_by = auth.uid()
  WHERE id = v_story.id;

  INSERT INTO public.story_reviews (
    story_id, submission_version, event_type
  )
  VALUES (v_story.id, v_submission_version, 'ai_review_queued');

  INSERT INTO public.admin_action_logs (
    actor_user_id, actor_role, action, domain, entity_type, entity_id, metadata
  )
  VALUES (
    auth.uid(), 'CONTRIBUTOR',
    CASE WHEN v_is_resubmission
      THEN 'story_revision_resubmitted'
      ELSE 'story_submitted'
    END,
    'editorial', 'civic_stories', v_story.id,
    pg_catalog.jsonb_build_object(
      'submission_version', v_submission_version,
      'word_count', v_word_count,
      'ai_review_status', 'awaiting_ai'
    )
  );

  RETURN pg_catalog.jsonb_build_object(
    'story_id', v_story.id,
    'review_status', CASE
      WHEN v_is_resubmission THEN 'in_review'
      ELSE 'submitted'
    END,
    'ai_review_status', 'awaiting_ai',
    'submission_version', v_submission_version
  );
END;
$function$;

CREATE FUNCTION public.get_editorial_review_queue()
RETURNS TABLE (
  story_id uuid,
  title text,
  body text,
  summary text,
  contributor_name text,
  city_id uuid,
  submitted_at timestamptz,
  review_status text,
  editor_id uuid,
  revision_notes text,
  ai_review_status text,
  ai_recommendation text,
  ai_findings jsonb
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_admin_id uuid;
  v_city_ids uuid[];
  v_admin_count integer;
BEGIN
  SELECT pg_catalog.count(*)::integer
  INTO v_admin_count
  FROM public.admin_users AS admin
  WHERE admin.user_id = auth.uid()
    AND admin.status = 'active'
    AND admin.role = 'EDITOR';

  IF v_admin_count <> 1 THEN
    RAISE EXCEPTION 'An active Editor account is required';
  END IF;

  SELECT admin.id, COALESCE(admin.city_ids, ARRAY[]::uuid[])
  INTO v_admin_id, v_city_ids
  FROM public.admin_users AS admin
  WHERE admin.user_id = auth.uid()
    AND admin.status = 'active'
    AND admin.role = 'EDITOR';

  RETURN QUERY
  SELECT story.id,
         story.title,
         story.body,
         story.summary,
         contributor.display_name,
         story.city_id,
         story.submitted_at,
         story.review_status,
         story.editor_id,
         story.revision_notes,
         CASE latest_ai.event_type
           WHEN 'ai_review_queued' THEN 'awaiting_ai'
           WHEN 'ai_review_completed' THEN 'completed'
           WHEN 'ai_review_failed' THEN 'failed'
           ELSE 'not_requested'
         END,
         latest_ai.recommendation,
         latest_ai.findings
  FROM public.civic_stories AS story
  LEFT JOIN public.contributors AS contributor
    ON contributor.id = story.contributor_id
  LEFT JOIN LATERAL (
    SELECT review.event_type, review.recommendation, review.findings
    FROM public.story_reviews AS review
    WHERE review.story_id = story.id
      AND review.event_type IN (
        'ai_review_queued', 'ai_review_completed', 'ai_review_failed'
      )
    ORDER BY review.submission_version DESC, review.event_sequence DESC
    LIMIT 1
  ) AS latest_ai ON true
  WHERE story.review_status IN ('submitted', 'in_review')
    AND story.city_id = ANY(v_city_ids)
    AND (story.review_status = 'submitted' OR story.editor_id = v_admin_id)
  ORDER BY story.submitted_at ASC NULLS LAST, story.id;
END;
$function$;

CREATE FUNCTION public.claim_civic_story_for_review(p_story_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_admin public.admin_users%ROWTYPE;
  v_story public.civic_stories%ROWTYPE;
  v_latest_ai_event text;
  v_submission_version integer;
  v_admin_count integer;
BEGIN
  SELECT pg_catalog.count(*)::integer
  INTO v_admin_count
  FROM public.admin_users AS admin
  WHERE admin.user_id = auth.uid()
    AND admin.status = 'active'
    AND admin.role = 'EDITOR';

  IF v_admin_count <> 1 THEN
    RAISE EXCEPTION 'An active Editor account is required';
  END IF;

  SELECT admin.*
  INTO STRICT v_admin
  FROM public.admin_users AS admin
  WHERE admin.user_id = auth.uid()
    AND admin.status = 'active'
    AND admin.role = 'EDITOR';

  SELECT story.*
  INTO v_story
  FROM public.civic_stories AS story
  WHERE story.id = p_story_id
  FOR UPDATE;

  IF NOT FOUND OR v_story.city_id IS NULL
     OR NOT (v_story.city_id = ANY(COALESCE(v_admin.city_ids, ARRAY[]::uuid[]))) THEN
    RAISE EXCEPTION 'Story not found in an assigned city';
  END IF;
  IF v_story.review_status IS DISTINCT FROM 'submitted' THEN
    RAISE EXCEPTION 'Only an unclaimed submitted story may be claimed';
  END IF;
  IF COALESCE(v_story.safety_hold, false) OR COALESCE(v_story.is_frozen, false) THEN
    RAISE EXCEPTION 'A story on hold or frozen cannot be claimed';
  END IF;

  SELECT review.event_type, review.submission_version
  INTO v_latest_ai_event, v_submission_version
  FROM public.story_reviews AS review
  WHERE review.story_id = v_story.id
    AND review.event_type IN (
      'ai_review_queued', 'ai_review_completed', 'ai_review_failed'
    )
  ORDER BY review.submission_version DESC, review.event_sequence DESC
  LIMIT 1;

  IF v_latest_ai_event IS DISTINCT FROM 'ai_review_completed' THEN
    RAISE EXCEPTION 'Story is awaiting AI review';
  END IF;

  INSERT INTO public.story_editorial_write_tokens (
    transaction_id, story_id, next_review_status, actor_user_id
  )
  VALUES (pg_catalog.txid_current(), v_story.id, 'in_review', auth.uid());

  UPDATE public.civic_stories
  SET review_status = 'in_review',
      editor_id = v_admin.id,
      updated_at = pg_catalog.now(),
      updated_by = auth.uid()
  WHERE id = v_story.id;

  INSERT INTO public.story_reviews (
    story_id, submission_version, event_type, reviewer_admin_id
  )
  VALUES (
    v_story.id, v_submission_version, 'review_started', v_admin.id
  );

  INSERT INTO public.admin_action_logs (
    actor_user_id, actor_admin_id, actor_role, action,
    domain, entity_type, entity_id, metadata
  )
  VALUES (
    auth.uid(), v_admin.id, v_admin.role, 'story_review_started',
    'editorial', 'civic_stories', v_story.id,
    pg_catalog.jsonb_build_object('submission_version', v_submission_version)
  );
END;
$function$;

CREATE FUNCTION public.decide_civic_story_review(
  p_story_id uuid,
  p_decision text,
  p_notes text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_admin public.admin_users%ROWTYPE;
  v_story public.civic_stories%ROWTYPE;
  v_latest_ai_event text;
  v_submission_version integer;
  v_next_status text;
  v_action text;
  v_admin_count integer;
BEGIN
  SELECT pg_catalog.count(*)::integer
  INTO v_admin_count
  FROM public.admin_users AS admin
  WHERE admin.user_id = auth.uid()
    AND admin.status = 'active'
    AND admin.role = 'EDITOR';

  IF v_admin_count <> 1 THEN
    RAISE EXCEPTION 'An active Editor account is required';
  END IF;

  SELECT admin.*
  INTO STRICT v_admin
  FROM public.admin_users AS admin
  WHERE admin.user_id = auth.uid()
    AND admin.status = 'active'
    AND admin.role = 'EDITOR';

  SELECT story.*
  INTO v_story
  FROM public.civic_stories AS story
  WHERE story.id = p_story_id
  FOR UPDATE;

  IF NOT FOUND OR v_story.editor_id IS DISTINCT FROM v_admin.id
     OR v_story.review_status IS DISTINCT FROM 'in_review' THEN
    RAISE EXCEPTION 'Story is not assigned to this Editor for review';
  END IF;
  IF v_story.city_id IS NULL
     OR NOT (v_story.city_id = ANY(COALESCE(v_admin.city_ids, ARRAY[]::uuid[]))) THEN
    RAISE EXCEPTION 'Story is outside the Editor city assignment';
  END IF;
  IF COALESCE(v_story.safety_hold, false) OR COALESCE(v_story.is_frozen, false) THEN
    RAISE EXCEPTION 'A story on hold or frozen cannot receive an editorial decision';
  END IF;
  IF p_decision IS NULL
     OR p_decision NOT IN ('approve', 'request_revision', 'reject')
     OR p_notes IS NULL
     OR pg_catalog.length(pg_catalog.btrim(p_notes)) = 0 THEN
    RAISE EXCEPTION 'A valid editorial decision and non-empty notes are required';
  END IF;

  SELECT review.event_type, review.submission_version
  INTO v_latest_ai_event, v_submission_version
  FROM public.story_reviews AS review
  WHERE review.story_id = v_story.id
    AND review.event_type IN (
      'ai_review_queued', 'ai_review_completed', 'ai_review_failed'
    )
  ORDER BY review.submission_version DESC, review.event_sequence DESC
  LIMIT 1;

  IF v_latest_ai_event IS DISTINCT FROM 'ai_review_completed' THEN
    RAISE EXCEPTION 'Editorial decisions require a completed AI review';
  END IF;

  v_next_status := CASE p_decision
    WHEN 'approve' THEN 'approved'
    WHEN 'request_revision' THEN 'revision_requested'
    WHEN 'reject' THEN 'rejected'
  END;
  v_action := CASE p_decision
    WHEN 'approve' THEN 'story_editorially_approved'
    WHEN 'request_revision' THEN 'story_revision_requested'
    WHEN 'reject' THEN 'story_rejected'
  END;

  INSERT INTO public.story_editorial_write_tokens (
    transaction_id, story_id, next_review_status, actor_user_id
  )
  VALUES (pg_catalog.txid_current(), v_story.id, v_next_status, auth.uid());

  UPDATE public.civic_stories
  SET review_status = v_next_status,
      revision_requested = (p_decision = 'request_revision'),
      revision_notes = CASE
        WHEN p_decision = 'request_revision' THEN pg_catalog.btrim(p_notes)
        ELSE NULL
      END,
      review_notes = CASE
        WHEN p_decision IN ('approve', 'reject') THEN pg_catalog.btrim(p_notes)
        ELSE review_notes
      END,
      reviewed_at = CASE
        WHEN p_decision IN ('approve', 'reject') THEN pg_catalog.now()
        ELSE reviewed_at
      END,
      updated_at = pg_catalog.now(),
      updated_by = auth.uid()
  WHERE id = v_story.id;

  INSERT INTO public.story_reviews (
    story_id, submission_version, event_type, reviewer_admin_id, notes
  )
  VALUES (
    v_story.id,
    v_submission_version,
    CASE p_decision
      WHEN 'approve' THEN 'approved'
      WHEN 'request_revision' THEN 'revision_requested'
      WHEN 'reject' THEN 'rejected'
    END,
    v_admin.id,
    pg_catalog.btrim(p_notes)
  );

  INSERT INTO public.admin_action_logs (
    actor_user_id, actor_admin_id, actor_role, action,
    domain, entity_type, entity_id, metadata
  )
  VALUES (
    auth.uid(), v_admin.id, v_admin.role, v_action,
    'editorial', 'civic_stories', v_story.id,
    pg_catalog.jsonb_build_object(
      'submission_version', v_submission_version,
      'notes', pg_catalog.btrim(p_notes)
    )
  );
END;
$function$;

CREATE FUNCTION public.complete_story_ai_review(
  p_story_id uuid,
  p_submission_version integer,
  p_recommendation text,
  p_findings jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_story public.civic_stories%ROWTYPE;
  v_latest_ai_event text;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Only the trusted AI review service may complete an AI review';
  END IF;
  IF p_recommendation IS NULL
     OR p_recommendation NOT IN ('ready', 'needs_attention', 'inconclusive')
     OR p_findings IS NULL
     OR pg_catalog.jsonb_typeof(p_findings) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'A valid AI recommendation and structured findings are required';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.jsonb_each(p_findings) AS finding(key, value)
    WHERE finding.key NOT IN (
      'citations_submitted',
      'sources_verified',
      'assertions_identified',
      'supported',
      'disputed',
      'interpretive',
      'competing_interpretations',
      'plagiarism_status'
    )
    OR (
      finding.key = 'plagiarism_status'
      AND (
        pg_catalog.jsonb_typeof(finding.value) IS DISTINCT FROM 'string'
        OR finding.value #>> '{}' NOT IN ('pass', 'warning', 'fail')
      )
    )
    OR (
      finding.key <> 'plagiarism_status'
      AND (
        pg_catalog.jsonb_typeof(finding.value) IS DISTINCT FROM 'number'
        OR finding.value #>> '{}' !~ '^(0|[1-9][0-9]*)$'
      )
    )
  ) THEN
    RAISE EXCEPTION 'AI findings must use the approved structured fields';
  END IF;

  SELECT story.*
  INTO v_story
  FROM public.civic_stories AS story
  WHERE story.id = p_story_id
  FOR UPDATE;

  IF NOT FOUND OR v_story.is_published IS TRUE
     OR v_story.review_status NOT IN ('submitted', 'in_review') THEN
    RAISE EXCEPTION 'Story is not awaiting AI review';
  END IF;

  SELECT review.event_type
  INTO v_latest_ai_event
  FROM public.story_reviews AS review
  WHERE review.story_id = p_story_id
    AND review.event_type IN (
      'ai_review_queued', 'ai_review_completed', 'ai_review_failed'
    )
  ORDER BY review.submission_version DESC, review.event_sequence DESC
  LIMIT 1;

  IF v_latest_ai_event IS DISTINCT FROM 'ai_review_queued'
     OR p_submission_version IS DISTINCT FROM (
       SELECT pg_catalog.max(review.submission_version)
       FROM public.story_reviews AS review
       WHERE review.story_id = p_story_id
         AND review.event_type IN (
           'ai_review_queued', 'ai_review_completed', 'ai_review_failed'
         )
     ) THEN
    RAISE EXCEPTION 'AI review is not pending for the current submission';
  END IF;

  INSERT INTO public.story_reviews (
    story_id, submission_version, event_type, recommendation, findings
  )
  VALUES (
    p_story_id, p_submission_version, 'ai_review_completed',
    p_recommendation, p_findings
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.guard_civic_story_editorial_workflow() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.guard_story_review_history() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.require_ai_review_before_publication() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.create_contributor_story_draft(text) FROM PUBLIC, anon, service_role;
REVOKE ALL ON FUNCTION public.save_contributor_story_draft(uuid, text, text, text) FROM PUBLIC, anon, service_role;
REVOKE ALL ON FUNCTION public.get_contributor_stories() FROM PUBLIC, anon, service_role;
REVOKE ALL ON FUNCTION public.get_contributor_story(uuid) FROM PUBLIC, anon, service_role;
REVOKE ALL ON FUNCTION public.submit_civic_story(uuid) FROM PUBLIC, anon, service_role;
REVOKE ALL ON FUNCTION public.get_editorial_review_queue() FROM PUBLIC, anon, service_role;
REVOKE ALL ON FUNCTION public.claim_civic_story_for_review(uuid) FROM PUBLIC, anon, service_role;
REVOKE ALL ON FUNCTION public.decide_civic_story_review(uuid, text, text) FROM PUBLIC, anon, service_role;
REVOKE ALL ON FUNCTION public.complete_story_ai_review(uuid, integer, text, jsonb) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_contributor_story_draft(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_contributor_story_draft(uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_contributor_stories() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_contributor_story(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_civic_story(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_editorial_review_queue() TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_civic_story_for_review(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decide_civic_story_review(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_story_ai_review(uuid, integer, text, jsonb) TO service_role;

COMMIT;
