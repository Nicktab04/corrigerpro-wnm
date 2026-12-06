CREATE OR REPLACE FUNCTION public.guard_verified_payment() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF TG_OP = 'INSERT' THEN
  NEW.verified_reference := NULL; NEW.verified_by := NULL; NEW.suspicious_reason := NULL;
  RETURN NEW;
 END IF;
 IF (NEW.verified_reference IS DISTINCT FROM OLD.verified_reference OR NEW.verified_by IS DISTINCT FROM OLD.verified_by OR NEW.suspicious_reason IS DISTINCT FROM OLD.suspicious_reason) AND NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Seul un administrateur peut vérifier ou signaler un paiement.'; END IF;
 IF NEW.status='approved' AND OLD.status IS DISTINCT FROM NEW.status AND (NEW.verified_reference IS NULL OR NEW.verified_by IS NULL OR NEW.screenshot_path IS NULL) THEN RAISE EXCEPTION 'Vérifiez la transaction dans Wave et renseignez sa référence avant de confirmer.'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER payment_verification_insert_guard BEFORE INSERT ON public.payment_requests FOR EACH ROW EXECUTE FUNCTION public.guard_verified_payment();
CREATE OR REPLACE FUNCTION public.verify_wave_payment(_id uuid,_reference text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ref text; r public.payment_requests;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Réservé aux administrateurs'; END IF;
 ref := upper(regexp_replace(trim(_reference),'[[:space:]]','','g'));
 IF ref IS NULL OR ref !~ '^[A-Z0-9-]{6,80}$' THEN RAISE EXCEPTION 'Saisissez une référence Wave valide (6 à 80 caractères).'; END IF;
 SELECT * INTO r FROM public.payment_requests WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR r.status <> 'pending' THEN RAISE EXCEPTION 'Demande introuvable ou déjà traitée'; END IF;
 UPDATE public.payment_requests SET verified_reference=ref,verified_by=auth.uid() WHERE id=_id;
 INSERT INTO public.audit_logs(actor_id,action,target_id,details) VALUES(auth.uid(),'payment_wave_verified',_id,jsonb_build_object('reference',ref,'reported',r.suspicious_reason IS NOT NULL));
 PERFORM public.review_payment(_id,true);
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'Cette référence Wave a déjà été utilisée. Ne confirmez pas ce paiement.';
END $$;
CREATE OR REPLACE FUNCTION public.report_suspicious_payment(_id uuid,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Réservé aux administrateurs'; END IF;
 IF _reason IS NULL OR length(trim(_reason)) < 5 OR length(_reason) > 500 THEN RAISE EXCEPTION 'Précisez la raison (5 à 500 caractères).'; END IF;
 UPDATE public.payment_requests SET suspicious_reason=trim(_reason) WHERE id=_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Demande introuvable'; END IF;
 INSERT INTO public.audit_logs(actor_id,action,target_id,details) VALUES(auth.uid(),'suspicious_payment',_id,jsonb_build_object('reason',trim(_reason)));
END $$;
CREATE OR REPLACE FUNCTION public.submit_payment_proof(_id uuid,_path text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF auth.uid() IS NULL OR _path IS NULL OR split_part(_path,'/',1) <> auth.uid()::text OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='payment-proofs' AND name=_path) THEN RAISE EXCEPTION 'Capture invalide ou introuvable'; END IF;
 UPDATE public.payment_requests SET screenshot_path=_path,status='pending',updated_at=now() WHERE id=_id AND user_id=auth.uid() AND status IN ('awaiting_proof','pending','rejected');
 IF NOT FOUND THEN RAISE EXCEPTION 'Demande introuvable'; END IF;
END $$;
CREATE OR REPLACE FUNCTION public.record_device_activity(_device_id uuid,_label text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE active_count integer; known boolean; had_device boolean; admin_account boolean; previous_seen timestamptz; stored_count integer;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid()) THEN RETURN 0; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 SELECT last_seen INTO previous_seen FROM public.account_devices WHERE user_id=auth.uid() AND device_id=_device_id; known := FOUND;
 IF known AND previous_seen > now()-interval '45 seconds' THEN SELECT count(*) INTO active_count FROM public.account_devices WHERE user_id=auth.uid() AND last_seen > now()-interval '5 minutes'; RETURN active_count; END IF;
 DELETE FROM public.account_devices WHERE user_id=auth.uid() AND last_seen < now()-interval '90 days';
 SELECT count(*) INTO stored_count FROM public.account_devices WHERE user_id=auth.uid(); had_device := stored_count > 0;
 IF NOT known AND stored_count >= 20 THEN RAISE EXCEPTION 'Trop de nouveaux navigateurs enregistrés pour ce compte. Contactez votre administrateur.'; END IF;
 SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='admin') INTO admin_account;
 INSERT INTO public.account_devices(user_id,device_id,label) VALUES(auth.uid(),_device_id,left(_label,80)) ON CONFLICT(user_id,device_id) DO UPDATE SET last_seen=now(),label=excluded.label;
 IF admin_account AND NOT known AND had_device AND NOT EXISTS(SELECT 1 FROM public.security_alerts WHERE user_id=auth.uid() AND kind='new_admin_device' AND created_at > now()-interval '30 minutes') THEN
  INSERT INTO public.security_alerts(user_id,kind,message) VALUES(auth.uid(),'new_admin_device','Nouvelle connexion administrateur : ' || left(_label,80));
  INSERT INTO public.audit_logs(actor_id,action,details) VALUES(auth.uid(),'suspicious_admin_device',jsonb_build_object('device',left(_label,80)));
 END IF;
 SELECT count(*) INTO active_count FROM public.account_devices WHERE user_id=auth.uid() AND last_seen > now()-interval '5 minutes';
 IF active_count >= 3 AND NOT EXISTS(SELECT 1 FROM public.security_alerts WHERE user_id=auth.uid() AND kind='concurrent_devices' AND created_at > now()-interval '30 minutes') THEN
  INSERT INTO public.security_alerts(user_id,kind,message) VALUES(auth.uid(),'concurrent_devices',active_count || ' navigateurs actifs simultanément. Vérifiez vos connexions.');
  INSERT INTO public.audit_logs(actor_id,action,details) VALUES(auth.uid(),'suspicious_account_sharing',jsonb_build_object('devices',active_count));
 END IF;
 RETURN active_count;
END $$;