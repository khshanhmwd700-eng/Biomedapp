# Hospital placement: staged server design, not installed

The owner-private preview query `hospital3d.html?layout=1#workshop` enables a separate browser-local workshop layout. It never changes fixed furniture, never sends placements to Supabase, and is not a substitute for role-based writes. The normal hospital route never loads the local layout.

The optional SQL sidecar is not a numbered migration and installs no scene data or role grants. It depends on the actual Phase 3 permission functions (`bio_can('1', …)`, `bio_available('1')`, and `bio_rank()`). A signed-in manager may save a draft; publication also requires the existing publish permission. Server draft and published snapshots are separate and revision guarded.

Before any hosted acceptance, audit and install a trusted version-specific scene manifest of approved anchors in integer millimetres, validate clearances and fixed fixtures against the actual geometry, verify the Phase 3 permission configuration in a dedicated test project, and wire server-only shared actions with explicit publish and audit/recovery coverage. Do not treat a saved local layout as a published draft. Keep the server-backed UI disabled until fictional accounts verify persistence, permission separation and rollback on the actual test service. Do not apply to production.

Tests from the repository root: `node --test tests/dot-hospital-layout-core.test.mjs`, `node tests/dot-hospital-layout-sharing.test.mjs` with pinned PGlite 0.3.14, and `node tests/dot-hospital-layout-browser.cjs` with the existing Playwright/Chromium setup. The SQL test uses only disposable roles, policies and scene fixtures.
