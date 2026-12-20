# Private project deposit contract (fictional fixture only)

This experimental file requires the local readiness marker, the two confirmed fictional accounts, and the pinned fictional owner. Do not apply it to a hosted project or add it to automated migrations. It does not alter project publication, roles, Storage, or certificates.

The database assigns a UUID, author from the authenticated fixture session, and server timestamps. Registration and revision request IDs support ordinary retries. A revision appends metadata; repeated requests keep the existing row and stale versions must be reread. The API reads only deposits belonging to the authenticated author, with no special owner read of another account's content. There are no public links, file bytes, hashes, group ownership, PDF receipts or legal IP claims.

Run: `node tests/dot-private-project-deposits.mjs [checkout]` (with pinned PGlite 0.3.14 available). Passing this embedded test is not evidence of hosted Auth, Storage, or publication.
