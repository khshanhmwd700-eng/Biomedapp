# Public service-worker lifecycle smoke

The test uses a self-contained 127.0.0.1 fixture scoped under /Biomedapp/ and a new persistent Chromium profile. It uses the baseline worker from commit 4582c1f, the current candidate worker, and the real public science viewer HTML/JS. Other public asset bodies are synthetic; mock profile and file responses are fictional. No Supabase/deployed calls, credentials, or private science pack. External DNS is blocked in the test Chromium profile.

With Playwright Core and Chromium available, run from a checkout containing the exact baseline history:

```bash
CHROMIUM_PATH=/path/to/chromium node tests/dot-sw-lifecycle.mjs
```

The override form is `node dot-sw-lifecycle.mjs <repo> <baseline-sw> <candidate-sw> <viewer-html> <viewer-js>`. Dependency versions used for the scratch test are recorded in the package lock. The test waits for actual visual and durable CacheStorage state rather than assuming an activation event alone means key enumeration is already observable.

Verified: initial public-only precache; baseline omission of the viewer shell; ordinary mock private reads excluded at both versions; version rollover preserving unrelated caches; full browser shutdown plus restart after closing the loopback listener; public viewer HTML/JS functioning offline; offline failure of private reads.

Only public viewer **code and shell** become cached. The pack, Supabase responses, unlisted files, and the external Three.js dependency are not added. Does not prove browser-wide storage policy for a deployed service, real Storage/Auth, device/OS compatibility beyond verified Chromium, or a release.
