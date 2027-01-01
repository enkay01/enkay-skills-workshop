#Requires -Version 5.1
[CmdletBinding()]
param(
  [Parameter(Position = 0)]
  [string]$Target = 'help',

  [Parameter(Position = 1, ValueFromRemainingArguments = $true)]
  [string[]]$Rest = @()
)

$ErrorActionPreference = 'Stop'

function Show-Help {
  Write-Output 'Targets:'
  Write-Output '  make install          Install skills and the design system on this machine'
  Write-Output '  make ship [MSG=...]   Commit changes, push to remote, and install skills'
}

switch ($Target.ToLowerInvariant()) {
  'help' {
    Show-Help
  }
  'install' {
    & (Join-Path $PSScriptRoot 'install.ps1')
  }
  'ship' {
    $parts = @()
    $expectMessage = $false
    foreach ($arg in $Rest) {
      if ($expectMessage) {
        $parts += $arg
        $expectMessage = $false
      } elseif ($arg -match '^(?i)MSG=(.*)$') {
        $parts += $Matches[1]
      } elseif ($arg -in @('-Message', '--message', '-m')) {
        $expectMessage = $true
      } elseif ($arg -ne '') {
        $parts += $arg
      }
    }
    if ($expectMessage) {
      throw 'Missing value after -Message'
    }
    $message = $parts -join ' '
    & (Join-Path $PSScriptRoot 'ship.ps1') -Message $message
  }
  default {
    throw "Unknown target: $Target. Run 'make help'."
  }
}
