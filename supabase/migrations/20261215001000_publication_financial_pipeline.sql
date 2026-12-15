BEGIN;

CREATE TABLE IF NOT EXISTS public.publication_rate_cards (
  content_tier text PRIMARY KEY,
  gross_cost bigint NOT NULL CHECK (gross_cost > 0),
  contributor_payout bigint NOT NULL CHECK (contributor_payout > 0),
  editor_payout bigint NOT NULL CHECK (editor_payout > 0),
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.admin_users(id) ON DELETE RESTRICT,
  CONSTRAINT publication_rate_cards_tier_check
    CHECK (content_tier IN ('standard', 'feature', 'investigation')),
  CONSTRAINT publication_rate_cards_amounts_check
    CHECK (gross_cost = contributor_payout + editor_payout)
);

INSERT INTO public.publication_rate_cards (
  content_tier, gross_cost, contributor_payout, editor_payout
)
VALUES
  ('standard', 5000, 3000, 2000),
  ('feature', 12000, 7200, 4800),
  ('investigation', 25000, 16250, 8750)
ON CONFLICT (content_tier) DO NOTHING;

CREATE OR REPLACE FUNCTION public.publication_current_admin_role()
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_count bigint;
  v_roles text[];
BEGIN
  SELECT count(*), array_agg(a.role)
  INTO v_count, v_roles
  FROM public.admin_users AS a
  WHERE a.user_id = auth.uid()
    AND a.status = 'active';

  IF v_count <> 1 OR v_roles[1] NOT IN ('CEO', 'PLATFORM_ADMIN', 'CITY_ADMIN', 'EDITOR') THEN
    RETURN NULL;
  END IF;

  RETURN v_roles[1];
END;
$function$;

CREATE OR REPLACE FUNCTION public.publication_current_admin_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_count bigint;
  v_ids uuid[];
  v_roles text[];
BEGIN
  SELECT count(*), array_agg(a.id), array_agg(a.role)
  INTO v_count, v_ids, v_roles
  FROM public.admin_users AS a
  WHERE a.user_id = auth.uid()
    AND a.status = 'active';

  IF v_count <> 1 OR v_roles[1] NOT IN ('CEO', 'PLATFORM_ADMIN', 'CITY_ADMIN', 'EDITOR') THEN
    RETURN NULL;
  END IF;

  RETURN v_ids[1];
END;
$function$;

