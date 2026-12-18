BEGIN;

CREATE FUNCTION public.admin_mutate_civic_story(
  p_actor_admin_id uuid,
  p_actor_auth_uid uuid,
  p_expected_city_id uuid,
  p_operation text,
  p_story_id uuid,
  p_story_data jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_admin public.admin_users%ROWTYPE;
  v_story public.civic_stories%ROWTYPE;
  v_result public.civic_stories%ROWTYPE;
  v_allowed_fields text[] := ARRAY[
    'title','slug','summary','body','category','tags','year','date_range','neighborhood',
    'hero_image_url','hero_360_url','thumbnail_360_url','inline_360_urls',
    'neighborhood_360_url','sponsor_360_url','sponsor_flat_url','sponsor_name',
    'sponsor_link','sponsor_alt_text','author_name'
  ];
  v_key text;
  v_audit_id uuid;
BEGIN
  IF p_actor_admin_id IS NULL OR p_actor_auth_uid IS NULL
     OR p_expected_city_id IS NULL OR p_operation IS NULL
     OR pg_catalog.jsonb_typeof(p_story_data) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Missing Story mutation identity or payload';
  END IF;
  IF p_operation NOT IN ('create','edit','delete') THEN
    RAISE EXCEPTION 'Unsupported Story mutation operation';
  END IF;
  IF p_operation = 'create' AND p_story_id IS NOT NULL THEN
    RAISE EXCEPTION 'Story ID is not accepted for creation';
  END IF;
  IF p_operation = 'edit' AND p_story_id IS NULL THEN
    RAISE EXCEPTION 'Story ID is required';
  END IF;
  IF p_operation = 'delete' AND p_story_id IS NULL THEN
    RAISE EXCEPTION 'Story ID is required';
  END IF;

  FOR v_key IN SELECT pg_catalog.jsonb_object_keys(p_story_data)
  LOOP
    IF NOT (v_key = ANY(v_allowed_fields)) THEN
      RAISE EXCEPTION 'Unsupported Story field: %', v_key;
    END IF;
  END LOOP;

  IF p_operation IN ('create','edit') THEN
    IF pg_catalog.jsonb_typeof(p_story_data->'title') IS DISTINCT FROM 'string'
       OR pg_catalog.length(pg_catalog.btrim(p_story_data->>'title')) = 0 THEN
      RAISE EXCEPTION 'Story title is required';
    END IF;
  END IF;

  SELECT * INTO v_admin
  FROM public.admin_users
  WHERE id = p_actor_admin_id
  FOR SHARE;
  IF NOT FOUND
     OR v_admin.auth_uid IS DISTINCT FROM p_actor_auth_uid
     OR v_admin.status IS DISTINCT FROM 'active'
     OR v_admin.role NOT IN ('CEO','PLATFORM_ADMIN','CITY_ADMIN') THEN
    RAISE EXCEPTION 'Actor is not an active authorized administrator';
  END IF;
  IF v_admin.role = 'CITY_ADMIN'
     AND NOT (p_expected_city_id = ANY(COALESCE(v_admin.city_ids, ARRAY[]::uuid[]))) THEN
    RAISE EXCEPTION 'Story is outside the administrator city scope';
  END IF;

  PERFORM 1 FROM public.cities
  WHERE id = p_expected_city_id
    AND status IN ('active','published')
  FOR KEY SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Story city is not active';
  END IF;

  IF p_operation = 'create' THEN
    INSERT INTO public.civic_stories (
      title, slug, summary, body, category, tags, year, date_range, neighborhood,
      hero_image_url, hero_360_url, thumbnail_360_url, inline_360_urls,
      neighborhood_360_url, sponsor_360_url, sponsor_flat_url, sponsor_name,
      sponsor_link, sponsor_alt_text, author_name, city_id, is_published,
      is_frozen, safety_hold, review_status
    )
    VALUES (
      pg_catalog.btrim(p_story_data->>'title'),
      NULLIF(pg_catalog.btrim(p_story_data->>'slug'),''),
      pg_catalog.nullif(p_story_data->>'summary',''),
      pg_catalog.nullif(p_story_data->>'body',''),
      pg_catalog.nullif(p_story_data->>'category',''),
      CASE WHEN pg_catalog.jsonb_typeof(p_story_data->'tags') = 'array'
        THEN ARRAY(SELECT pg_catalog.jsonb_array_elements_text(p_story_data->'tags'))
        ELSE NULL END,
      CASE WHEN pg_catalog.jsonb_typeof(p_story_data->'year') = 'number'
        THEN (p_story_data->>'year')::integer ELSE NULL END,
      pg_catalog.nullif(p_story_data->>'date_range',''),
      pg_catalog.nullif(p_story_data->>'neighborhood',''),
      pg_catalog.nullif(p_story_data->>'hero_image_url',''),
      pg_catalog.nullif(p_story_data->>'hero_360_url',''),
      pg_catalog.nullif(p_story_data->>'thumbnail_360_url',''),
      CASE WHEN pg_catalog.jsonb_typeof(p_story_data->'inline_360_urls') = 'array'
        THEN ARRAY(SELECT pg_catalog.jsonb_array_elements_text(p_story_data->'inline_360_urls'))
        ELSE NULL END,
      pg_catalog.nullif(p_story_data->>'neighborhood_360_url',''),
      pg_catalog.nullif(p_story_data->>'sponsor_360_url',''),
      pg_catalog.nullif(p_story_data->>'sponsor_flat_url',''),
      pg_catalog.nullif(p_story_data->>'sponsor_name',''),
      pg_catalog.nullif(p_story_data->>'sponsor_link',''),
      pg_catalog.nullif(p_story_data->>'sponsor_alt_text',''),
      pg_catalog.nullif(p_story_data->>'author_name',''),
      p_expected_city_id, false, false, false, NULL
    )
    RETURNING * INTO v_result;
  ELSE
    SELECT * INTO v_story
    FROM public.civic_stories
    WHERE id = p_story_id
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Story not found';
    END IF;
    IF v_story.city_id IS DISTINCT FROM p_expected_city_id THEN
      RAISE EXCEPTION 'Story city changed or is unavailable';
    END IF;
    IF COALESCE(v_story.is_published,false)
       OR COALESCE(v_story.is_frozen,false)
       OR COALESCE(v_story.safety_hold,false)
       OR (v_story.review_status IS NOT NULL
           AND v_story.review_status NOT IN ('revision_requested')) THEN
      RAISE EXCEPTION 'Story is protected from administrative editing';
    END IF;

    IF p_operation = 'delete' THEN
      v_result := v_story;
      DELETE FROM public.civic_stories WHERE id = p_story_id;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Story delete did not persist';
      END IF;
    ELSE
      UPDATE public.civic_stories
    SET title = pg_catalog.btrim(p_story_data->>'title'),
        slug = CASE WHEN p_story_data ? 'slug' THEN NULLIF(pg_catalog.btrim(p_story_data->>'slug'),'') ELSE slug END,
        summary = CASE WHEN p_story_data ? 'summary' THEN pg_catalog.nullif(p_story_data->>'summary','') ELSE summary END,
        body = CASE WHEN p_story_data ? 'body' THEN pg_catalog.nullif(p_story_data->>'body','') ELSE body END,
        category = CASE WHEN p_story_data ? 'category' THEN pg_catalog.nullif(p_story_data->>'category','') ELSE category END,
        tags = CASE WHEN p_story_data ? 'tags' THEN
          CASE WHEN pg_catalog.jsonb_typeof(p_story_data->'tags') = 'array'
            THEN ARRAY(SELECT pg_catalog.jsonb_array_elements_text(p_story_data->'tags'))
            ELSE NULL END ELSE tags END,
        year = CASE WHEN p_story_data ? 'year' THEN
          CASE WHEN pg_catalog.jsonb_typeof(p_story_data->'year') = 'number'
            THEN (p_story_data->>'year')::integer ELSE NULL END ELSE year END,
        date_range = CASE WHEN p_story_data ? 'date_range' THEN pg_catalog.nullif(p_story_data->>'date_range','') ELSE date_range END,
        neighborhood = CASE WHEN p_story_data ? 'neighborhood' THEN pg_catalog.nullif(p_story_data->>'neighborhood','') ELSE neighborhood END,
        hero_image_url = CASE WHEN p_story_data ? 'hero_image_url' THEN pg_catalog.nullif(p_story_data->>'hero_image_url','') ELSE hero_image_url END,
        hero_360_url = CASE WHEN p_story_data ? 'hero_360_url' THEN pg_catalog.nullif(p_story_data->>'hero_360_url','') ELSE hero_360_url END,
        thumbnail_360_url = CASE WHEN p_story_data ? 'thumbnail_360_url' THEN pg_catalog.nullif(p_story_data->>'thumbnail_360_url','') ELSE thumbnail_360_url END,
        inline_360_urls = CASE WHEN p_story_data ? 'inline_360_urls' THEN
          CASE WHEN pg_catalog.jsonb_typeof(p_story_data->'inline_360_urls') = 'array'
            THEN ARRAY(SELECT pg_catalog.jsonb_array_elements_text(p_story_data->'inline_360_urls'))
            ELSE NULL END ELSE inline_360_urls END,
        neighborhood_360_url = CASE WHEN p_story_data ? 'neighborhood_360_url' THEN pg_catalog.nullif(p_story_data->>'neighborhood_360_url','') ELSE neighborhood_360_url END,
        sponsor_360_url = CASE WHEN p_story_data ? 'sponsor_360_url' THEN pg_catalog.nullif(p_story_data->>'sponsor_360_url','') ELSE sponsor_360_url END,
        sponsor_flat_url = CASE WHEN p_story_data ? 'sponsor_flat_url' THEN pg_catalog.nullif(p_story_data->>'sponsor_flat_url','') ELSE sponsor_flat_url END,
        sponsor_name = CASE WHEN p_story_data ? 'sponsor_name' THEN pg_catalog.nullif(p_story_data->>'sponsor_name','') ELSE sponsor_name END,
        sponsor_link = CASE WHEN p_story_data ? 'sponsor_link' THEN pg_catalog.nullif(p_story_data->>'sponsor_link','') ELSE sponsor_link END,
        sponsor_alt_text = CASE WHEN p_story_data ? 'sponsor_alt_text' THEN pg_catalog.nullif(p_story_data->>'sponsor_alt_text','') ELSE sponsor_alt_text END,
        author_name = CASE WHEN p_story_data ? 'author_name' THEN pg_catalog.nullif(p_story_data->>'author_name','') ELSE author_name END,
        updated_at = pg_catalog.now(),
        updated_by = p_actor_auth_uid
    WHERE id = p_story_id
    RETURNING * INTO v_result;
    END IF;
  END IF;

  INSERT INTO public.admin_action_logs (
    actor_user_id, actor_admin_id, actor_role, action,
    domain, entity_type, entity_id, metadata
  ) VALUES (
    p_actor_auth_uid, v_admin.id, v_admin.role,
    CASE WHEN p_operation = 'create' THEN 'story_created'
         WHEN p_operation = 'delete' THEN 'story_deleted'
         ELSE 'story_metadata_updated' END,
    'editorial', 'story', v_result.id,
    pg_catalog.jsonb_build_object('city_id', v_result.city_id, 'operation', p_operation)
  ) RETURNING id INTO v_audit_id;

  RETURN pg_catalog.jsonb_build_object(
    'story_id', v_result.id,
    'city_id', v_result.city_id,
    'operation', p_operation,
    'audit_id', v_audit_id
  );
END;
$function$;

ALTER FUNCTION public.admin_mutate_civic_story(uuid,uuid,uuid,text,uuid,jsonb)
  OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admin_mutate_civic_story(uuid,uuid,uuid,text,uuid,jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_mutate_civic_story(uuid,uuid,uuid,text,uuid,jsonb)
  TO service_role;

CREATE FUNCTION public.admin_replace_civic_story_relationships(
  p_actor_admin_id uuid,
  p_actor_auth_uid uuid,
  p_expected_city_id uuid,
  p_story_id uuid,
  p_targets jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_admin public.admin_users%ROWTYPE;
  v_story public.civic_stories%ROWTYPE;
  v_target jsonb;
  v_target_city_id uuid;
  v_audit_id uuid;
  v_added integer := 0;
  v_removed integer := 0;
BEGIN
  IF p_actor_admin_id IS NULL OR p_actor_auth_uid IS NULL
     OR p_expected_city_id IS NULL OR p_story_id IS NULL
     OR pg_catalog.jsonb_typeof(p_targets) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Missing Story relationship input';
  END IF;

  SELECT * INTO v_admin
  FROM public.admin_users
  WHERE id = p_actor_admin_id
  FOR SHARE;
  IF NOT FOUND
     OR v_admin.auth_uid IS DISTINCT FROM p_actor_auth_uid
     OR v_admin.status IS DISTINCT FROM 'active'
     OR v_admin.role NOT IN ('CEO','PLATFORM_ADMIN','CITY_ADMIN') THEN
    RAISE EXCEPTION 'Actor is not an active authorized administrator';
  END IF;

  SELECT * INTO v_story
  FROM public.civic_stories
  WHERE id = p_story_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Story not found';
  END IF;
  IF v_story.city_id IS DISTINCT FROM p_expected_city_id THEN
    RAISE EXCEPTION 'Story city changed or is unavailable';
  END IF;
  IF v_admin.role = 'CITY_ADMIN'
     AND NOT (v_story.city_id = ANY(COALESCE(v_admin.city_ids, ARRAY[]::uuid[]))) THEN
    RAISE EXCEPTION 'Story is outside the administrator city scope';
  END IF;
  IF COALESCE(v_story.is_published,false)
     OR COALESCE(v_story.is_frozen,false)
     OR COALESCE(v_story.safety_hold,false)
     OR (v_story.review_status IS NOT NULL
         AND v_story.review_status NOT IN ('revision_requested')) THEN
    RAISE EXCEPTION 'Story is protected from relationship editing';
  END IF;

  FOR v_target IN SELECT pg_catalog.jsonb_array_elements(p_targets)
  LOOP
    v_target_city_id := NULL;
    IF pg_catalog.jsonb_typeof(v_target->'type') IS DISTINCT FROM 'string'
       OR pg_catalog.jsonb_typeof(v_target->'id') IS DISTINCT FROM 'string' THEN
      RAISE EXCEPTION 'Invalid Story relationship target';
    END IF;

    CASE v_target->>'type'
      WHEN 'entity' THEN
        SELECT city_id INTO v_target_city_id FROM public.civic_entities WHERE id = (v_target->>'id')::uuid;
      WHEN 'event' THEN
        SELECT city_id INTO v_target_city_id FROM public.civic_events WHERE id = (v_target->>'id')::uuid;
      WHEN 'artifact' THEN
        SELECT city_id INTO v_target_city_id FROM public.civic_artifacts WHERE id = (v_target->>'id')::uuid;
      WHEN 'neighborhood' THEN
        SELECT city_id INTO v_target_city_id FROM public.civic_neighborhoods WHERE id = (v_target->>'id')::uuid;
      WHEN 'era' THEN
        SELECT city_id INTO v_target_city_id FROM public.civic_eras WHERE id = (v_target->>'id')::uuid;
      WHEN 'moment' THEN
        SELECT city_id INTO v_target_city_id FROM public.civic_moments WHERE id = (v_target->>'id')::uuid;
      WHEN 'place' THEN
        SELECT city_id INTO v_target_city_id FROM public.civic_places WHERE id = (v_target->>'id')::uuid;
      ELSE
        RAISE EXCEPTION 'Unsupported Story relationship target type';
    END CASE;
    IF v_target_city_id IS NULL THEN
      RAISE EXCEPTION 'Story relationship target not found';
    END IF;
    IF v_target_city_id IS DISTINCT FROM p_expected_city_id THEN
      RAISE EXCEPTION 'Story relationship target is outside the Story city';
    END IF;
  END LOOP;

  SELECT pg_catalog.count(*)::integer INTO v_removed
  FROM public.civic_relationships
  WHERE from_type = 'story' AND from_id = p_story_id;

  DELETE FROM public.civic_relationships
  WHERE from_type = 'story' AND from_id = p_story_id;

  FOR v_target IN SELECT pg_catalog.jsonb_array_elements(p_targets)
  LOOP
    INSERT INTO public.civic_relationships (from_type, from_id, to_type, to_id)
    VALUES ('story', p_story_id, v_target->>'type', (v_target->>'id')::uuid);
    v_added := v_added + 1;
  END LOOP;

  INSERT INTO public.admin_action_logs (
    actor_user_id, actor_admin_id, actor_role, action,
    domain, entity_type, entity_id, metadata
  ) VALUES (
    p_actor_auth_uid, v_admin.id, v_admin.role, 'story_relationships_updated',
    'editorial', 'story', p_story_id,
    pg_catalog.jsonb_build_object('city_id', p_expected_city_id, 'added', v_added, 'removed', v_removed)
  ) RETURNING id INTO v_audit_id;

  RETURN pg_catalog.jsonb_build_object(
    'story_id', p_story_id,
    'city_id', p_expected_city_id,
    'audit_id', v_audit_id,
    'added', v_added,
    'removed', v_removed
  );
END;
$function$;

ALTER FUNCTION public.admin_replace_civic_story_relationships(uuid,uuid,uuid,uuid,jsonb)
  OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admin_replace_civic_story_relationships(uuid,uuid,uuid,uuid,jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_replace_civic_story_relationships(uuid,uuid,uuid,uuid,jsonb)
  TO service_role;

COMMIT;
