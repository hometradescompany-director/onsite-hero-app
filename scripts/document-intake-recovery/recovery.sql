-- Run with ON_ERROR_STOP; an unexpected success raises a distinct error.
SET ROLE authenticated;
SET request.jwt.claim.role = 'authenticated';
SET request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
DO $$
BEGIN
  BEGIN
    UPDATE public.document_uploads SET status='committed' WHERE id='33333333-3333-3333-3333-333333333333';
    RAISE EXCEPTION 'unexpected unclaimed completion';
  EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
  BEGIN
    UPDATE public.document_uploads SET status='review' WHERE id='55555555-5555-5555-5555-555555555555';
    RAISE EXCEPTION 'unexpected legacy replay';
  EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
  BEGIN
    INSERT INTO public.document_uploads(id,organisation_id,storage_path,status)
    VALUES ('99999999-9999-9999-9999-999999999999','22222222-2222-2222-2222-222222222222','fixture','committed');
    RAISE EXCEPTION 'unexpected precommitted insert';
  EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
END $$;
UPDATE public.document_uploads SET status='failed',
 review_notes='ATLAS_COMMIT_RECOVERY_V1:aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'||chr(10)||'original'
 WHERE id='33333333-3333-3333-3333-333333333333' AND status='review';
UPDATE public.document_uploads SET status='failed',
 review_notes='ATLAS_COMMIT_RECOVERY_V1:bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'||chr(10)
 WHERE id='44444444-4444-4444-4444-444444444444' AND status='review';
DO $$
BEGIN
  BEGIN
    UPDATE public.document_uploads SET status='review',review_notes=null WHERE id='33333333-3333-3333-3333-333333333333';
    RAISE EXCEPTION 'unexpected reopen';
  EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
  BEGIN
    UPDATE public.document_uploads SET status='committed',review_notes='original' WHERE id='33333333-3333-3333-3333-333333333333';
    RAISE EXCEPTION 'unexpected direct completion';
  EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
  BEGIN
    DELETE FROM public.document_uploads WHERE id='33333333-3333-3333-3333-333333333333';
    RAISE EXCEPTION 'unexpected delete';
  EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
  BEGIN
    TRUNCATE public.document_uploads;
    RAISE EXCEPTION 'unexpected truncate';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    DELETE FROM public.document_intake_attempts;
    RAISE EXCEPTION 'unexpected ledger mutation';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.complete_document_intake_attempt('33333333-3333-3333-3333-333333333333','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222',null,null,null,null,null,null);
    RAISE EXCEPTION 'unexpected authenticated completion RPC';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET ROLE service_role;
SET request.jwt.claim.role = 'service_role';
DO $$
BEGIN
  IF (SELECT count(*) FROM public.document_intake_attempts WHERE completed_at IS NULL) <> 2 THEN
    RAISE EXCEPTION 'durable holds not persisted';
  END IF;
  BEGIN
    UPDATE public.document_uploads SET status='committed',review_notes='original' WHERE id='33333333-3333-3333-3333-333333333333';
    RAISE EXCEPTION 'unexpected service direct completion';
  EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
  IF public.complete_document_intake_attempt('33333333-3333-3333-3333-333333333333','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222',null,null,null,null,null,null) THEN
    RAISE EXCEPTION 'wrong attempt accepted';
  END IF;
  IF public.complete_document_intake_attempt('33333333-3333-3333-3333-333333333333','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','99999999-9999-9999-9999-999999999999','22222222-2222-2222-2222-222222222222',null,null,null,null,null,null) THEN
    RAISE EXCEPTION 'wrong actor accepted';
  END IF;
  IF NOT public.complete_document_intake_attempt('33333333-3333-3333-3333-333333333333','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222',null,null,null,null,null,null) THEN
    RAISE EXCEPTION 'valid completion refused';
  END IF;
  IF public.complete_document_intake_attempt('33333333-3333-3333-3333-333333333333','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222',null,null,null,null,null,null) THEN
    RAISE EXCEPTION 'repeat completion accepted';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.document_uploads d JOIN public.document_intake_attempts a ON a.document_id=d.id WHERE d.id='33333333-3333-3333-3333-333333333333' AND d.status='committed' AND d.review_notes='original' AND a.completed_at IS NOT NULL) THEN
    RAISE EXCEPTION 'completion not persisted';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.document_intake_attempts WHERE document_id='44444444-4444-4444-4444-444444444444' AND completed_at IS NULL) THEN
    RAISE EXCEPTION 'unrelated recovery hold lost';
  END IF;
END $$;
RESET ROLE;
SET ROLE authenticated;
SET request.jwt.claim.role='authenticated';
DO $$
BEGIN
  BEGIN
    UPDATE public.document_uploads SET status='review' WHERE id='33333333-3333-3333-3333-333333333333';
    RAISE EXCEPTION 'unexpected completed replay';
  EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
END $$;
SELECT 'PASS: durable claim, forbidden mutation/deletion/truncate/replay, scoped completion and unrelated hold' AS result;
