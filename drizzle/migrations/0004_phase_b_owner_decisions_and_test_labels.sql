CREATE TABLE public.audit_test_labels (audit_id bigint PRIMARY KEY REFERENCES public.audit_log(id), test_run text NOT NULL, label text NOT NULL DEFAULT 'TEST ACTIVITY — NOT A BUSINESS TRANSACTION');
GRANT SELECT ON public.audit_test_labels TO authenticated;
GRANT ALL ON public.audit_test_labels TO service_role;
ALTER TABLE public.audit_test_labels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads test labels" ON public.audit_test_labels FOR SELECT TO authenticated USING (public.is_active_session() AND public.is_owner());
CREATE TRIGGER audit_test_labels_immutable BEFORE UPDATE OR DELETE ON public.audit_test_labels FOR EACH ROW EXECUTE FUNCTION public.audit_log_immutable();
INSERT INTO public.audit_test_labels (audit_id,test_run) SELECT id,'QB Phase B ledger verification — 2026-11-07' FROM public.audit_log WHERE id BETWEEN 81 AND 113;
DO $patch$
DECLARE f text; sig text;
BEGIN
FOREACH sig IN ARRAY ARRAY['public.create_supplier(jsonb,text[])','public.update_supplier(jsonb,text[])'] LOOP
 f := pg_get_functiondef(sig::regprocedure);
 IF position('if _phone is null then raise exception ''phone_required''; end if;' in f)=0 THEN RAISE EXCEPTION 'Expected phone validation missing'; END IF;
 f := replace(f,'if _phone is null then raise exception ''phone_required''; end if;', '_phone := coalesce(_phone, '''');');
 f := replace(f,'if length(regexp_replace(_phone,', 'if _phone <> '''' and length(regexp_replace(_phone,');
 EXECUTE f;
END LOOP;
FOREACH sig IN ARRAY ARRAY['public.correct_purchase(uuid,uuid,jsonb,text)','public.correct_payment(uuid,uuid,jsonb,text)','public.correct_return(uuid,uuid,jsonb,text)'] LOOP
 f := pg_get_functiondef(sig::regprocedure);
 f := replace(f,'if _correction_id is null then', 'if public.dd_text(_reason,500) is null then raise exception ''reason_required''; end if; if _correction_id is null then');
 EXECUTE f;
END LOOP;
f := pg_get_functiondef('public.dd_purchase_dup_checks(uuid,date,text,jsonb,uuid)'::regprocedure);
f := replace(f,'p.effective_date = _d and p.status', '(p.effective_date = _d or (public.dd_text(_ref,80) is not null and public.dd_norm(p.invoice_ref) = public.dd_norm(_ref))) and p.status');
f := replace(f,'select p.id, p.invoice_ref,', 'select p.id, p.effective_date, p.invoice_ref,');
f := replace(f,'where c.total = _total or c.pairs = _pairs', 'where (c.effective_date = _d and (c.total = _total or c.pairs = _pairs))');
EXECUTE f;
END $patch$;
CREATE OR REPLACE FUNCTION public.require_financial_correction_reason() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF public.dd_text(NEW.reason,500) IS NULL THEN RAISE EXCEPTION 'reason_required'; END IF; RETURN NEW; END $$;
CREATE TRIGGER financial_correction_reason BEFORE INSERT ON public.corrections FOR EACH ROW EXECUTE FUNCTION public.require_financial_correction_reason();