CREATE OR REPLACE FUNCTION public.publication_admin_can_access_city(p_city_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_admin public.admin_users%ROWTYPE;
  v_count bigint;
BEGIN
  IF p_city_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT count(*)
  INTO v_count
  FROM public.admin_users AS a
  WHERE a.user_id = auth.uid()
    AND a.status = 'active';

  IF v_count <> 1 THEN
    RETURN false;
  END IF;

  SELECT *
  INTO v_admin
  FROM public.admin_users AS a
  WHERE a.user_id = auth.uid()
    AND a.status = 'active';

  IF v_admin.role IN ('CEO', 'PLATFORM_ADMIN') THEN
    RETURN true;
  END IF;

  RETURN v_admin.role = 'CITY_ADMIN'
    AND EXISTS (
      SELECT 1
      FROM unnest(COALESCE(v_admin.city_ids, ARRAY[]::uuid[]))
        AS city_scope(city_id)
      WHERE city_scope.city_id = p_city_id
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.publication_current_admin_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.publication_current_admin_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.publication_admin_can_access_city(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publication_current_admin_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.publication_current_admin_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.publication_admin_can_access_city(uuid) TO authenticated;

ALTER TABLE public.publication_rate_cards ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS publication_rate_cards_admin_read ON public.publication_rate_cards;
DROP POLICY IF EXISTS publication_rate_cards_governance_update ON public.publication_rate_cards;
CREATE POLICY publication_rate_cards_admin_read
  ON public.publication_rate_cards
  FOR SELECT
  TO authenticated
  USING (
    public.publication_current_admin_role()
      IN ('CEO', 'PLATFORM_ADMIN', 'CITY_ADMIN')
  );
CREATE POLICY publication_rate_cards_governance_update
  ON public.publication_rate_cards
  FOR UPDATE
  TO authenticated
  USING (public.publication_current_admin_role() IN ('CEO', 'PLATFORM_ADMIN'))
  WITH CHECK (public.publication_current_admin_role() IN ('CEO', 'PLATFORM_ADMIN'));

REVOKE ALL ON public.publication_rate_cards FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.publication_rate_cards TO authenticated;

CREATE OR REPLACE FUNCTION public.update_publication_rate(
  p_content_tier text,
  p_gross_cost bigint,
  p_contributor_payout bigint,
  p_editor_payout bigint
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_admin_id uuid;
BEGIN
  IF public.publication_current_admin_role() NOT IN ('CEO', 'PLATFORM_ADMIN') THEN
    RAISE EXCEPTION 'Only CEO or PLATFORM_ADMIN may update publication rates';
  END IF;
  IF p_gross_cost <= 0
     OR p_contributor_payout <= 0
     OR p_editor_payout <= 0
     OR p_gross_cost <> p_contributor_payout + p_editor_payout THEN
    RAISE EXCEPTION 'Publication rate amounts are invalid';
  END IF;

  v_admin_id := public.publication_current_admin_id();
  IF v_admin_id IS NULL THEN
    RAISE EXCEPTION 'An active administrator identity is required';
  END IF;

  UPDATE public.publication_rate_cards
  SET gross_cost = p_gross_cost,
      contributor_payout = p_contributor_payout,
      editor_payout = p_editor_payout,
      updated_at = now(),
      updated_by = v_admin_id
  WHERE content_tier = p_content_tier
    AND is_active;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active publication tier not found';
  END IF;

  INSERT INTO public.admin_action_logs (
    actor_user_id, actor_admin_id, actor_role, action,
    domain, entity_type, metadata
  )
  VALUES (
    auth.uid(), v_admin_id, public.publication_current_admin_role(),
    'publication_rate_updated', 'finance', 'publication_rate',
    jsonb_build_object(
      'content_tier', p_content_tier,
      'gross_cost', p_gross_cost,
      'contributor_payout', p_contributor_payout,
      'editor_payout', p_editor_payout
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.update_publication_rate(text, bigint, bigint, bigint)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_publication_rate(text, bigint, bigint, bigint)
  TO authenticated;

ALTER TABLE public.production_units
  ADD COLUMN IF NOT EXISTS story_id uuid;

DO $production_unit_preconditions$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.production_units
    WHERE story_id IS NULL
       OR gross_cost IS NULL
       OR contributor_payout IS NULL
       OR editor_payout IS NULL
       OR gross_cost <> contributor_payout + editor_payout
       OR status NOT IN ('Created', 'Batched', 'Settled')
  ) THEN
    RAISE EXCEPTION
      'Existing production units need reviewed story, financial, or lifecycle data before this migration';
  END IF;
END;
$production_unit_preconditions$;

ALTER TABLE public.production_units
  ALTER COLUMN story_id SET NOT NULL,
  ALTER COLUMN gross_cost SET NOT NULL,
  ALTER COLUMN contributor_payout SET NOT NULL,
  ALTER COLUMN editor_payout SET NOT NULL,
  ALTER COLUMN status SET DEFAULT 'Created';

DO $production_unit_constraints$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.production_units'::regclass
      AND conname = 'production_units_story_id_fkey'
  ) THEN
    ALTER TABLE public.production_units
      ADD CONSTRAINT production_units_story_id_fkey
      FOREIGN KEY (story_id) REFERENCES public.civic_stories(id) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.production_units'::regclass
      AND conname = 'production_units_publication_cost_check'
  ) THEN
    ALTER TABLE public.production_units
      ADD CONSTRAINT production_units_publication_cost_check
      CHECK (
        gross_cost > 0
        AND contributor_payout > 0
        AND editor_payout > 0
        AND gross_cost = contributor_payout + editor_payout
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.production_units'::regclass
      AND conname = 'production_units_status_check'
  ) THEN
    ALTER TABLE public.production_units
      ADD CONSTRAINT production_units_status_check
      CHECK (status IN ('Created', 'Batched', 'Settled'));
  END IF;
END;
$production_unit_constraints$;

CREATE UNIQUE INDEX IF NOT EXISTS production_units_one_per_story
  ON public.production_units (story_id);

ALTER TABLE public.payout_batch_items
  ADD COLUMN IF NOT EXISTS payout_role text,
  ADD COLUMN IF NOT EXISTS contributor_id uuid,
  ADD COLUMN IF NOT EXISTS editor_admin_id uuid,
  ADD COLUMN IF NOT EXISTS payee_user_id uuid;

DO $payout_item_preconditions$
BEGIN
  IF EXISTS (SELECT 1 FROM public.payout_batch_items) THEN
    RAISE EXCEPTION
      'Existing payout items require explicit role/payee classification before this migration';
  END IF;
END;
$payout_item_preconditions$;

ALTER TABLE public.payout_batch_items
  ALTER COLUMN payout_batch_id DROP NOT NULL,
  ALTER COLUMN payee_id DROP NOT NULL,
  ALTER COLUMN production_unit_id SET NOT NULL,
  ALTER COLUMN payout_role SET NOT NULL,
  ALTER COLUMN payee_user_id SET NOT NULL,
  ALTER COLUMN status SET DEFAULT 'Pending';

DO $payout_item_constraints$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.payout_batch_items'::regclass
      AND conname = 'payout_batch_items_contributor_id_fkey'
  ) THEN
    ALTER TABLE public.payout_batch_items
      ADD CONSTRAINT payout_batch_items_contributor_id_fkey
      FOREIGN KEY (contributor_id) REFERENCES public.contributors(id) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.payout_batch_items'::regclass
      AND conname = 'payout_batch_items_editor_admin_id_fkey'
  ) THEN
    ALTER TABLE public.payout_batch_items
      ADD CONSTRAINT payout_batch_items_editor_admin_id_fkey
      FOREIGN KEY (editor_admin_id) REFERENCES public.admin_users(id) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.payout_batch_items'::regclass
      AND conname = 'payout_batch_items_payee_user_id_fkey'
  ) THEN
    ALTER TABLE public.payout_batch_items
      ADD CONSTRAINT payout_batch_items_payee_user_id_fkey
      FOREIGN KEY (payee_user_id) REFERENCES auth.users(id) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.payout_batch_items'::regclass
      AND conname = 'payout_batch_items_role_identity_check'
  ) THEN
    ALTER TABLE public.payout_batch_items
      ADD CONSTRAINT payout_batch_items_role_identity_check
      CHECK (
        (payout_role = 'Contributor'
          AND contributor_id IS NOT NULL
          AND editor_admin_id IS NULL
          AND payee_id IS NULL)
        OR
        (payout_role = 'Editor'
          AND contributor_id IS NULL
          AND editor_admin_id IS NOT NULL
          AND payee_id = editor_admin_id)
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.payout_batch_items'::regclass
      AND conname = 'payout_batch_items_role_check'
  ) THEN
    ALTER TABLE public.payout_batch_items
      ADD CONSTRAINT payout_batch_items_role_check
      CHECK (payout_role IN ('Contributor', 'Editor'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.payout_batch_items'::regclass
      AND conname = 'payout_batch_items_status_check'
  ) THEN
    ALTER TABLE public.payout_batch_items
      ADD CONSTRAINT payout_batch_items_status_check
      CHECK (status IN ('Pending', 'Authorized', 'Paid', 'Failed'));
  END IF;
END;
$payout_item_constraints$;

CREATE UNIQUE INDEX IF NOT EXISTS payout_batch_items_one_per_role_per_unit
  ON public.payout_batch_items (production_unit_id, payout_role);

DO $city_budget_constraints$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.city_budget
    WHERE allocated_cents > total_budget_cents
       OR spent_amount_cents > allocated_cents
  ) THEN
    RAISE EXCEPTION
      'Existing city budgets violate the accepted allocation/spending invariant';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.city_budget'::regclass
      AND conname = 'city_budget_allocation_spending_check'
  ) THEN
    ALTER TABLE public.city_budget
      ADD CONSTRAINT city_budget_allocation_spending_check
      CHECK (
        allocated_cents <= total_budget_cents
        AND spent_amount_cents <= allocated_cents
      );
  END IF;
