-- 1. Photo capture: installer / office / estimator were never granted job.upload_photo
INSERT INTO public.role_permissions (role, permission_id)
SELECT r.role::app_role, p.id
FROM (VALUES ('installer'), ('office'), ('estimator')) AS r(role)
CROSS JOIN public.permissions p
WHERE p.key = 'job.upload_photo'
ON CONFLICT (role, permission_id) DO NOTHING;

-- 2. Recording a customer payment is not the same act as sending an invoice.
INSERT INTO public.permissions (key, module, action, description, risk_level, requires_approval)
VALUES ('invoice.record_payment', 'invoices', 'record_payment', 'Record a customer payment against an invoice', 'medium', false)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role, permission_id)
SELECT r.role::app_role, p.id
FROM (VALUES ('admin'), ('owner'), ('office')) AS r(role)
CROSS JOIN public.permissions p
WHERE p.key = 'invoice.record_payment'
ON CONFLICT (role, permission_id) DO NOTHING;

-- 3. Approval-gating quote.send / invoice.send for the staff whose job it is
--    blocked the act entirely. Keep the gate on the permission (AI agents,
--    future junior roles) but clear it for the roles that own the action.
UPDATE public.role_permissions rp
SET requires_approval = false
FROM public.permissions p
WHERE rp.permission_id = p.id
  AND p.key IN ('quote.send', 'invoice.send')
  AND rp.role IN ('admin'::app_role, 'office'::app_role, 'estimator'::app_role);