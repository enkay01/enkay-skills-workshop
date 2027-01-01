#Requires -Version 5.1
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

$RepoRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$SkillsSrc = Join-Path $RepoRoot 'skills'
$DesignSystemSrc = Join-Path $RepoRoot 'design-system'
$HomeDir = $HOME.TrimEnd('\', '/')
$PrimaryDest = Join-Path $HomeDir '.agents\skills'
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Remove-PathEntry {
  param([string]$Path)

  $item = Get-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
  if (-not $item) { return }

  if ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) {
    if ($item.PSIsContainer) {
      [System.IO.Directory]::Delete($Path, $false)
    } else {
      [System.IO.File]::Delete($Path)
    }
  } elseif ($item.PSIsContainer) {
    Remove-Item -LiteralPath $Path -Recurse -Force
  } else {
    Remove-Item -LiteralPath $Path -Force
  }
}

function Set-DirectoryLink {
  param(
    [string]$Source,
    [string]$Destination
  )

  $parent = Split-Path -Parent $Destination
  if ($parent -and -not (Test-Path -LiteralPath $parent)) {
    New-Item -ItemType Directory -Path $parent -Force | Out-Null
  }

  Remove-PathEntry -Path $Destination
  New-Item -ItemType Junction -Path $Destination -Target $Source | Out-Null
}

$extraDests = @(
  (Join-Path $HomeDir '.gemini\config\skills'),
  (Join-Path $HomeDir '.gemini\antigravity\skills'),
  (Join-Path $HomeDir '.claude\skills'),
  (Join-Path $HomeDir '.codex\skills'),
  (Join-Path $HomeDir '.config\opencode\skills')
)

New-Item -ItemType Directory -Path $PrimaryDest -Force | Out-Null
if (Test-Path -LiteralPath (Join-Path $HomeDir '.codex')) {
  New-Item -ItemType Directory -Path (Join-Path $HomeDir '.codex\skills') -Force | Out-Null
}
if (Test-Path -LiteralPath (Join-Path $HomeDir '.config\opencode')) {
  New-Item -ItemType Directory -Path (Join-Path $HomeDir '.config\opencode\skills') -Force | Out-Null
}
if (Test-Path -LiteralPath (Join-Path $HomeDir '.gemini')) {
  New-Item -ItemType Directory -Path (Join-Path $HomeDir '.gemini\config\skills') -Force | Out-Null
  New-Item -ItemType Directory -Path (Join-Path $HomeDir '.gemini\antigravity\skills') -Force | Out-Null
}

$installed = 0
foreach ($skillDir in Get-ChildItem -LiteralPath $SkillsSrc -Directory) {
  $skillFile = Join-Path $skillDir.FullName 'SKILL.md'
  if (-not (Test-Path -LiteralPath $skillFile -PathType Leaf)) { continue }

  $name = $skillDir.Name
  $primaryLink = Join-Path $PrimaryDest $name
  Set-DirectoryLink -Source $skillDir.FullName -Destination $primaryLink

  foreach ($extraDir in $extraDests) {
    if (Test-Path -LiteralPath $extraDir -PathType Container) {
      Set-DirectoryLink -Source $skillDir.FullName -Destination (Join-Path $extraDir $name)
    }
  }

  Write-Output "installed $name -> $primaryLink"
  $installed++
}

function Write-CommandShim {
  param(
    [string]$Path,
    [string]$Command
  )

  $shim = "@echo off`r`n$Command %*`r`n"
  [System.IO.File]::WriteAllText($Path, $shim, [System.Text.Encoding]::ASCII)
}

$LocalBin = Join-Path $HomeDir '.local\bin'
if (Test-Path -LiteralPath $LocalBin -PathType Container) {
  $MockupCli = Join-Path $RepoRoot 'tools\mockup-studio\dist\cli.js'
  $MockupCmd = Join-Path $LocalBin 'mockup.cmd'
  Write-CommandShim -Path $MockupCmd -Command "node `"$MockupCli`""
  if (Test-Path -LiteralPath $MockupCli -PathType Leaf) {
    Write-Output "linked mockup -> $MockupCmd"
  } else {
    Write-Output "linked mockup -> $MockupCmd (build it first: npm --prefix tools/mockup-studio run build)"
  }

  $MakeScript = Join-Path $RepoRoot 'scripts\make.ps1'
  $MakeCmd = Join-Path $LocalBin 'make.cmd'
  Write-CommandShim -Path $MakeCmd -Command "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$MakeScript`""
  Write-Output "linked make -> $MakeCmd"

  $PythonExe = (Get-Command python -ErrorAction SilentlyContinue | Select-Object -First 1).Source
  $PythonSrc = Join-Path $RepoRoot 'scripts\python3_launcher.cs'
  $PythonShim = Join-Path $LocalBin 'python3.exe'
  if ($PythonExe -and (Test-Path -LiteralPath $PythonSrc -PathType Leaf)) {
    $needsBuild = -not (Test-Path -LiteralPath $PythonShim -PathType Leaf)
    if (-not $needsBuild) {
      $needsBuild = (Get-Item -LiteralPath $PythonSrc).LastWriteTimeUtc -gt (Get-Item -LiteralPath $PythonShim).LastWriteTimeUtc
    }
    if ($needsBuild) {
      $source = [System.IO.File]::ReadAllText($PythonSrc).Replace('__PYTHON_EXE__', $PythonExe)
      $staleCmd = Join-Path $LocalBin 'python3.cmd'
      if (Test-Path -LiteralPath $staleCmd) { Remove-Item -LiteralPath $staleCmd -Force }
      if (Test-Path -LiteralPath $PythonShim) { Remove-Item -LiteralPath $PythonShim -Force }
      Add-Type -TypeDefinition $source -OutputAssembly $PythonShim -OutputType ConsoleApplication
    }
    Write-Output "linked python3 -> $PythonShim"
  }
}

