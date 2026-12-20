# Fictional Atlas science/archive review contract

Run `node tests/dot-science-review-sql.mjs /path/to/repo` with the existing pinned `@electric-sql/pglite@0.3.14` available in Node's dependency resolution path. Without an explicit path, the test looks for the repository one directory above the script. It applies the unchanged league, staging, recovery and access SQL in a fresh in-memory DB.

This is the Atlas archive proposal flow, not the local selected-file science preview. The preview is read-only and never publishes the pack. The Atlas archive launcher is UI-gated to editor, content manager, super admin and owner; staged SQL can also hold an ordinary student's fictional pending submission, which is tested as a SQL contract rather than a student UI promise. A separate test covers editor submission, independent reviewer approval, editor hiding, owner restore and anonymous visibility using the role combination exposed by the current UI.

Role checks use default rights (no grants override), stand-ins for authenticated identities, and fictional rows sewn into an isolated test DB. This does not validate real Auth/JWT, HTTP/PostgREST, private Storage, custom role grants, a deployed baseline, live content, full disaster recovery or actual browser navigation. Nothing is sent to Supabase or published.
