# BIOMEDAPP: isolated Supabase test harness

This is a disposable, fictional fixture. It is not a recovered production schema. Do not add real data, URLs, or keys. Each run mutates only the fresh test fixture and assumes a clean fixture. Never point this at a shared or deployed project.

## Embedded PostgreSQL smoke (no Docker)

With repository-pinned `@electric-sql/pglite@0.3.14` installed in the repo's normal Node resolution path or alongside a disposable copy of the harness, run `node tests/dot-supabase-check.mjs offline` from the repository. With script files copied to a separate package, pass the repository as the third argument. The offline runner uses in-memory PostgreSQL, test stand-ins for JWT helpers, actual migration files without modifications, positive workflows and conservative read-only boundary checks. It never opens a network connection.

Run `node tests/dot-supabase-http-guard.mjs` separately, with port 54321 free. It binds a throwaway localhost HTTP stub to prove the driver rejects a remote URL, service credential, unready marker and redirect. This test does not run Supabase.

## Full localhost Supabase integration

1. Start a newly created, dedicated local Supabase project in a separate temporary directory with the official Supabase CLI and Docker. Do not link it to cloud; do not copy a cloud project's env or config. Use stock local HTTP 127.0.0.1:54321 and PostgreSQL 127.0.0.1:54322, or make the disposable project available on those ports. A local-only verification is required; do not port-forward services from another machine.
2. In that project's local Studio, create exactly two confirmed fictional Auth users: `dot-owner@example.invalid` and `dot-student@university.invalid`. Give them unique local-only passwords; keep passwords out of the repo and logs.
3. From the repository, apply only into this fresh scratch database. The fixture refuses existing application tables and requires exactly the two confirmed fictional users. The commands below use the stock local test user; supply its local-only password when prompted. Keep `ON_ERROR_STOP` intact.

```bash
set -e
psql -X -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 -f tests/dot-supabase-legacy.sql
for migration in supabase/migrations/[0-9]*.sql; do
  psql -X -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 -f "$migration"
done
psql -X -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 -c "update public.dot_supabase_fixture_guard set ready=true; notify pgrst, 'reload schema';"
```

4. Supply the **local** non-privileged anon/publishable key as `DOT_SUPABASE_LOCAL_ANON_KEY` and the fictional passwords as `DOT_SUPABASE_OWNER_PASSWORD` and `DOT_SUPABASE_STUDENT_PASSWORD`, without saving them to source control. Run `node tests/dot-supabase-check.mjs http`. The driver rejects non-local origins, redirects, and service keys, and checks the anonymous readiness marker before signing in or writing. No rerun against a used fixture: recreate the disposable project and users first, then repeat.
5. Stop the local project and dispose of the temporary fixture when done.

The synthetic checks do not establish compatibility with the deployed legacy schema or prior policies, actual mail, storage or restoration. Before a release gate, obtain a versioned, redacted schema-only baseline independently of this fixture (tables, columns, indexes, functions, policies, grants, triggers, extension requirements; no rows or secrets). Replay against that baseline on a clean dedicated test runtime and validate app login/profile/roles plus Storage privacy/expiry/revocation, backups and user flows with fictional files only.
