# Private mobile preview artifact
Run `python3 tools/build-private-mobile-preview.py path/to/empty/dist`.
Publish only behind an owner-only HTTPS access boundary. Do not copy the repository root to a static host.
The deployed subset uses local demo data only. The distinct account verifier can contact only biomedapp_test, using a Publishable test key and pre-created fictional users; it does not store credentials or enable cloud writes in the main app. It performs an ordinary Auth sign-in and checks the same user's profile and canonical owner result, then ends that session. No production fallback, service worker, SQL, private science pack or source backup is included. The deployed URL is an isolated demonstration, not the full integrated Supabase app or authorization to release.
