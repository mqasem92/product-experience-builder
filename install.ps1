# Product Experience Builder: installation for Windows, in one paste (README "Get started", docs/user/INSTALL.md).
#
#   irm https://raw.githubusercontent.com/mqasem92/product-experience-builder/main/install.ps1 | iex
#
# Installs what is missing (Git, Node.js, uv, Claude Code) after one approval, downloads the Builder into your home folder
# (or another folder you type at the question, or $env:PEB_DIR), runs its setup, and starts Claude Code there with "Get started".
# Safe to run again: what is installed is kept, an existing Builder is completed, never copied twice.
# Maintainers and automated tests: $env:PEB_BRANCH installs a branch; $env:PEB_YES = 1 accepts the question; $env:PEB_NO_LAUNCH = 1 stops before Claude Code.

function Install-ProductExperienceBuilder {
  $Repo = 'https://github.com/mqasem92/product-experience-builder.git'
  $Branch = if ($env:PEB_BRANCH) { $env:PEB_BRANCH } else { 'main' }
  $NodeMajor = 24
  $LocalBin = Join-Path $HOME '.local\bin'

  function Say($t) { Write-Host $t }
  function Title($t) { Write-Host ''; Write-Host $t -ForegroundColor Cyan }
  function Stop-Here($t) { Write-Host ''; Write-Host $t -ForegroundColor Yellow; Write-Host 'Run the same command again afterwards: it continues where it stopped.' }
  function Update-SessionPath {
    $p = @([Environment]::GetEnvironmentVariable('Path', 'Machine'), [Environment]::GetEnvironmentVariable('Path', 'User'), $LocalBin) | Where-Object { $_ }
    $env:Path = ($p -join ';')
  }
  function Test-Command($c) { [bool](Get-Command $c -ErrorAction SilentlyContinue) }
  function Test-Node { if (-not (Test-Command node)) { return $false }; $v = (& node --version) -replace '^v', ''; return ([int]($v.Split('.')[0]) -ge $NodeMajor) }
  function Test-Builder($d) { (Test-Path (Join-Path $d 'factory\factory.js')) -and (Test-Path (Join-Path $d 'knowledge\distribution.json')) }

  Update-SessionPath
  $Dir = if ($env:PEB_DIR) { $env:PEB_DIR } else { Join-Path $HOME 'product-experience-builder' }

  # what is missing
  $missing = @()
  if (-not (Test-Command git)) { $missing += 'Git' }
  if (-not (Test-Node)) { $missing += "Node.js $NodeMajor or newer" }
  if (-not (Test-Command uv)) { $missing += 'uv (for the product documentation search)' }
  if (-not (Test-Command claude)) { $missing += 'Claude Code' }

  Title 'Product Experience Builder'
  while ($true) {
    $full = [IO.Path]::GetFullPath($Dir)
    if (Test-Builder $full) { Say "Location: $full (already there: it will be completed)" }
    elseif ((Test-Path $full) -and (Get-ChildItem $full -Force | Select-Object -First 1)) { Say "The folder $full exists and is not empty. Type another folder below." }
    else { Say "Location: $full" }
    if ($missing.Count) { Say ('To install first: ' + ($missing -join ', ') + '. Windows may ask for your permission for Git and Node.js.') }
    else { Say 'Git, Node.js, uv and Claude Code are already installed.' }
    if ($env:PEB_YES) {
      if ((Test-Path $full) -and -not (Test-Builder $full) -and (Get-ChildItem $full -Force | Select-Object -First 1)) { Stop-Here "The folder $full is not empty."; return }
      $a = ''
    } else { $a = Read-Host 'Press Enter to continue, type another folder to install there, or N to cancel' }
    if ($a -match '^\s*[nN]\s*$') { Say 'Cancelled. Nothing was changed.'; return }
    if ($a.Trim()) { $Dir = $a.Trim().Trim('"'); continue }
    if ((Test-Path $full) -and -not (Test-Builder $full) -and (Get-ChildItem $full -Force | Select-Object -First 1)) { continue }
    $Dir = $full; break
  }

  # the prerequisites, each verified
  if ($missing.Count -and ($missing | Where-Object { $_ -ne 'Claude Code' }) -and -not (Test-Command winget)) {
    Stop-Here 'Windows'' package manager (winget, "App Installer" in the Microsoft Store) is not available. Install it, or install Git (git-scm.com), Node.js LTS (nodejs.org) and uv (docs.astral.sh/uv) from their websites.'; return
  }
  $W = @('-e', '--source', 'winget', '--accept-package-agreements', '--accept-source-agreements', '--silent')
  if (-not (Test-Command git)) { Title 'Installing Git ...'; & winget install --id Git.Git @W | Out-Null; Update-SessionPath
    if (-not (Test-Command git)) { Stop-Here 'Git could not be installed automatically. Install it from https://git-scm.com (all the defaults).'; return } }
  if (-not (Test-Node)) { Title 'Installing Node.js ...'; & winget install --id OpenJS.NodeJS.LTS @W | Out-Null; Update-SessionPath
    if (-not (Test-Node)) { Stop-Here "Node.js $NodeMajor or newer could not be installed automatically. Install the LTS version from https://nodejs.org."; return } }
  if (-not (Test-Command uv)) { Title 'Installing uv ...'; & winget install --id astral-sh.uv @W | Out-Null; Update-SessionPath
    if (-not (Test-Command uv)) { Stop-Here 'uv could not be installed automatically. Install it from https://docs.astral.sh/uv.'; return } }
  if (-not (Test-Command claude)) { Title 'Installing Claude Code ...'; Invoke-RestMethod https://claude.ai/install.ps1 | Invoke-Expression; Update-SessionPath
    if (-not (Test-Command claude)) { Stop-Here 'Claude Code could not be installed automatically. See https://code.claude.com/docs/en/setup.'; return } }
  # Claude Code's folder on the user's PATH, so that `claude` also works in a new window
  $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
  if ((Test-Path (Join-Path $LocalBin 'claude.exe')) -and -not (($userPath -split ';') -contains $LocalBin)) { [Environment]::SetEnvironmentVariable('Path', (@($userPath, $LocalBin) | Where-Object { $_ }) -join ';', 'User') }

  # the Builder
  if (-not (Test-Builder $Dir)) {
    Title 'Downloading the Builder ...'
    & git clone --quiet --branch $Branch $Repo $Dir
    if (-not (Test-Builder $Dir)) { Stop-Here "The download did not complete. Check the internet connection (the address is $Repo)."; return }
  }
  Set-Location $Dir
  Title 'Setting up (a few minutes the first time) ...'
  $log = Join-Path $Dir '.setup.log'
  & node factory/factory.js setup *> $log
  if ($LASTEXITCODE -ne 0) { Get-Content $log -Tail 12 | ForEach-Object { Say "  $_" }; Stop-Here "The setup did not finish. Details: $log"; return }
  Say 'Ready.'

  Title 'Starting Claude Code'
  Say "Folder: $Dir"
  Say 'Sign in if asked and confirm that you trust this folder. Claude then guides you through your products and content.'
  Say 'Next time: open a terminal, then:'
  Say "  cd `"$Dir`""
  Say '  claude'
  if (-not $env:PEB_NO_LAUNCH) { & claude 'Get started' }
}
Install-ProductExperienceBuilder
