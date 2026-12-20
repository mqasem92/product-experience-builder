<!--
Type: reference
-->

# Install the Product Experience Builder

Choose an option, then follow the steps for your computer. After installation, Claude guides you through your products, content and first deliverable.

| | Windows | macOS |
|---|---|---|
| **Option 1 · One-command installation** &nbsp; <img src="../assets/readme/badge-recommended.svg" height="18" alt="Recommended"> | [**4 steps** →](#option-1--windows) | [**4 steps** →](#option-1--macos) |
| **Option 2 · Manual installation** | [**8 steps** →](#option-2--windows) | [**8 steps** →](#option-2--macos) |

> [!NOTE]
> **Before you start:** a Claude account that includes Claude Code (your company's Claude Team or Enterprise plan, or Pro or Max), Windows 10/11 or macOS 13 or newer, about 2 GB of free space, and permission to install programs.

<br>

## Option 1 · One-command installation

One command checks your computer, installs what is missing, sets up the Builder and opens Claude Code.

### Option 1 · Windows

#### Step 1 &nbsp;·&nbsp; Open PowerShell
Press the **Windows key**, type **PowerShell** and press **Enter**.

#### Step 2 &nbsp;·&nbsp; Paste this command and press Enter
```powershell
irm https://raw.githubusercontent.com/mqasem92/product-experience-builder/main/install.ps1 | iex
```

#### Step 3 &nbsp;·&nbsp; Confirm the installation folder
The installer shows the folder and what it will install, then asks one question.

| You | Result |
|---|---|
| Press **Enter** | Installs into `C:\Users\<you>\product-experience-builder` (recommended: OneDrive does not synchronize it) |
| Type a folder, for example `D:\Work\product-experience-builder`, and press **Enter** | Installs there instead |
| Type **N** and press **Enter** | Stops; nothing is changed |

Windows may ask whether to allow an installation: choose **Yes**. The installer ends with **Ready.**

#### Step 4 &nbsp;·&nbsp; Continue in Claude Code
Claude Code opens in the Builder's folder. Sign in if asked and confirm that you trust the folder. Claude then asks which products you work with and sets up your content.

> [!TIP]
> **Next time:** open PowerShell and start Claude Code in the Builder's folder:
> ```powershell
> cd product-experience-builder
> claude
> ```

<br>

### Option 1 · macOS

#### Step 1 &nbsp;·&nbsp; Open Terminal
Press **Command-Space**, type **Terminal** and press **Return**.

#### Step 2 &nbsp;·&nbsp; Paste this command and press Return
```bash
curl -fsSL https://raw.githubusercontent.com/mqasem92/product-experience-builder/main/install.sh | bash
```

#### Step 3 &nbsp;·&nbsp; Confirm the installation folder
The installer shows the folder and what it will install, then asks one question.

| You | Result |
|---|---|
| Press **Return** | Installs into `/Users/<you>/product-experience-builder` (recommended: iCloud Drive does not synchronize it) |
| Type a folder, for example `~/Work/product-experience-builder`, and press **Return** | Installs there instead |
| Type **N** and press **Return** | Stops; nothing is changed |

If a window from Apple asks to install developer tools, choose **Install** and wait. When asked for your password, type your Mac password (nothing appears while you type). The installer ends with **Ready.**

#### Step 4 &nbsp;·&nbsp; Continue in Claude Code
Claude Code opens in the Builder's folder. Sign in if asked and confirm that you trust the folder. Claude then asks which products you work with and sets up your content.

> [!TIP]
> **Next time:** open Terminal and start Claude Code in the Builder's folder:
> ```bash
> cd product-experience-builder
> claude
> ```

<br>

## Option 2 · Manual installation

Install each program yourself, then the Builder. Use this when your company does not allow the one-command installation.

### Option 2 · Windows

#### Step 1 &nbsp;·&nbsp; Open PowerShell
Press the **Windows key**, type **PowerShell** and press **Enter**.

#### Step 2 &nbsp;·&nbsp; Install Git
```powershell
winget install -e --id Git.Git
```

#### Step 3 &nbsp;·&nbsp; Install Node.js
```powershell
winget install -e --id OpenJS.NodeJS.LTS
```

#### Step 4 &nbsp;·&nbsp; Install uv (for searching product documentation)
```powershell
winget install -e --id astral-sh.uv
```

#### Step 5 &nbsp;·&nbsp; Install Claude Code
```powershell
irm https://claude.ai/install.ps1 | iex
```

#### Step 6 &nbsp;·&nbsp; Close PowerShell, open it again, and check
```powershell
git --version; node --version; uv --version; claude --version
```
Each line shows a version number; Node.js must be 24 or newer.

> [!NOTE]
> If only `claude` is not recognized, add its folder to your path, then close and open PowerShell again:
> ```powershell
> [Environment]::SetEnvironmentVariable('Path', [Environment]::GetEnvironmentVariable('Path', 'User') + ";$HOME\.local\bin", 'User')
> ```

#### Step 7 &nbsp;·&nbsp; Download and set up the Builder
```powershell
git clone https://github.com/mqasem92/product-experience-builder.git
cd product-experience-builder
node factory/factory.js setup
```
This installs into `C:\Users\<you>\product-experience-builder`. For another folder, go there first, for example `cd D:\Work`. The setup takes a few minutes and ends with *The installation is ready*.

#### Step 8 &nbsp;·&nbsp; Start Claude Code
```powershell
claude "Get started"
```
Sign in if asked and confirm that you trust the folder. Claude then asks which products you work with and sets up your content.

<br>

### Option 2 · macOS

#### Step 1 &nbsp;·&nbsp; Open Terminal
Press **Command-Space**, type **Terminal** and press **Return**.

#### Step 2 &nbsp;·&nbsp; Install Apple's developer tools (includes Git)
```bash
xcode-select --install
```
Choose **Install** in the window that opens and wait until it has finished. If it says the tools are already installed, continue.

#### Step 3 &nbsp;·&nbsp; Install Node.js
Download the **LTS** installer for macOS from [nodejs.org](https://nodejs.org/en/download), open it and follow its steps.

#### Step 4 &nbsp;·&nbsp; Install uv (for searching product documentation)
```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

#### Step 5 &nbsp;·&nbsp; Install Claude Code
```bash
curl -fsSL https://claude.ai/install.sh | bash
```

#### Step 6 &nbsp;·&nbsp; Close Terminal, open it again, and check
```bash
git --version; node --version; uv --version; claude --version
```
Each line shows a version number; Node.js must be 24 or newer.

> [!NOTE]
> If `uv` or `claude` is not found, add their folder to your path, then close and open Terminal again:
> ```bash
> echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.zprofile
> ```

#### Step 7 &nbsp;·&nbsp; Download and set up the Builder
```bash
git clone https://github.com/mqasem92/product-experience-builder.git
cd product-experience-builder
node factory/factory.js setup
```
This installs into `/Users/<you>/product-experience-builder`. For another folder, go there first, for example `cd ~/Work`. The setup takes a few minutes and ends with *The installation is ready*.

#### Step 8 &nbsp;·&nbsp; Start Claude Code
```bash
claude "Get started"
```
Sign in if asked and confirm that you trust the folder. Claude then asks which products you work with and sets up your content.

<br>

## Troubleshooting

<details>
<summary>Common problems and what to do</summary>
<br>

| What you see | What to do |
|---|---|
| A command "is not recognized" or "not found" | Close the window, open a new one and try again. The one-command installation can simply be run again: it continues where it stopped |
| The one-command installation stops with a message | Do what it says (usually install one program from its website), then run it again |
| Installing programs is not allowed (company computer) | Ask IT for Git, Node.js LTS, uv and Claude Code, then use Option 2 from Step 6 |
| `winget` is not recognized (Windows) | Install **App Installer** from the Microsoft Store, or install the programs from git-scm.com, nodejs.org and docs.astral.sh/uv |
| Downloads fail on a company network | Ask IT to allow github.com, nodejs.org, the npm and Python package registries and huggingface.co. With a proxy, set `HTTPS_PROXY` and `NODE_USE_ENV_PROXY=1` first |
| Claude cannot search the product documentation | In Claude Code, type `/mcp` and reconnect `product-knowledge` |
| Anything else | In Claude Code, say *"Check the installation."* |

#### Updating later
In Claude Code, say *"Update my Builder."* Updates, workspaces and moving to another computer: [MAINTENANCE.md](MAINTENANCE.md).

</details>
