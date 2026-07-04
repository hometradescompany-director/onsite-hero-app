
-- Extend user_roles with scope + updated_at
ALTER TABLE public.user_roles
  ADD COLUMN IF NOT EXISTS scope_type text,
  ADD COLUMN IF NOT EXISTS scope_id uuid,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Roles metadata
CREATE TABLE IF NOT EXISTS public.roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name public.app_role NOT NULL UNIQUE,
  description text,
  is_system_role boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.roles TO authenticated;
GRANT ALL ON public.roles TO service_role;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "roles readable by staff" ON public.roles FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "roles managed by owner_admin" ON public.roles FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'owner') OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'owner') OR public.has_role(auth.uid(),'admin'));

-- Permissions catalog
CREATE TABLE IF NOT EXISTS public.permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  module text NOT NULL,
  action text NOT NULL,
  description text,
  risk_level text NOT NULL DEFAULT 'low',
  requires_approval boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.permissions TO authenticated;
GRANT ALL ON public.permissions TO service_role;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "permissions readable by staff" ON public.permissions FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "permissions managed by owner_admin" ON public.permissions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'owner') OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'owner') OR public.has_role(auth.uid(),'admin'));

-- Role ↔ Permission mapping
CREATE TABLE IF NOT EXISTS public.role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role public.app_role NOT NULL,
  permission_id uuid NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  conditions_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  requires_approval boolean,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (role, permission_id)
);
GRANT SELECT ON public.role_permissions TO authenticated;
GRANT ALL ON public.role_permissions TO service_role;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "role_permissions readable by staff" ON public.role_permissions FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "role_permissions managed by owner_admin" ON public.role_permissions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'owner') OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'owner') OR public.has_role(auth.uid(),'admin'));

-- Permission check audit log
CREATE TABLE IF NOT EXISTS public.permission_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  actor_type text NOT NULL DEFAULT 'user',
  permission_key text NOT NULL,
  entity_type text,
  entity_id uuid,
  allowed boolean NOT NULL,
  reason text,
  checked_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.permission_checks TO authenticated;
GRANT ALL ON public.permission_checks TO service_role;
ALTER TABLE public.permission_checks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "permission_checks readable owner_admin" ON public.permission_checks FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'owner') OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "permission_checks insert by staff" ON public.permission_checks FOR INSERT TO authenticated
  WITH CHECK (public.is_staff(auth.uid()) OR actor_id = auth.uid());

-- Approval requests
CREATE TABLE IF NOT EXISTS public.approval_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requested_by uuid NOT NULL,
  approver_id uuid,
  permission_key text NOT NULL,
  entity_type text,
  entity_id uuid,
  status text NOT NULL DEFAULT 'pending',
  request_reason text,
  decision_reason text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  requested_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz
);
GRANT SELECT, INSERT, UPDATE ON public.approval_requests TO authenticated;
GRANT ALL ON public.approval_requests TO service_role;
ALTER TABLE public.approval_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "approvals visible requester or admin" ON public.approval_requests FOR SELECT TO authenticated
  USING (requested_by = auth.uid() OR public.has_role(auth.uid(),'owner') OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "approvals insert by staff" ON public.approval_requests FOR INSERT TO authenticated
  WITH CHECK (requested_by = auth.uid() AND public.is_staff(auth.uid()));
CREATE POLICY "approvals update owner_admin" ON public.approval_requests FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'owner') OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'owner') OR public.has_role(auth.uid(),'admin'));

-- Core permission-check function
CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _permission_key text)
RETURNS TABLE(allowed boolean, requires_approval boolean, reason text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE _perm record;
BEGIN
  SELECT p.id, p.requires_approval, p.is_active INTO _perm
    FROM public.permissions p WHERE p.key = _permission_key;
  IF _perm IS NULL THEN
    RETURN QUERY SELECT false, false, 'Unknown permission: '||_permission_key; RETURN;
  END IF;
  IF NOT _perm.is_active THEN
    RETURN QUERY SELECT false, false, 'Permission disabled'; RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role='owner') THEN
    RETURN QUERY SELECT true, false, 'owner override'; RETURN;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.role_permissions rp ON rp.role = ur.role
    WHERE ur.user_id = _user_id AND rp.permission_id = _perm.id
  ) THEN
    RETURN QUERY
      SELECT true,
             COALESCE(bool_or(COALESCE(rp.requires_approval, _perm.requires_approval)), _perm.requires_approval),
             'granted via role'
      FROM public.user_roles ur
      JOIN public.role_permissions rp ON rp.role = ur.role
      WHERE ur.user_id = _user_id AND rp.permission_id = _perm.id;
    RETURN;
  END IF;
  RETURN QUERY SELECT false, false, 'No role grants '||_permission_key;
END $$;

GRANT EXECUTE ON FUNCTION public.has_permission(uuid, text) TO authenticated;

