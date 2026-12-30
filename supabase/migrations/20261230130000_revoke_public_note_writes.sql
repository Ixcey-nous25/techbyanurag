REVOKE ALL ON TABLE public.notes FROM anon, authenticated;
GRANT SELECT ON TABLE public.notes TO anon, authenticated;

DROP POLICY IF EXISTS "notes_insert" ON public.notes;
DROP POLICY IF EXISTS "notes_update" ON public.notes;
DROP POLICY IF EXISTS "notes_delete" ON public.notes;
