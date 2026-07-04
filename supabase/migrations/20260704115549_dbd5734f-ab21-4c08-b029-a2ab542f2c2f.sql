INSERT INTO public.permissions (key, module, action, description, risk_level, requires_approval)
VALUES ('job.upload_photo', 'jobs', 'upload_photo', 'Upload before/after job photos', 'low', false)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role, permission_id)
SELECT r.role::app_role, p.id
FROM (VALUES ('admin'), ('owner'), ('tradie'), ('apprentice')) AS r(role)
CROSS JOIN public.permissions p
WHERE p.key = 'job.upload_photo'
ON CONFLICT (role, permission_id) DO NOTHING;