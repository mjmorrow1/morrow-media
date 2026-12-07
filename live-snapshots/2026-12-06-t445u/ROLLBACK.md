# t445u rollback (Phase 2 site fixes)

Published 2026-12-06. Backups:
- Local copies: `/workspace/southbridge-seo/phase2/backup-live-2026-12-06/` (SHA256.txt)
- KV copies: `/_backups/t445u/` (pages, manifest, D1 override JSON rows, worker.js)
- Pre-change Worker version: `f38d7d35-c555-43ec-afae-8063267de6b4` (sha 6e578e242a71097fa039883b2b53264e722caf6eea25d33a0682ef863a60dccb)
- New Worker version: `a0657fcb-51a1-48bd-ab0c-9970c1775355` (sha 52d9a6f0a5ba116d661ff2e153d663b6ff101d06f233355847eb5c48ff03a971)

To roll back (Cloudflare connector `execute`, `code`: `$file:...`):
1. `/workspace/southbridge-seo/phase2/deploy/90-rollback-kv.js` (restores KV pages, manifest, and D1 site_overrides; does not touch `/css/site.css`)
2. `/workspace/southbridge-seo/phase2/deploy/91-rollback-worker.js` (redeploys the pre-change Worker version)
3. `/workspace/southbridge-seo/phase2/deploy/92-purge.js`

Do not delete the `/_backups/t445u/` KV keys; the rollback scripts read them.
