# Deploy Workspace 1.5
The ZIP is complete. Its D1 ID is a placeholder. Preserve the existing deployed `wrangler.jsonc`; verify all bindings and Worker name before committing. No new SQL or secrets required for the new features. Never push from the Windows home directory or stage password files.

From the extracted full project directory in PowerShell:
```powershell
git init
git branch -M main
git remote add origin https://github.com/synaxjs-lab/synax-cloudflare.git
git rev-parse --show-toplevel
# Confirm this is the extracted project, not C:/Users/NA.
git fetch origin
git reset --mixed origin/main
git restore --source=origin/main --worktree -- wrangler.jsonc
if (Select-String -Path .\wrangler.jsonc -Pattern "REPLACE_WITH_") { throw "Fix Cloudflare binding IDs before pushing" }
git add -A
git status
# Verify only intended project files; do not include nested repos or credentials.
git commit -m "SYNAX Workspace 1.5 Personal Studio"
git push -u origin main
```

If origin already exists use `git remote set-url origin https://github.com/synaxjs-lab/synax-cloudflare.git`. Stop if any command fails. Do not force push. Recommended before commit: `npm install`, `npm run test:offline`, `npm run build`. Cloudflare must build and deploy successfully; then test both accounts and Admin, games, media and messaging. See WORKSPACE-1.5.md for verification limits.
