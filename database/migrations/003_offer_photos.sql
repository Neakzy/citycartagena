-- Foto propia de cada oferta (la sube el vendedor)
CREATE TABLE experience_photos (
  experience_id integer PRIMARY KEY REFERENCES experiences(id) ON DELETE CASCADE,
  mime          text NOT NULL,
  data          bytea NOT NULL,
  updated_at    text NOT NULL DEFAULT cc_iso_now()
);
ALTER TABLE experience_photos ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE experience_photos FROM anon, authenticated;
  END IF;
END $$;
