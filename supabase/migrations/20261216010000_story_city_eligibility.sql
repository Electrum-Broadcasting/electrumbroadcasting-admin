BEGIN;

DO $migration$
DECLARE
  target record;
  source text;
  definition text;
  rewritten text;
BEGIN
  FOR target IN
    SELECT * FROM (VALUES
      (
        'public.create_contributor_story_draft(text)',
        'f55fea69bc681a2e8e862270f5f06da1',
        'city.status = ''active''',
        'city.status IN (''active'', ''published'')'
      ),
      (
        'public.submit_civic_story(uuid)',
        '019570d0ce88e7c289a6381bc7dcec4e',
        'city.status = ''active''',
        'city.status IN (''active'', ''published'')'
      ),
      (
        'public.publish_civic_story(uuid,text)',
        'fa6c163d69971df5cfa301975aaa0434',
        'v_city_status IS DISTINCT FROM ''active''',
        'v_city_status IS DISTINCT FROM ''active'' AND v_city_status IS DISTINCT FROM ''published'''
      )
    ) AS targets(signature, expected_hash, old_condition, new_condition)
  LOOP
    SELECT p.prosrc, pg_catalog.pg_get_functiondef(p.oid)
    INTO STRICT source, definition
    FROM pg_catalog.pg_proc AS p
    WHERE p.oid = pg_catalog.to_regprocedure(target.signature);

    IF pg_catalog.md5(pg_catalog.btrim(pg_catalog.replace(source, chr(13), ''), E'\n\t '))
       IS DISTINCT FROM target.expected_hash THEN
      RAISE EXCEPTION 'Unexpected deployed function body: %', target.signature;
    END IF;

    IF (pg_catalog.length(definition) - pg_catalog.length(pg_catalog.replace(definition, target.old_condition, '')))
       <> pg_catalog.length(target.old_condition) THEN
      RAISE EXCEPTION 'Expected exactly one city eligibility condition: %', target.signature;
    END IF;

    rewritten := pg_catalog.replace(definition, target.old_condition, target.new_condition);
    EXECUTE rewritten;
  END LOOP;
END;
$migration$;

COMMIT;