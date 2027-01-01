#Requires -Version 5.1
[CmdletBinding()]
param(
  [Alias('Msg')]
  [string]$Message = ''
)

$ErrorActionPreference = 'Stop'

function Invoke-Native {
  param(
    [string]$FilePath,
    [string[]]$Arguments
  )

  & $FilePath @Arguments
  if ($LASTEXITCODE -ne 0) {
    throw "$FilePath $($Arguments -join ' ') failed with exit code $LASTEXITCODE"
  }
}

$RepoRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
Set-Location -LiteralPath $RepoRoot

$status = @(& git status --porcelain)
if ($LASTEXITCODE -ne 0) {
  throw "git status failed with exit code $LASTEXITCODE"
}

if ($status.Count -gt 0) {
  $msg = $Message
  if ([string]::IsNullOrWhiteSpace($msg) -and -not [Console]::IsInputRedirected) {
    $entered = Read-Host 'Commit message [chore: update skills]'
    if (-not [string]::IsNullOrWhiteSpace($entered)) {
      $msg = $entered
    }
  }
  if ([string]::IsNullOrWhiteSpace($msg)) {
    $msg = 'chore: update skills'
  }

  Invoke-Native -FilePath 'git' -Arguments @('add', '-A')
  Invoke-Native -FilePath 'git' -Arguments @('commit', '-m', $msg)
}

$branch = (& git rev-parse --abbrev-ref HEAD)
if ($LASTEXITCODE -ne 0) {
  throw "git rev-parse failed with exit code $LASTEXITCODE"
}
$branch = "$branch".Trim()

$upstream = (& git for-each-ref --format='%(upstream:short)' "refs/heads/$branch")
if ($LASTEXITCODE -ne 0) {
  throw "git for-each-ref failed with exit code $LASTEXITCODE"
}

if ("$upstream".Trim()) {
  Invoke-Native -FilePath 'git' -Arguments @('push')
} else {
  Invoke-Native -FilePath 'git' -Arguments @('push', '-u', 'origin', $branch)
}

& (Join-Path $PSScriptRoot 'install.ps1')
