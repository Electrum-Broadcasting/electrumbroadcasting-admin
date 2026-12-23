-- Synthetic reset applied only after admin-rpc-reconciliation.integration.sql.
UPDATE public.contributors
SET deleted_at = NULL,
    deleted_by = NULL,
    is_active = true
WHERE id IN (
  '00000000-0000-0000-0000-000000000201',
  '00000000-0000-0000-0000-000000000202'
);

UPDATE public.admin_users
SET role = 'CITY_ADMIN',
    city_ids = ARRAY['00000000-0000-0000-0000-000000000301'::uuid]
WHERE user_id = '00000000-0000-0000-0000-000000000002';
