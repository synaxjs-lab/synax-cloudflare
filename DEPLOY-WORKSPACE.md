# Deploy Workspace 1.3

For the existing SYNAX Worker, keep the tracked `wrangler.jsonc` from the current working GitHub deployment. The full ZIP's D1 ID is still a placeholder because the actual ID was not supplied. Its KV ID is the one from the earlier successful deployment log. Verify both actual bindings in your configuration before pushing. No credentials should be committed.

Download the Full ZIP to Downloads. Run PowerShell:

```powershell
cd "$env:USERPROFILE\Videos"
git clone https://github.com/synaxjs-lab/synax-cloudflare.git SYNAX-WORKSPACE-13
if ($LASTEXITCODE -ne 0) { throw "Clone failed" }
cd SYNAX-WORKSPACE-13
git rev-parse --show-toplevel
```

Verify the Git root ends in `/Videos/SYNAX-WORKSPACE-13`. Then:

```powershell
git rm -r -- .
if ($LASTEXITCODE -ne 0) { throw "Removal failed" }
Expand-Archive -Path "$env:USERPROFILE\Downloads\SYNAX-Workspace-1.3-Full.zip" -DestinationPath "." -Force -ErrorAction Stop
git restore --source=HEAD --staged --worktree -- wrangler.jsonc
if ($LASTEXITCODE -ne 0) { throw "Configuration restore failed" }
if (Select-String -Path .\wrangler.jsonc -Pattern "REPLACE_WITH_") { throw "Fix Cloudflare binding IDs before pushing" }
npm install
if ($LASTEXITCODE -ne 0) { throw "Install failed" }
npm run test:offline
if ($LASTEXITCODE -ne 0) { throw "Tests failed" }
npm run build
if ($LASTEXITCODE -ne 0) { throw "Build failed" }
git add -A
git status
```

Inspect the staged files, including the config. Do not stage passwords, `.env` or `.dev.vars` secrets, personal files or nested repositories. Then:

```powershell
git commit -m "SYNAX Workspace 1.3 - independent games and focus"
git push origin main
```

Do not force-push. Cloudflare Git deployment builds automatically if enabled. Existing D1/KV and secrets stay unchanged. No new paid subscription is required.

After deployment check `/api/health` (response header X-Synax-Startup-Revision: workspace-r6). Test both logins and admin, text persistence, wallpaper, all four games on two devices, back/forward navigation, focus timers, and small and larger direct transfers. Verify browser/device storage and free-tier quota usage. See WORKSPACE-1.3.md.