END;
$city_budget_constraints$;

CREATE UNIQUE INDEX IF NOT EXISTS city_budget_one_active_per_city
  ON public.city_budget (city_id)
  WHERE status = 'active';

ALTER TABLE public.city_budget ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payout_batch_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payout_batches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ceo_all_city_budget ON public.city_budget;
DROP POLICY IF EXISTS city_admin_select_city_budget ON public.city_budget;
DROP POLICY IF EXISTS city_budget_governance_select ON public.city_budget;
DROP POLICY IF EXISTS city_budget_governance_insert ON public.city_budget;
DROP POLICY IF EXISTS city_budget_governance_update ON public.city_budget;
CREATE POLICY city_budget_governance_select
  ON public.city_budget
  FOR SELECT
  TO authenticated
  USING (public.publication_current_admin_role() IN ('CEO', 'PLATFORM_ADMIN'));
CREATE POLICY city_budget_governance_insert
  ON public.city_budget
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.publication_current_admin_role() IN ('CEO', 'PLATFORM_ADMIN')
    AND created_by = public.publication_current_admin_id()
  );
CREATE POLICY city_budget_governance_update
  ON public.city_budget
  FOR UPDATE
  TO authenticated
  USING (public.publication_current_admin_role() IN ('CEO', 'PLATFORM_ADMIN'))
  WITH CHECK (public.publication_current_admin_role() IN ('CEO', 'PLATFORM_ADMIN'));

