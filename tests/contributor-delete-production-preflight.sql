SELECT
  relation.relname AS table_name,
  pg_catalog.pg_get_userbyid(relation.relowner) AS owner,
  relation.relrowsecurity AS rls_enabled,
  relation.relforcerowsecurity AS rls_forced,
  pg_catalog.has_table_privilege('anon', relation.oid, 'DELETE') AS anon_can_delete,
  pg_catalog.has_table_privilege('authenticated', relation.oid, 'DELETE') AS authenticated_can_delete,
  pg_catalog.has_table_privilege('service_role', relation.oid, 'DELETE') AS service_role_can_delete,
  pg_catalog.has_table_privilege('anon', relation.oid, 'TRUNCATE') AS anon_can_truncate,
  pg_catalog.has_table_privilege('authenticated', relation.oid, 'TRUNCATE') AS authenticated_can_truncate,
  pg_catalog.has_table_privilege('service_role', relation.oid, 'TRUNCATE') AS service_role_can_truncate
FROM pg_catalog.pg_class AS relation
WHERE relation.oid IN (
  'public.contributors'::regclass,
  'auth.users'::regclass
);

SELECT
  relation.oid::regclass AS table_name,
  COALESCE(grantee_role.rolname, 'PUBLIC') AS grantee,
  acl.privilege_type,
  acl.is_grantable
FROM pg_catalog.pg_class AS relation
CROSS JOIN LATERAL pg_catalog.aclexplode(
  COALESCE(relation.relacl, pg_catalog.acldefault('r', relation.relowner))
) AS acl
LEFT JOIN pg_catalog.pg_roles AS grantee_role
  ON grantee_role.oid = acl.grantee
WHERE relation.oid IN (
  'public.contributors'::regclass,
  'auth.users'::regclass
)
ORDER BY relation.oid::regclass::text,
         COALESCE(grantee_role.rolname, 'PUBLIC'),
         acl.privilege_type;

SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_catalog.pg_policies
WHERE (schemaname, tablename) IN (
  ('public', 'contributors'),
  ('auth', 'users')
)
ORDER BY schemaname, tablename, policyname;

SELECT
  constraint_row.conname,
  constraint_row.conrelid::regclass AS source_table,
  constraint_row.confrelid::regclass AS target_table,
  CASE constraint_row.confdeltype
    WHEN 'a' THEN 'NO ACTION'
    WHEN 'r' THEN 'RESTRICT'
    WHEN 'c' THEN 'CASCADE'
    WHEN 'n' THEN 'SET NULL'
    WHEN 'd' THEN 'SET DEFAULT'
  END AS on_delete,
  pg_catalog.pg_get_constraintdef(constraint_row.oid, true) AS definition
FROM pg_catalog.pg_constraint AS constraint_row
WHERE constraint_row.contype = 'f'
  AND (
    constraint_row.conrelid = 'public.contributors'::regclass
    OR constraint_row.confrelid = 'auth.users'::regclass
  )
ORDER BY constraint_row.conrelid::regclass::text, constraint_row.conname;

SELECT
  trigger_row.tgrelid::regclass AS table_name,
  trigger_row.tgname AS trigger_name,
  trigger_row.tgenabled AS enabled_state,
  trigger_row.tgisinternal AS internal_trigger,
  pg_catalog.pg_get_triggerdef(trigger_row.oid, true) AS definition,
  pg_catalog.pg_get_functiondef(trigger_row.tgfoid) AS function_definition
FROM pg_catalog.pg_trigger AS trigger_row
WHERE trigger_row.tgrelid IN (
  'public.contributors'::regclass,
  'auth.users'::regclass
)
ORDER BY trigger_row.tgrelid::regclass::text, trigger_row.tgname;

WITH planned_relations(schema_name, object_name) AS (
  VALUES
    ('public', 'contributor_provisioning_operations'),
    ('public', 'contributor_provisioning_operations_expires_at_idx')
),
planned_functions(schema_name, object_name) AS (
  VALUES
    ('public', 'guard_contributor_physical_delete'),
    ('public', 'guard_contributor_auth_reference_change'),
    ('public', 'guard_contributor_truncate'),
    ('public', 'admin_begin_contributor_provisioning'),
    ('public', 'admin_complete_contributor_provisioning'),
    ('public', 'admin_rollback_contributor_provisioning')
),
planned_triggers(table_name, object_name) AS (
  VALUES
    ('public.contributors'::regclass, 'contributors_require_provisioning_rollback'),
    ('public.contributors'::regclass, 'contributors_block_auth_reference_cascade'),
    ('public.contributors'::regclass, 'contributors_prohibit_truncate')
)
SELECT
  'relation' AS object_type,
  planned.schema_name,
  planned.object_name,
  relation.relkind::text AS existing_kind,
  NULL::text AS existing_signature
FROM planned_relations AS planned
JOIN pg_catalog.pg_namespace AS namespace
  ON namespace.nspname = planned.schema_name
JOIN pg_catalog.pg_class AS relation
  ON relation.relnamespace = namespace.oid
 AND relation.relname = planned.object_name

UNION ALL

SELECT
  'function' AS object_type,
  planned.schema_name,
  planned.object_name,
  'function' AS existing_kind,
  pg_catalog.pg_get_function_identity_arguments(function_row.oid) AS existing_signature
FROM planned_functions AS planned
JOIN pg_catalog.pg_namespace AS namespace
  ON namespace.nspname = planned.schema_name
JOIN pg_catalog.pg_proc AS function_row
  ON function_row.pronamespace = namespace.oid
 AND function_row.proname = planned.object_name

UNION ALL

SELECT
  'trigger' AS object_type,
  pg_catalog.split_part(planned.table_name::text, '.', 1) AS schema_name,
  planned.object_name,
  'trigger on ' || planned.table_name::text AS existing_kind,
  NULL::text AS existing_signature
FROM planned_triggers AS planned
JOIN pg_catalog.pg_trigger AS trigger_row
  ON trigger_row.tgrelid = planned.table_name
 AND trigger_row.tgname = planned.object_name
ORDER BY object_type, schema_name, object_name, existing_signature;
