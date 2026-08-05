-- 1. Culture blocks
CREATE TABLE public.entity_culture_blocks (
  culture text PRIMARY KEY,
  label text NOT NULL,
  block_start bigint NOT NULL,
  block_end bigint NOT NULL,
  sort_order integer NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT entity_culture_blocks_range_valid CHECK (block_end > block_start),
  CONSTRAINT entity_culture_blocks_eight_digit CHECK (block_start >= 10000000 AND block_end <= 99999999)
);

GRANT SELECT ON public.entity_culture_blocks TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.entity_culture_blocks TO authenticated;
GRANT SELECT ON public.entity_culture_blocks TO anon;
GRANT ALL ON public.entity_culture_blocks TO service_role;

ALTER TABLE public.entity_culture_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "culture blocks are publicly readable"
  ON public.entity_culture_blocks FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "staff manage culture blocks"
  ON public.entity_culture_blocks FOR ALL TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE TRIGGER entity_culture_blocks_updated_at
  BEFORE UPDATE ON public.entity_culture_blocks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.entity_culture_blocks (culture, label, block_start, block_end, sort_order) VALUES
  ('primordial', 'Primordials', 10000001, 10000099, 1),
  ('dreamtime',  'Australian Dreamtime', 10000100, 10000999, 2),
  ('hellenic',   'Hellenic', 10001000, 10009999, 3);

-- 2. Continuity number on the register
ALTER TABLE public.entity_register ADD COLUMN entity_number bigint;

WITH numbered AS (
  SELECT id, 10001000 + (row_number() OVER (ORDER BY sort_order, entity_code)) - 1 AS n
  FROM public.entity_register
  WHERE culture = 'hellenic'
)
UPDATE public.entity_register e SET entity_number = numbered.n
FROM numbered WHERE numbered.id = e.id;

WITH fallback AS (
  SELECT id, 10090000 + (row_number() OVER (ORDER BY entity_code)) - 1 AS n
  FROM public.entity_register WHERE entity_number IS NULL
)
UPDATE public.entity_register e SET entity_number = fallback.n
FROM fallback WHERE fallback.id = e.id;

ALTER TABLE public.entity_register ALTER COLUMN entity_number SET NOT NULL;
ALTER TABLE public.entity_register ADD CONSTRAINT entity_register_entity_number_key UNIQUE (entity_number);
ALTER TABLE public.entity_register ADD CONSTRAINT entity_register_entity_number_eight_digit
  CHECK (entity_number BETWEEN 10000000 AND 99999999);

-- 3. Held state
ALTER TABLE public.entity_register ADD CONSTRAINT entity_register_status_valid
  CHECK (status IN ('active', 'dormant', 'held'));

CREATE INDEX entity_register_culture_status_order_idx
  ON public.entity_register (culture, status, sort_order);

-- 4. Number allocation
CREATE OR REPLACE FUNCTION public.allocate_entity_number(_culture text)
RETURNS bigint
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _start bigint;
  _end bigint;
  _next bigint;
BEGIN
  SELECT block_start, block_end INTO _start, _end
  FROM public.entity_culture_blocks WHERE culture = _culture;

  IF _start IS NULL THEN
    SELECT COALESCE(MAX(block_end), 10009999) + 1 INTO _start
    FROM public.entity_culture_blocks;
    _end := _start + 9999;
    INSERT INTO public.entity_culture_blocks (culture, label, block_start, block_end, sort_order)
    VALUES (_culture, initcap(_culture), _start, _end, 100);
  END IF;

  SELECT COALESCE(MAX(entity_number) + 1, _start) INTO _next
  FROM public.entity_register
  WHERE entity_number BETWEEN _start AND _end;

  IF _next > _end THEN
    RAISE EXCEPTION 'Continuity block for culture % is exhausted', _culture;
  END IF;

  RETURN _next;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.allocate_entity_number(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.allocate_entity_number(text) TO service_role;

-- 5. Staff access to the register
GRANT SELECT, INSERT, UPDATE, DELETE ON public.entity_register TO authenticated;
GRANT ALL ON public.entity_register TO service_role;

CREATE POLICY "staff read every entity"
  ON public.entity_register FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

CREATE POLICY "staff write entities"
  ON public.entity_register FOR INSERT TO authenticated
  WITH CHECK (public.is_staff(auth.uid()));

CREATE POLICY "staff update entities"
  ON public.entity_register FOR UPDATE TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- 6. Release waves
CREATE TABLE public.entity_release_waves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  culture text NOT NULL,
  tier text,
  target_status text NOT NULL DEFAULT 'active',
  release_at timestamptz NOT NULL DEFAULT now(),
  released_at timestamptz,
  released_count integer NOT NULL DEFAULT 0,
  cancelled_at timestamptz,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT entity_release_waves_target_valid CHECK (target_status IN ('active', 'dormant', 'held'))
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.entity_release_waves TO authenticated;
GRANT ALL ON public.entity_release_waves TO service_role;

ALTER TABLE public.entity_release_waves ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff manage release waves"
  ON public.entity_release_waves FOR ALL TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE INDEX entity_release_waves_pending_idx
  ON public.entity_release_waves (release_at)
  WHERE released_at IS NULL AND cancelled_at IS NULL;

CREATE TRIGGER entity_release_waves_updated_at
  BEFORE UPDATE ON public.entity_release_waves
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();