function Install-DesignSystem {
  $dest = Join-Path $HomeDir '.agents\design-system'
  if (-not (Test-Path -LiteralPath $DesignSystemSrc -PathType Container)) {
    throw "missing design system source at $DesignSystemSrc"
  }
  Set-DirectoryLink -Source $DesignSystemSrc -Destination $dest
  Write-Output "linked design-system -> $dest"
}

function Get-DesignInstructionBlock {
  $designUrl = ([System.Uri]::new((Join-Path $HomeDir '.agents\design-system'))).AbsoluteUri.TrimEnd('/')
  $template = @'
<!-- enkay-design-system:start -->
## HTML design system

Before writing or editing any HTML document, read `~/.agents/design-system/STYLE.md` and `~/.agents/design-system/BANS.md`.
Use the tokens in `~/.agents/design-system/tokens.css` and the components in `~/.agents/design-system/components.css` (snippets in `components/`); never invent colours, type, spacing, radii, shadows or motion.
Documents opened from `file://` link both files by absolute URL: `<link rel="stylesheet" href="__DESIGN_URL__/tokens.css">` and `<link rel="stylesheet" href="__DESIGN_URL__/components.css">`.
Documents served over HTTP, including local dashboards and dev servers, link same-origin paths instead: `<link rel="stylesheet" href="/design/tokens.css">` and `<link rel="stylesheet" href="/design/components.css">`. Run `python3 ~/.agents/design-system/serve.py [root]` to serve a folder with the `/design/` route. If a page must work both ways, put the `/design/` links after the `file://` links; the duplicate rules are harmless.
Dark is the default. Put `data-theme="light"` on `<html>` for long-form tutorials; keep `data-theme="dark"` on any hero band inside a light page.
For copy buttons, include `<script src="__DESIGN_URL__/copy.js" defer></script>` from file pages, or `<script src="/design/copy.js" defer></script>` from HTTP pages.
After writing or editing, run `python3 ~/.agents/skills/ui-workflow/scripts/design_lint.py <file-or-folder>` on every HTML file and every app stylesheet; it must exit 0. Fix findings, or suppress a line with a reason written beside it.
<!-- enkay-design-system:end -->
'@
  return $template.Replace('__DESIGN_URL__', $designUrl)
}

function Update-Instructions {
  param(
    [string]$File,
    [string]$Block
  )

  $dir = Split-Path -Parent $File
  if (-not (Test-Path -LiteralPath $dir -PathType Container)) { return }

  $start = '<!-- enkay-design-system:start -->'
  $end = '<!-- enkay-design-system:end -->'

  $text = ''
  if (Test-Path -LiteralPath $File -PathType Leaf) {
    $text = [System.IO.File]::ReadAllText($File, $Utf8NoBom)
  }

  $startIndex = $text.IndexOf($start, [System.StringComparison]::Ordinal)
  $endIndex = if ($startIndex -ge 0) { $text.IndexOf($end, $startIndex, [System.StringComparison]::Ordinal) } else { -1 }

  if ($startIndex -ge 0 -and $endIndex -ge 0) {
    $after = $endIndex + $end.Length
    $newText = $text.Substring(0, $startIndex) + $Block + $text.Substring($after)
  } else {
    $prefix = $text.TrimEnd("`r", "`n")
    if ($prefix) {
      $newText = $prefix + "`n`n" + $Block + "`n"
    } else {
      $newText = $Block + "`n"
    }
  }

  if ($newText -cne $text) {
    [System.IO.File]::WriteAllText($File, $newText, $Utf8NoBom)
    Write-Output "wrote design rules -> $File"
  } else {
    Write-Output "design rules current -> $File"
  }
}

Install-DesignSystem

New-Item -ItemType Directory -Path (Join-Path $HomeDir '.agents') -Force | Out-Null
$block = Get-DesignInstructionBlock

$instructionFiles = @(
  (Join-Path $HomeDir '.agents\AGENTS.md'),
  (Join-Path $HomeDir '.config\opencode\AGENTS.md'),
  (Join-Path $HomeDir '.codex\AGENTS.md'),
  (Join-Path $HomeDir '.gemini\AGENTS.md'),
  (Join-Path $HomeDir '.gemini\GEMINI.md')
)

foreach ($file in $instructionFiles) {
  Update-Instructions -File $file -Block $block
}

Write-Output "Done. Installed $installed skill(s) and the design system."
