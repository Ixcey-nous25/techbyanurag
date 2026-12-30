/*
# Create notes table for browser-published study notes

1. New Tables
- `notes`: cybersecurity study notes written through the in-browser editor.
  - `id` (uuid, primary key, auto-generated)
  - `slug` (text, unique, required): URL identifier used by the note pages (e.g. `idor-hunting-checklist`)
  - `title` (text, required): note headline
  - `description` (text, required): one-line summary shown on the notes index
  - `body` (text, required): full markdown content of the note
  - `tags` (text[], default empty): topic tags shown as chips
  - `difficulty` (text, required, default 'intermediate'): one of beginner / intermediate / advanced
  - `published` (boolean, default true): whether the note is visible on the site
  - `created_at` (timestamp, default now): when the note was written

2. Security
- Enable Row Level Security on `notes`.
- Grant SELECT to `anon` and `authenticated`: notes are intentionally public portfolio content.
- Allow INSERT/UPDATE/DELETE to `anon` and `authenticated` because this single-author
  portfolio site has no sign-in screen — the author writes notes directly in the browser.
  (Documented intentional public-write table per single-tenant no-auth pattern.)

3. Notes
- `slug` has a unique constraint so each note gets exactly one page and re-publishing
  the same slug updates the existing note instead of duplicating it.
- A lowercase-slug check keeps URLs clean and consistent.
*/

CREATE TABLE IF NOT EXISTS notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug = lower(slug) AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text NOT NULL,
  description text NOT NULL,
  body text NOT NULL,
  tags text[] NOT NULL DEFAULT '{}',
  difficulty text NOT NULL DEFAULT 'intermediate' CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE notes ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON notes TO anon, authenticated;

DROP POLICY IF EXISTS "notes_select" ON notes;
CREATE POLICY "notes_select"
ON notes FOR SELECT
TO anon, authenticated
USING (published = true);

DROP POLICY IF EXISTS "notes_insert" ON notes;
CREATE POLICY "notes_insert"
ON notes FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "notes_update" ON notes;
CREATE POLICY "notes_update"
ON notes FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "notes_delete" ON notes;
CREATE POLICY "notes_delete"
ON notes FOR DELETE
TO anon, authenticated
USING (true);
