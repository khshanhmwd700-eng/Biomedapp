# biomedapp_test only: proposed hosted integration

Do not apply to production or to a copy/laptop fixture. This is not an automatic migration, and it intentionally cannot run without the two independently verified fictional Auth UUIDs. Never commit the filled copy, credentials, or private rows. A marker set by SQL does not identify the hosted project.

1. In an authenticated Supabase Dashboard, verify the project is biomedapp_test and the project ref ends in `rmbdcngpkpytlkegwnpr`. Verify that the only accounts are the existing confirmed fictional owner and student; keep the original Auth IDs.
2. In the verified SQL editor, run the read-only `preflight.sql` after binding those two distinct fictional UUIDs **only locally**. All reported booleans must be true. Any mismatch or missing column aborts activation; do not recreate accounts or weaken owner guards or RLS.
3. Verify the hosted trigger/canonical owner against the direct project identity and apply only the reviewed `biomedapp_test_records.sql` in that same project, with the two fictional bindings. Re-running an already completed install is not appropriate. Keep the source unbound. No production database or service credentials.
4. Test from the owner-private preview page. With the fictional student use a fresh fictional title, verify the appended revision by rereading, then verify the fictional owner cannot see the student's private records. For the test owner, issue an acknowledgement to the pinned fictional student, verify its status with the returned sequence, and revoke it. No operations against real projects/files. The screen must remain locked if the authenticated server capability marker is absent or incorrect.

This only implements a metadata-only private deposit/version exercise and a manual fictional acknowledgement/revocation exercise. It does not implement file storage/fingerprints, evidence of training completion, PDFs or professional certificates/ownership rights. A local fixture result is not an end-to-end hosted test.

Embedded contract: with pinned PGlite 0.3.14 accessible to Node, run `node tests/dot-hosted-project-contract.mjs` and `node tests/dot-hosted-acknowledgement-contract.mjs`. The tests replace nulls only inside disposable fixture memory with their own invented stable IDs, not backend identifiers.
