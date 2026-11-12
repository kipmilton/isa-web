$ErrorActionPreference = 'Stop'
$appRoot = 'C:\Users\Milton\Desktop\ISA-APP04\ISA-APP01'
$stagingRoot = Join-Path $PSScriptRoot 'staged'
$manifest = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'manifest.json') -Raw | ConvertFrom-Json
foreach ($entry in $manifest) {
  $target = [IO.Path]::GetFullPath((Join-Path $appRoot $entry.path))
  if (-not $target.StartsWith($appRoot + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Target outside app root' }
  if ($entry.originalSha256) {
    $currentHash = (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash
    if ($currentHash -ne $entry.originalSha256) { throw "App file changed while preparing update: $($entry.path)" }
  } elseif (Test-Path -LiteralPath $target) { throw "New app file already exists: $($entry.path)" }
}
foreach ($entry in $manifest) {
  $target = Join-Path $appRoot $entry.path
  Copy-Item -LiteralPath (Join-Path $stagingRoot $entry.path) -Destination $target
  Write-Output "Updated $($entry.path)"
}
