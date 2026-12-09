CREATE TABLE public.projection_scenarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, DELETE ON public.projection_scenarios TO authenticated;
GRANT ALL ON public.projection_scenarios TO service_role;

ALTER TABLE public.projection_scenarios ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in team can view projection scenarios"
ON public.projection_scenarios
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Signed-in team can save projection scenarios"
ON public.projection_scenarios
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Creators can delete their projection scenarios"
ON public.projection_scenarios
FOR DELETE
TO authenticated
USING (auth.uid() = created_by);