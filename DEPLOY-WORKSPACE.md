# Deploy SYNAX Workspace 1.2 on your existing Cloudflare Worker

The full ZIP contains placeholder D1/KV IDs in wrangler.jsonc. Keep the existing tracked Wrangler file when replacing source. Never put actual passwords in source files. The new schema tables are created automatically on API startup; migrations/0003_workspace.sql is provided for manual troubleshooting.

Use PowerShell and clone the existing repository into a **new folder**, not your Windows user directory. Store the downloaded ZIP in Downloads.
```powershell
cd "$env:USERPROFILE\\Videos"
git clone https://github.com/synaxjs-lab/synax-cloudflare.git SYNAX-WORKSPACE-12
if ($LASTEXITCODE -ne 0) { throw "Clone failed" }
cd SYNAX-WORKSPACE-12
git rev-parse --show-toplevel
```
Verify the displayed path ends in `/Videos/SYNAX-WORKSPACE-12`. Then:
```powershell
git rm -r -- .
Expand-Archive -Path "$env:USERPROFILE\\Downloads\\SYNAX-Workspace-1.2-Full.zip" -DestinationPath "." -Force
git restore --source=HEAD --staged --worktree -- wrangler.jsonc
npm install
npm run test:offline
npm run build
```
Stop if a command fails. Inspect git status and verify the Worker binding IDs are still correct before pushing.
```powershell
git add -A
git status
git commit -m "SYNAX Workspace 1.2 - focus, games and wallpaper"
git push origin main
```
Do not force-push. No new paid subscriptions or password changes needed. The Cloudflare Git deployment should build and deploy automatically if configured.

After deployment: check `/api/health` (header `X-Synax-Startup-Revision: workspace-r5`), log in to both accounts and admin, verify message persistence, test a wallpaper upload and refresh on both devices, save activity and privacy settings, start a focus session, and invite/accept/move in all four games. Check Cloudflare quota usage. See WORKSPACE-1.2.md for limitations.
