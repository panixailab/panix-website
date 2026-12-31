# Publish the website to Cloudflare Pages (project panix-website).
# Usage (from any folder):  powershell -File D:\panixai.github.io\deploy.ps1 [-Branch main]
# main = live www.panixailab.com. Any other branch name = a preview URL only.
param([string]$Branch = 'main')
$ErrorActionPreference = 'Stop'
$site = 'D:\panixai.github.io'
$out = 'D:\panix-website-deploy-tmp'   # fixed path: %TEMP% resolves to an 8.3 short name on this PC
$wrangler = 'E:\panix-ai-lab\apps\jobradar\node_modules\.bin\wrangler.cmd'

# Fresh copy of only the public files. Safety: only ever clear the exact temp folder.
if (Test-Path -LiteralPath $out) {
  if ((Resolve-Path -LiteralPath $out).Path -ne $out) { throw "unexpected deploy folder: $out" }
  Remove-Item -LiteralPath $out -Recurse -Force
}
robocopy $site $out /E /XD .git scripts node_modules workers /XF build.mjs deploy.ps1 .gitignore README.md /NFL /NDL /NJH /NJS | Out-Null
if (-not (Test-Path -LiteralPath (Join-Path $out 'index.html'))) { throw 'copy failed' }

Push-Location -LiteralPath $out
try {
  if ((Get-Location).Path -ne $out) { throw 'wrong folder' }
  & $wrangler pages deploy . --project-name panix-website --branch $Branch --commit-dirty=true
} finally { Pop-Location }
