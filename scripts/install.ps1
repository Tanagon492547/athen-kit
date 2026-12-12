param(
    [string]$ClaudeDir = (Join-Path $HOME ".claude\skills"),
    [string]$AgyDir = (Join-Path $HOME ".gemini\config\skills"),
    [switch]$WithAgy,
    [switch]$Copy,
    [switch]$InitMachineRules,
    [string]$MachineRulesPath = (Join-Path $HOME "server_rules.md"),
    [switch]$InitGuardConfig,
    [string]$GuardConfigPath = (Join-Path $HOME ".athen-guard.local.json"),
    [switch]$Uninstall,
    [switch]$Help
)

$ErrorActionPreference = "Stop"

if ($Help) {
    Write-Host @"
Usage: install.ps1 [options]

Install athen-kit skills (athen-pm, athen-dev) on Windows via directory junctions (or -Copy).

Options:
  -ClaudeDir <path>         Target Claude skills directory (default: ~/.claude/skills)
  -AgyDir <path>            Target Antigravity skills directory (default: ~/.gemini/config/skills)
  -WithAgy                  Also install into Antigravity skills directory
  -Copy                     Copy folders instead of creating directory junctions
  -InitMachineRules         Bootstrap fallback machine rules if target does not exist
  -MachineRulesPath <path>  Target path for -InitMachineRules (default: ~/server_rules.md)
  -InitGuardConfig          Bootstrap personal lane/token guard config if it does not exist
  -GuardConfigPath <path>   Target path for -InitGuardConfig (default: ~/.athen-guard.local.json)
  -Uninstall                Remove installed skill junctions/folders from target directories
  -Help                     Show this help message
"@
    exit 0
}

$RepoDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$Skills = @("athen-pm", "athen-dev")

function Install-SkillsToDir {
    param([string]$TargetDir)

    if (-not (Test-Path $TargetDir)) {
        New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
    }

    foreach ($skill in $Skills) {
        $src = Join-Path $RepoDir "skills\$skill"
        $dst = Join-Path $TargetDir $skill

        if (Test-Path $dst) {
            $item = Get-Item $dst -Force
            $isReparse = ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0
            if ($isReparse) {
                cmd /c rmdir "$dst" | Out-Null
            } elseif ($Copy) {
                Remove-Item -Path $dst -Recurse -Force
            } else {
                Write-Host "[SKIP] $dst already exists and is not a junction. Use -Copy or remove it manually."
                continue
            }
        }

        if ($Copy) {
            Copy-Item -Path $src -Destination $dst -Recurse -Force
            Write-Host "[OK] Copied $dst <- $src"
        } else {
            cmd /c mklink /J "$dst" "$src" | Out-Null
            if ($LASTEXITCODE -ne 0) {
                throw "Failed to create junction $dst -> $src"
            }
            Write-Host "[OK] Linked $dst -> $src"
        }
    }
}

function Uninstall-SkillsFromDir {
    param([string]$TargetDir)

    foreach ($skill in $Skills) {
        $dst = Join-Path $TargetDir $skill
        if (Test-Path $dst) {
            $item = Get-Item $dst -Force
            $isReparse = ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0
            if ($isReparse) {
                cmd /c rmdir "$dst" | Out-Null
                Write-Host "[REMOVED] $dst"
            } else {
                Write-Host "[SKIP] $dst is a regular directory (not a junction); remove manually if copied."
            }
        }
    }
}

if ($Uninstall) {
    Uninstall-SkillsFromDir -TargetDir $ClaudeDir
    Uninstall-SkillsFromDir -TargetDir $AgyDir
    exit 0
}

Install-SkillsToDir -TargetDir $ClaudeDir

$geminiConfigDir = Join-Path $HOME ".gemini\config"
if ($WithAgy -or (Test-Path $geminiConfigDir)) {
    Install-SkillsToDir -TargetDir $AgyDir
}

if ($InitMachineRules) {
    $srcRules = Join-Path $RepoDir "references\default-machine-rules.md"
    if (Test-Path $MachineRulesPath) {
        Write-Host "[SKIP] Machine rules already exist at $MachineRulesPath (not overwritten)."
    } else {
        $parentDir = Split-Path -Path $MachineRulesPath -Parent
        if ($parentDir -and -not (Test-Path $parentDir)) {
            New-Item -ItemType Directory -Path $parentDir -Force | Out-Null
        }
        Copy-Item -Path $srcRules -Destination $MachineRulesPath
        Write-Host "[OK] Initialized fallback machine rules at $MachineRulesPath"
    }
}

if ($InitGuardConfig) {
    $srcGuard = Join-Path $RepoDir "templates\athen-guard.local.json.template"
    $secretsDir = Join-Path $HOME ".config\athen-secrets"
    if (-not (Test-Path $secretsDir)) {
        New-Item -ItemType Directory -Path $secretsDir -Force | Out-Null
    }
    if (Test-Path $GuardConfigPath) {
        Write-Host "[SKIP] Guard config already exists at $GuardConfigPath (not overwritten)."
    } else {
        $guardParent = Split-Path -Path $GuardConfigPath -Parent
        if ($guardParent -and -not (Test-Path $guardParent)) {
            New-Item -ItemType Directory -Path $guardParent -Force | Out-Null
        }
        Copy-Item -Path $srcGuard -Destination $GuardConfigPath
        Write-Host "[OK] Initialized personal guard config at $GuardConfigPath"
        Write-Host "     Edit ownerLane, author, gitUser, and protectedPaths for your lane."
    }
}

Write-Host "Done! athen-kit is ready (athen-pm, athen-dev)."