-- Update triggers
DROP TRIGGER IF EXISTS trg_roles_updated_at ON public.roles;
CREATE TRIGGER trg_roles_updated_at BEFORE UPDATE ON public.roles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_permissions_updated_at ON public.permissions;
CREATE TRIGGER trg_permissions_updated_at BEFORE UPDATE ON public.permissions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_role_permissions_updated_at ON public.role_permissions;
CREATE TRIGGER trg_role_permissions_updated_at BEFORE UPDATE ON public.role_permissions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_user_roles_updated_at ON public.user_roles;
CREATE TRIGGER trg_user_roles_updated_at BEFORE UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Seed role metadata
INSERT INTO public.roles (name, description) VALUES
  ('owner',      'Business owner. Full access; final approver for high-impact actions.'),
  ('admin',      'System administrator. Manages operational permissions.'),
  ('office',     'Office staff. Quoting, invoicing, scheduling.'),
  ('estimator',  'Prepares quotes and pricing.'),
  ('installer',  'Field worker with assigned-job access.'),
  ('apprentice', 'Learning role with restricted write access.'),
  ('tradie',     'Legacy trade staff role.'),
  ('customer',   'Customer portal user.'),
  ('supplier',   'External supplier portal user.'),
  ('ai_agent',   'AI assistant actor. Least-privilege, approval-gated writes.')
ON CONFLICT (name) DO NOTHING;

-- Seed permission catalog
INSERT INTO public.permissions (key, module, action, description, risk_level, requires_approval) VALUES
  ('customer.create',           'customers','create','Create a customer record','low',false),
  ('customer.read',             'customers','read','View customer records','low',false),
  ('customer.update',           'customers','update','Edit a customer record','low',false),
  ('customer.archive',          'customers','archive','Archive a customer','high',true),
  ('property.create',           'properties','create','Create a property','low',false),
  ('property.link_customer',    'properties','link','Link a property to a customer','low',false),
  ('quote.create',              'quotes','create','Create a quote','low',false),
  ('quote.update',              'quotes','update','Edit a quote','low',false),
  ('quote.send',                'quotes','send','Send quote to customer','high',true),
  ('quote.approve_discount',    'quotes','approve','Approve discount below margin','high',true),
  ('invoice.create',            'invoices','create','Create an invoice','medium',false),
  ('invoice.send',              'invoices','send','Send invoice to customer','high',true),
  ('job.schedule',              'jobs','schedule','Schedule a job','low',false),
  ('job.complete',              'jobs','complete','Mark job complete','medium',false),
  ('material.update_cost',      'materials','update','Change material cost','high',true),
  ('assembly.update',           'assemblies','update','Change an assembly','medium',false),
  ('sop.update',                'sops','update','Change an SOP','high',true),
  ('system.view_events',        'system','read','View system events','low',false),
  ('permission.manage',         'system','manage','Manage roles and permissions','critical',false),
  ('ai_agent.suggest',          'ai_agents','suggest','AI may suggest actions','low',false),
  ('ai_agent.execute',          'ai_agents','execute','AI may execute write actions','critical',true)
ON CONFLICT (key) DO NOTHING;

-- Seed role → permission defaults
-- admin: all except owner-only
INSERT INTO public.role_permissions (role, permission_id)
SELECT 'admin'::app_role, id FROM public.permissions
ON CONFLICT DO NOTHING;

-- office: customers, properties, quotes (draft), invoices (draft), jobs, system read
INSERT INTO public.role_permissions (role, permission_id)
SELECT 'office'::app_role, id FROM public.permissions
WHERE key IN ('customer.create','customer.read','customer.update',
              'property.create','property.link_customer',
              'quote.create','quote.update','quote.send',
              'invoice.create','invoice.send',
              'job.schedule','job.complete','system.view_events')
ON CONFLICT DO NOTHING;

-- estimator: quotes + materials + assemblies read/update
INSERT INTO public.role_permissions (role, permission_id)
SELECT 'estimator'::app_role, id FROM public.permissions
WHERE key IN ('customer.read','property.create','property.link_customer',
              'quote.create','quote.update','quote.send',
              'assembly.update')
ON CONFLICT DO NOTHING;

-- installer: assigned jobs + photos
INSERT INTO public.role_permissions (role, permission_id)
SELECT 'installer'::app_role, id FROM public.permissions
WHERE key IN ('customer.read','job.schedule','job.complete')
ON CONFLICT DO NOTHING;

-- apprentice: read + limited job actions
INSERT INTO public.role_permissions (role, permission_id)
SELECT 'apprentice'::app_role, id FROM public.permissions
WHERE key IN ('customer.read','job.schedule')
ON CONFLICT DO NOTHING;

-- customer: own records only (enforced by RLS elsewhere)
INSERT INTO public.role_permissions (role, permission_id)
SELECT 'customer'::app_role, id FROM public.permissions
WHERE key IN ('customer.read')
ON CONFLICT DO NOTHING;

-- supplier: supplier-facing (placeholder)
INSERT INTO public.role_permissions (role, permission_id)
SELECT 'supplier'::app_role, id FROM public.permissions
WHERE key IN ('customer.read')
ON CONFLICT DO NOTHING;

-- ai_agent: suggest by default, execute requires approval
INSERT INTO public.role_permissions (role, permission_id, requires_approval)
SELECT 'ai_agent'::app_role, id, true FROM public.permissions
WHERE key IN ('ai_agent.suggest','ai_agent.execute','quote.update','invoice.create')
ON CONFLICT DO NOTHING;
