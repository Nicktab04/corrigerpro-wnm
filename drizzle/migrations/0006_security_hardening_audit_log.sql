CREATE UNIQUE INDEX IF NOT EXISTS profiles_gmail_unique ON public.profiles (lower(gmail));

CREATE OR REPLACE FUNCTION public.force_profile_gmail() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e text; BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(),'admin') THEN
    SELECT email INTO e FROM auth.users WHERE id = NEW.id;
    IF e IS NOT NULL THEN NEW.gmail := lower(e); END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER profiles_force_gmail BEFORE INSERT OR UPDATE OF gmail ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.force_profile_gmail();

CREATE OR REPLACE FUNCTION public.snapshot_subscription_duration() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN
  IF NEW.kind = 'subscription' THEN
    SELECT subscription_duration_months, subscription_price INTO NEW.subscription_duration_months, NEW.amount FROM public.app_settings WHERE id = 1;
  ELSE
    NEW.subscription_duration_months := NULL;
    SELECT coalesce(d.price, s.unit_price) INTO NEW.amount FROM public.documents d, public.app_settings s WHERE d.id = NEW.document_id AND s.id = 1;
  END IF;
  NEW.amount := coalesce(NEW.amount, 0);
  RETURN NEW;
END $$;

CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL,
  target_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_created_idx ON public.audit_logs (created_at DESC);
GRANT SELECT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read audit logs" ON public.audit_logs FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.audit_payment_review() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('approved','rejected') THEN
    INSERT INTO public.audit_logs(actor_id, action, target_id, details) VALUES (auth.uid(), 'payment_' || NEW.status::text, NEW.id,
      jsonb_build_object('student', NEW.user_id, 'kind', NEW.kind, 'document', NEW.document_id, 'amount', NEW.amount));
  ELSIF NEW.status IS DISTINCT FROM OLD.status AND NEW.status = 'pending' THEN
    INSERT INTO public.audit_logs(actor_id, action, target_id, details) VALUES (auth.uid(), 'payment_proof_sent', NEW.id, jsonb_build_object('amount', NEW.amount));
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER payment_requests_audit AFTER UPDATE ON public.payment_requests FOR EACH ROW EXECUTE FUNCTION public.audit_payment_review();

CREATE OR REPLACE FUNCTION public.audit_document_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN
  IF TG_OP = 'DELETE' THEN
    INSERT INTO public.audit_logs(actor_id, action, target_id, details) VALUES (auth.uid(), 'document_deleted', OLD.id, jsonb_build_object('title', OLD.title, 'kind', OLD.kind));
    RETURN OLD;
  END IF;
  INSERT INTO public.audit_logs(actor_id, action, target_id, details) VALUES (auth.uid(), 'document_added', NEW.id, jsonb_build_object('title', NEW.title, 'kind', NEW.kind, 'major', NEW.major, 'level', NEW.level));
  RETURN NEW;
END $$;
CREATE TRIGGER documents_audit AFTER INSERT OR DELETE ON public.documents FOR EACH ROW EXECUTE FUNCTION public.audit_document_change();

CREATE OR REPLACE FUNCTION public.audit_plan_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN
  IF NEW.plan IS DISTINCT FROM OLD.plan OR NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.audit_logs(actor_id, action, target_id, details) VALUES (auth.uid(), 'student_access_changed', NEW.id,
      jsonb_build_object('plan', NEW.plan, 'status', NEW.status, 'expires', NEW.subscription_expires_at));
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER profiles_audit AFTER UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.audit_plan_change();

CREATE OR REPLACE FUNCTION public.log_admin_login() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN
    INSERT INTO public.audit_logs(actor_id, action) VALUES (auth.uid(), 'suspicious_admin_access');
    RETURN;
  END IF;
  INSERT INTO public.audit_logs(actor_id, action) VALUES (auth.uid(), 'admin_login');
END $$;
REVOKE ALL ON FUNCTION public.log_admin_login() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_admin_login() TO authenticated;