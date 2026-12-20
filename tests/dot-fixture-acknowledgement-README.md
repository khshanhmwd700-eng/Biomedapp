# Optional central acknowledgement ledger (fixture only)

This is a private, fictional prototype, not a certification service or a project ownership receipt. Apply explicitly only on an isolated, ready synthetic instance. It is separate from the seven normal migrations, requires exactly two confirmed fixture accounts and a readiness marker, preserves existing RLS and owner checks, and is not wired to the BIOMEDAPP UI.

- The canonical fictional owner manually grants one generic acknowledgement to the confirmed active fictional recipient, with a private reason and a server-generated UUID. It does not use claimed authorship, grades, private material, or public projects for eligibility.
- A public exact UUID lookup returns only kind and active/revoked status (or unknown); there is no listing or public table access. The internal reason and identity are available only through an explicit canonical-owner read, not via anonymous verification.
- Revocation is one-way. Repeat calls retain the first issue/revoke reasons and timestamps; a revoked record cannot be made active by a retry. There is no reissue/expiry or automatic eligibility in this prototype.
- No database/application release, accreditation, identity proof, patent or ownership assertion. Before any hosted use, reinforce per-use issuer policy, evidence/recipient provenance, disclosure/consent, availability/timeout, and server/no-store response handling. Do not return cached active status after revocation. No live Supabase/PostgREST or externally authenticated run was conducted.

Reproducible embedded test with pinned `@electric-sql/pglite@0.3.14`: `node tests/dot-fixture-acknowledgement.mjs <checkout> [candidate.sql]`. It applies the checked-in synthetic bootstrap, seven real numbered migrations, and the separate candidate SQL in fresh PGlite. No network and no real data. The public lookup results are tested, not a hosted public page.
