CREATE TABLE public.account_devices (
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 device_id uuid NOT NULL,
 label text NOT NULL,
 first_seen timestamptz NOT NULL DEFAULT now(),
 last_seen timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id, device_id)
);
GRANT SELECT ON public.account_devices TO authenticated;
GRANT ALL ON public.account_devices TO service_role;
ALTER TABLE public.account_devices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or admin devices" ON public.account_devices FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE TABLE public.security_alerts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK (kind IN ('concurrent_devices','new_admin_device')),
 message text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 acknowledged_at timestamptz
);
GRANT SELECT ON public.security_alerts TO authenticated;
GRANT ALL ON public.security_alerts TO service_role;
ALTER TABLE public.security_alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or admin alerts" ON public.security_alerts FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE INDEX security_alerts_user_time ON public.security_alerts(user_id, created_at DESC);
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
 AND (_role <> 'admin' OR _user_id IS DISTINCT FROM auth.uid() OR NOT EXISTS (SELECT 1 FROM auth.mfa_factors f WHERE f.user_id = _user_id AND f.status = 'verified') OR coalesce(auth.jwt()->>'aal','aal1') = 'aal2');
$$;
CREATE OR REPLACE FUNCTION public.record_device_activity(_device_id uuid, _label text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE active_count integer; known boolean; had_device boolean; admin_account boolean; previous_seen timestamptz;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid()) THEN RETURN 0; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
 SELECT last_seen INTO previous_seen FROM public.account_devices WHERE user_id = auth.uid() AND device_id = _device_id;
 known := FOUND;
 IF known AND previous_seen > now() - interval '45 seconds' THEN
   SELECT count(*) INTO active_count FROM public.account_devices WHERE user_id = auth.uid() AND last_seen > now() - interval '5 minutes'; RETURN active_count;
 END IF;
 SELECT EXISTS(SELECT 1 FROM public.account_devices WHERE user_id = auth.uid()) INTO had_device;
 SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin') INTO admin_account;
 INSERT INTO public.account_devices(user_id,device_id,label) VALUES(auth.uid(),_device_id,left(_label,80)) ON CONFLICT(user_id,device_id) DO UPDATE SET last_seen=now(), label=excluded.label;
 DELETE FROM public.account_devices WHERE user_id=auth.uid() AND last_seen < now() - interval '90 days';
 IF admin_account AND NOT known AND had_device THEN
  INSERT INTO public.security_alerts(user_id,kind,message) VALUES(auth.uid(),'new_admin_device','Nouvelle connexion administrateur : ' || left(_label,80));
  INSERT INTO public.audit_logs(actor_id,action,details) VALUES(auth.uid(),'suspicious_admin_device',jsonb_build_object('device',left(_label,80)));
 END IF;
 SELECT count(*) INTO active_count FROM public.account_devices WHERE user_id=auth.uid() AND last_seen > now() - interval '5 minutes';
 IF active_count >= 3 AND NOT EXISTS(SELECT 1 FROM public.security_alerts WHERE user_id=auth.uid() AND kind='concurrent_devices' AND created_at > now() - interval '30 minutes') THEN
  INSERT INTO public.security_alerts(user_id,kind,message) VALUES(auth.uid(),'concurrent_devices',active_count || ' navigateurs actifs simultanément. Vérifiez vos connexions.');
  INSERT INTO public.audit_logs(actor_id,action,details) VALUES(auth.uid(),'suspicious_account_sharing',jsonb_build_object('devices',active_count));
 END IF;
 RETURN active_count;
END $$;
REVOKE ALL ON FUNCTION public.record_device_activity(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_device_activity(uuid,text) TO authenticated;
CREATE FUNCTION public.acknowledge_security_alert(_id uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ UPDATE public.security_alerts SET acknowledged_at=now() WHERE id=_id AND (user_id=auth.uid() OR public.has_role(auth.uid(),'admin')); $$;
REVOKE ALL ON FUNCTION public.acknowledge_security_alert(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.acknowledge_security_alert(uuid) TO authenticated;
ALTER TABLE public.payment_requests ADD COLUMN verified_reference text, ADD COLUMN suspicious_reason text, ADD COLUMN verified_by uuid;
CREATE UNIQUE INDEX payment_unique_verified_reference ON public.payment_requests(verified_reference) WHERE verified_reference IS NOT NULL;
CREATE FUNCTION public.guard_verified_payment() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF NEW.status='approved' AND OLD.status IS DISTINCT FROM NEW.status AND (NEW.verified_reference IS NULL OR NEW.verified_by IS NULL OR NEW.screenshot_path IS NULL) THEN RAISE EXCEPTION 'Vérifiez la transaction dans Wave et renseignez sa référence avant de confirmer.'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER payment_verified_guard BEFORE UPDATE ON public.payment_requests FOR EACH ROW EXECUTE FUNCTION public.guard_verified_payment();
CREATE FUNCTION public.verify_wave_payment(_id uuid,_reference text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ref text; r public.payment_requests;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Réservé aux administrateurs'; END IF;
 ref := upper(regexp_replace(trim(_reference),'[[:space:]]','','g'));
 IF ref !~ '^[A-Z0-9-]{6,80}$' THEN RAISE EXCEPTION 'Saisissez une référence Wave valide (6 à 80 caractères).'; END IF;
 SELECT * INTO r FROM public.payment_requests WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR r.status <> 'pending' THEN RAISE EXCEPTION 'Demande introuvable ou déjà traitée'; END IF;
 UPDATE public.payment_requests SET verified_reference=ref,verified_by=auth.uid() WHERE id=_id;
 INSERT INTO public.audit_logs(actor_id,action,target_id,details) VALUES(auth.uid(),'payment_wave_verified',_id,jsonb_build_object('reference',ref,'reported',r.suspicious_reason IS NOT NULL));
 PERFORM public.review_payment(_id,true);
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'Cette référence Wave a déjà été utilisée. Ne confirmez pas ce paiement.';
END $$;
REVOKE ALL ON FUNCTION public.verify_wave_payment(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.verify_wave_payment(uuid,text) TO authenticated;
CREATE FUNCTION public.report_suspicious_payment(_id uuid,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Réservé aux administrateurs'; END IF;
 IF length(trim(_reason)) < 5 OR length(_reason) > 500 THEN RAISE EXCEPTION 'Précisez la raison (5 à 500 caractères).'; END IF;
 UPDATE public.payment_requests SET suspicious_reason=trim(_reason) WHERE id=_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Demande introuvable'; END IF;
 INSERT INTO public.audit_logs(actor_id,action,target_id,details) VALUES(auth.uid(),'suspicious_payment',_id,jsonb_build_object('reason',trim(_reason)));
END $$;
REVOKE ALL ON FUNCTION public.report_suspicious_payment(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.report_suspicious_payment(uuid,text) TO authenticated;