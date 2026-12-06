-- Read-only regression checks. A violated rule raises division_by_zero.
SELECT
  1 / CASE WHEN NOT has_function_privilege('anon', 'public.has_role(uuid,public.app_role)', 'EXECUTE') THEN 1 ELSE 0 END AS anonymous_cannot_check_admin_roles,
  1 / CASE WHEN NOT has_function_privilege('anon', 'public.verify_wave_payment(uuid,text)', 'EXECUTE') THEN 1 ELSE 0 END AS anonymous_cannot_verify_payment,
  1 / CASE WHEN NOT has_function_privilege('anon', 'public.report_suspicious_payment(uuid,text)', 'EXECUTE') THEN 1 ELSE 0 END AS anonymous_cannot_report_payment,
  1 / CASE WHEN NOT has_table_privilege('authenticated', 'public.account_devices', 'INSERT') THEN 1 ELSE 0 END AS clients_cannot_forge_device_records,
  1 / CASE WHEN NOT has_table_privilege('authenticated', 'public.security_alerts', 'INSERT') THEN 1 ELSE 0 END AS clients_cannot_forge_alerts,
  1 / CASE WHEN EXISTS (SELECT 1 FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid WHERE c.relname='payment_unique_verified_reference' AND i.indisunique) THEN 1 ELSE 0 END AS wave_references_are_unique,
  1 / CASE WHEN EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgrelid='public.payment_requests'::regclass AND t.tgname='payment_verification_insert_guard' AND t.tgenabled='O') THEN 1 ELSE 0 END AS payment_insert_guard_enabled,
  1 / CASE WHEN EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgrelid='public.payment_requests'::regclass AND t.tgname='payment_verified_guard' AND t.tgenabled='O') THEN 1 ELSE 0 END AS payment_approval_guard_enabled,
  1 / CASE WHEN (SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN ('public.account_devices'::regclass,'public.security_alerts'::regclass)) THEN 1 ELSE 0 END AS private_security_data_has_rls;