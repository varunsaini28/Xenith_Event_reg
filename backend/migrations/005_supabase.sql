-- Supabase exposes the public schema through its REST API to anyone holding the anon key.
-- Enabling RLS with no policies blocks that. This API connects as the table owner, so it is unaffected.
ALTER TABLE users             ENABLE ROW LEVEL SECURITY;
ALTER TABLE events            ENABLE ROW LEVEL SECURITY;
ALTER TABLE uploads           ENABLE ROW LEVEL SECURITY;
ALTER TABLE registrations     ENABLE ROW LEVEL SECURITY;
ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY;