DROP POLICY IF EXISTS ceo_all_production_units ON public.production_units;
DROP POLICY IF EXISTS city_admin_all_production_units ON public.production_units;
DROP POLICY IF EXISTS contributor_select_production_units ON public.production_units;
DROP POLICY IF EXISTS editor_select_production_units ON public.production_units;
DROP POLICY IF EXISTS production_units_admin_read ON public.production_units;
DROP POLICY IF EXISTS production_units_admin_or_payee_read ON public.production_units;
CREATE POLICY production_units_admin_or_payee_read
  ON public.production_units
  FOR SELECT
  TO authenticated
  USING (
    public.publication_admin_can_access_city(city_id)
    OR EXISTS (
      SELECT 1
      FROM public.payout_batch_items AS item
      WHERE item.production_unit_id = production_units.id
        AND item.payee_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS ceo_all_payout_batch_items ON public.payout_batch_items;
DROP POLICY IF EXISTS city_admin_all_payout_batch_items ON public.payout_batch_items;
DROP POLICY IF EXISTS payee_select_own_payout_items ON public.payout_batch_items;
DROP POLICY IF EXISTS payout_batch_items_admin_or_payee_read ON public.payout_batch_items;
CREATE POLICY payout_batch_items_admin_or_payee_read
  ON public.payout_batch_items
  FOR SELECT
  TO authenticated
  USING (
    payee_user_id = auth.uid()
    OR public.publication_admin_can_access_city(city_id)
  );

DROP POLICY IF EXISTS ceo_all_payout_batches ON public.payout_batches;
DROP POLICY IF EXISTS city_admin_insert_payout_batches ON public.payout_batches;
DROP POLICY IF EXISTS city_admin_select_payout_batches ON public.payout_batches;
DROP POLICY IF EXISTS payout_batches_admin_read ON public.payout_batches;
CREATE POLICY payout_batches_admin_read
  ON public.payout_batches
  FOR SELECT
  TO authenticated
  USING (public.publication_admin_can_access_city(city_id));

REVOKE ALL ON public.city_budget FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.city_budget TO authenticated;
GRANT INSERT (
  city_id, fiscal_year, period_label, total_budget_cents,
  allocated_cents, status, created_by
) ON public.city_budget TO authenticated;
GRANT UPDATE (total_budget_cents, allocated_cents, status)
  ON public.city_budget TO authenticated;

REVOKE ALL ON public.production_units FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.production_units TO authenticated;
REVOKE ALL ON public.payout_batch_items FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.payout_batch_items TO authenticated;
REVOKE ALL ON public.payout_batches FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.payout_batches TO authenticated;

DROP TRIGGER IF EXISTS trg_update_city_budget_spent ON public.production_units;
DROP TRIGGER IF EXISTS trg_settle_production_units ON public.payout_batches;

CREATE OR REPLACE FUNCTION public.guard_civic_story_financial_publication()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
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

DROP TRIGGER IF EXISTS civic_stories_guard_publication_insert ON public.civic_stories;
DROP TRIGGER IF EXISTS civic_stories_guard_publication_update ON public.civic_stories;
CREATE TRIGGER civic_stories_guard_publication_insert
  BEFORE INSERT ON public.civic_stories
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_civic_story_financial_publication();
CREATE TRIGGER civic_stories_guard_publication_update
  BEFORE UPDATE OF is_published, review_status, published_at, published_by
  ON public.civic_stories
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_civic_story_financial_publication();

CREATE OR REPLACE FUNCTION public.log_admin_action()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  IF current_setting('app.publication_transaction', true) = 'on' THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.admin_action_logs (
    id, actor_user_id, actor_role, action, domain, entity_type,
    entity_id, metadata, created_at
  )
  VALUES (
    pg_catalog.gen_random_uuid(),
    (auth.jwt() ->> 'user_id')::uuid,
    auth.jwt() ->> 'role',
    TG_OP,
    TG_TABLE_NAME,
    TG_TABLE_NAME,
    NEW.id,
    jsonb_build_object('old', OLD, 'new', NEW),
    now()
  );

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.publication_write_audit(
  p_actor_admin_id uuid,
  p_actor_role text,
  p_action text,
  p_domain text,
  p_entity_type text,
  p_entity_id uuid,
  p_metadata jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  INSERT INTO public.admin_action_logs (
    actor_user_id, actor_admin_id, actor_role, action,
    domain, entity_type, entity_id, metadata
  )
  VALUES (
    auth.uid(), p_actor_admin_id, p_actor_role, p_action,
    p_domain, p_entity_type, p_entity_id, COALESCE(p_metadata, '{}'::jsonb)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.publication_write_audit(uuid, text, text, text, text, uuid, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_available_city_budget(p_city_id uuid)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_admin_role text;
  v_available bigint;
  v_budget_count bigint;
BEGIN
  v_admin_role := public.publication_current_admin_role();
  IF v_admin_role NOT IN ('CEO', 'PLATFORM_ADMIN', 'CITY_ADMIN')
     OR NOT public.publication_admin_can_access_city(p_city_id) THEN
    RAISE EXCEPTION 'Not authorized to view this city budget';
  END IF;

  SELECT count(*)
  INTO v_budget_count
  FROM public.city_budget AS b
  WHERE b.city_id = p_city_id
    AND b.status = 'active';

  IF v_budget_count <> 1 THEN
    RAISE EXCEPTION 'Exactly one active city budget is required';
  END IF;

  SELECT b.allocated_cents - b.spent_amount_cents
  INTO STRICT v_available
  FROM public.city_budget AS b
  WHERE b.city_id = p_city_id
    AND b.status = 'active';

  RETURN v_available;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_available_city_budget(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_available_city_budget(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.publish_civic_story(
  p_story_id uuid,
  p_content_tier text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_admin public.admin_users%ROWTYPE;
  v_story public.civic_stories%ROWTYPE;
  v_contributor public.contributors%ROWTYPE;
  v_editor public.admin_users%ROWTYPE;
  v_city_status text;
  v_rate public.publication_rate_cards%ROWTYPE;
  v_budget public.city_budget%ROWTYPE;
  v_admin_count bigint;
  v_budget_count bigint;
  v_available_before bigint;
  v_available_after bigint;
  v_unit_id uuid := pg_catalog.gen_random_uuid();
BEGIN
  IF auth.uid() IS NULL OR p_story_id IS NULL OR p_content_tier IS NULL THEN
    RAISE EXCEPTION 'Authenticated actor, story, and tier are required';
  END IF;

  SELECT count(*)
  INTO v_admin_count
  FROM public.admin_users AS a
  WHERE a.user_id = auth.uid()
    AND a.status = 'active';
  IF v_admin_count <> 1 THEN
    RAISE EXCEPTION 'A unique active administrator identity is required';
  END IF;

  SELECT *
  INTO STRICT v_admin
  FROM public.admin_users AS a
  WHERE a.user_id = auth.uid()
    AND a.status = 'active';
  IF v_admin.role <> 'CITY_ADMIN' THEN
    RAISE EXCEPTION 'Only CITY_ADMIN may publish stories';
  END IF;

  SELECT *
  INTO STRICT v_story
  FROM public.civic_stories AS s
  WHERE s.id = p_story_id
  FOR UPDATE;

  IF v_story.city_id IS NULL
     OR NOT EXISTS (
       SELECT 1
       FROM unnest(COALESCE(v_admin.city_ids, ARRAY[]::uuid[]))
         AS city_scope(city_id)
       WHERE city_scope.city_id = v_story.city_id
     ) THEN
    RAISE EXCEPTION 'Story is outside the CITY_ADMIN city scope';
  END IF;
  IF v_story.review_status IS DISTINCT FROM 'approved' THEN
    RAISE EXCEPTION 'Story must have successful editorial review before publication';
  END IF;
  IF v_story.is_published IS TRUE
     OR v_story.published_at IS NOT NULL
     OR v_story.published_by IS NOT NULL THEN
    RAISE EXCEPTION 'Story has already been published or has legacy publication state';
  END IF;
  IF COALESCE(v_story.safety_hold, false) OR COALESCE(v_story.is_frozen, false) THEN
    RAISE EXCEPTION 'Story is on hold or frozen';
  END IF;

  SELECT c.status
  INTO STRICT v_city_status
  FROM public.cities AS c
  WHERE c.id = v_story.city_id
  FOR SHARE;
  IF v_city_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'Story city is not active';
  END IF;

  SELECT *
  INTO STRICT v_rate
  FROM public.publication_rate_cards AS r
  WHERE r.content_tier = p_content_tier
    AND r.is_active
  FOR SHARE;

  IF v_story.contributor_id IS NULL OR v_story.editor_id IS NULL THEN
    RAISE EXCEPTION 'Contributor and Editor payees must be assigned before publication';
  END IF;

  SELECT *
  INTO STRICT v_contributor
  FROM public.contributors AS c
  WHERE c.id = v_story.contributor_id
    AND c.is_active IS TRUE
    AND c.deleted_at IS NULL
  FOR SHARE;
  IF v_contributor.auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Contributor must have a linked authentication identity';
  END IF;

  SELECT *
  INTO STRICT v_editor
  FROM public.admin_users AS a
  WHERE a.id = v_story.editor_id
    AND a.role = 'EDITOR'
    AND a.status = 'active'
    AND a.user_id IS NOT NULL
  FOR SHARE;

  PERFORM b.id
  FROM public.city_budget AS b
  WHERE b.city_id = v_story.city_id
    AND b.status = 'active'
  FOR UPDATE;
  GET DIAGNOSTICS v_budget_count = ROW_COUNT;
  IF v_budget_count <> 1 THEN
    RAISE EXCEPTION 'Exactly one active city budget is required for publication';
  END IF;

  SELECT *
  INTO STRICT v_budget
  FROM public.city_budget AS b
  WHERE b.city_id = v_story.city_id
    AND b.status = 'active';

  v_available_before := v_budget.allocated_cents - v_budget.spent_amount_cents;
  IF v_available_before < v_rate.gross_cost THEN
    RAISE EXCEPTION 'Insufficient available city budget for publication';
  END IF;

  PERFORM pg_catalog.set_config('app.publication_transaction', 'on', true);

  INSERT INTO public.production_units (
    story_id, city_id, city_budget_id, created_by, title, description,
    content_tier, gross_cost, contributor_payout, editor_payout, status
  )
  VALUES (
    v_story.id, v_story.city_id, v_budget.id, v_admin.id, v_story.title,
    v_story.summary, p_content_tier, v_rate.gross_cost,
    v_rate.contributor_payout, v_rate.editor_payout, 'Created'
  )
  RETURNING id INTO v_unit_id;

  INSERT INTO public.payout_batch_items (
    payout_batch_id, city_id, civic_story_id, production_unit_id,
    payee_id, payee_user_id, payout_role, contributor_id, editor_admin_id,
    description, amount_cents, status
  )
  VALUES
    (
      NULL, v_story.city_id, v_story.id, v_unit_id,
      NULL, v_contributor.auth_user_id, 'Contributor', v_contributor.id, NULL,
      'Contributor publication payout', v_rate.contributor_payout, 'Pending'
    ),
    (
      NULL, v_story.city_id, v_story.id, v_unit_id,
      v_editor.id, v_editor.user_id, 'Editor', NULL, v_editor.id,
      'Editor publication payout', v_rate.editor_payout, 'Pending'
    );

  UPDATE public.city_budget
  SET spent_amount_cents = spent_amount_cents + v_rate.gross_cost,
      updated_at = now()
  WHERE id = v_budget.id
    AND allocated_cents - spent_amount_cents >= v_rate.gross_cost;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'City budget changed before publication could be debited';
  END IF;
  v_available_after := v_available_before - v_rate.gross_cost;

  UPDATE public.civic_stories
  SET is_published = true,
      review_status = 'published',
      published_at = now(),
      published_by = v_admin.id
  WHERE id = v_story.id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Story publication state could not be recorded';
  END IF;

  PERFORM public.publication_write_audit(
    v_admin.id, v_admin.role, 'story_published', 'editorial',
    'story', v_story.id,
    jsonb_build_object('city_id', v_story.city_id, 'publication_tier', p_content_tier)
  );
  PERFORM public.publication_write_audit(
    v_admin.id, v_admin.role, 'tier_selected', 'publication',
    'story', v_story.id,
    jsonb_build_object('city_id', v_story.city_id, 'content_tier', p_content_tier)
  );
  PERFORM public.publication_write_audit(
    v_admin.id, v_admin.role, 'production_unit_created', 'production',
    'production_unit', v_unit_id,
    jsonb_build_object('story_id', v_story.id, 'gross_cost', v_rate.gross_cost)
  );
  PERFORM public.publication_write_audit(
    v_admin.id, v_admin.role, 'city_budget_debited', 'budget',
    'city_budget', v_budget.id,
    jsonb_build_object(
      'story_id', v_story.id,
      'production_unit_id', v_unit_id,
      'gross_cost', v_rate.gross_cost,
      'available_before', v_available_before,
      'available_after', v_available_after
    )
  );
  PERFORM public.publication_write_audit(
    v_admin.id, v_admin.role, 'payout_item_created', 'payout',
    'payout_batch_item', NULL,
    jsonb_build_object(
      'production_unit_id', v_unit_id,
      'story_id', v_story.id,
      'payout_role', 'Contributor',
      'payee_id', v_contributor.id,
      'amount_cents', v_rate.contributor_payout
    )
  );
  PERFORM public.publication_write_audit(
    v_admin.id, v_admin.role, 'payout_item_created', 'payout',
    'payout_batch_item', NULL,
    jsonb_build_object(
      'production_unit_id', v_unit_id,
      'story_id', v_story.id,
      'payout_role', 'Editor',
      'payee_id', v_editor.id,
      'amount_cents', v_rate.editor_payout
    )
  );

  RETURN jsonb_build_object(
    'story_id', v_story.id,
    'production_unit_id', v_unit_id,
    'content_tier', p_content_tier,
    'gross_cost', v_rate.gross_cost,
    'contributor_payout', v_rate.contributor_payout,
    'editor_payout', v_rate.editor_payout,
    'available_budget_cents', v_available_after
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.publish_civic_story(uuid, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.publish_civic_story(uuid, text) TO authenticated;

DO $legacy_function_grants$
DECLARE
  v_schema text;
  v_name text;
  v_arguments text;
BEGIN
  FOR v_schema, v_name, v_arguments IN
    SELECT n.nspname, p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid)
    FROM pg_catalog.pg_proc AS p
    JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY (ARRAY[
        'publish_story',
        'publish_story_with_tier',
        'create_production_unit',
        'apply_sponsor_credit',
        'publish_civic_item',
        'publish_item_and_links',
        'admin_republish_story',
        'admin_update_story_status',
        'recalculate_city_budget',
        'assemble_payout_batch',
        'authorize_payout_batch',
        'mark_payout_item_paid',
        'mark_batch_paid'
      ])
  LOOP
    EXECUTE format(
      'REVOKE ALL ON FUNCTION %I.%I(%s) FROM PUBLIC, anon, authenticated, service_role',
      v_schema, v_name, v_arguments
    );
  END LOOP;
END;
$legacy_function_grants$;

COMMIT;
