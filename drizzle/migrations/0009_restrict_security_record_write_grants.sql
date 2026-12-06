REVOKE ALL ON public.account_devices, public.security_alerts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.account_devices, public.security_alerts TO authenticated;
GRANT ALL ON public.account_devices, public.security_alerts TO service_role;