DROP POLICY IF EXISTS "Admins grant roles" ON public.user_roles;
CREATE POLICY "Admins grant uploader role" ON public.user_roles FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin') AND role = 'uploader');
DROP POLICY IF EXISTS "Admins revoke roles" ON public.user_roles;
CREATE POLICY "Admins revoke uploader role" ON public.user_roles FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin') AND role = 'uploader');