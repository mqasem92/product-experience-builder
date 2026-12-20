<!--
Type: reference
The GitHub landing page of the Product Experience Builder. Visuals: docs/assets/readme/ (made from published content).
-->

<p align="center">
  <img src="docs/assets/readme/hero.png" width="100%" alt="Product Experience Builder: real product journeys, turned into experiences that sell, teach and deliver. A presales demo, an interactive guide and an implementation playbook, made from the same recorded product.">
</p>

<p align="center">
  <a href="#get-started"><img src="docs/assets/readme/button-start.svg" height="48" alt="Get started: one paste"></a>
  &nbsp;
  <a href="docs/user/INSTALL.md#option-2--manual-installation"><img src="docs/assets/readme/button-manual.svg" height="48" alt="Manual installation"></a>
</p>

<p align="center">
  <sub>For presales, solution architecture, enablement and delivery teams · Windows and macOS · Runs locally with Claude Code</sub>
</p>

<br>

## Three experiences from the same product journey

<img align="right" width="46%" src="docs/assets/readme/demo.png" alt="A presales demo: a narrated tour of the real product, opening on its title card">

### Presales Demos
A narrated walk through captured product screens, retold for a customer, an industry or a use case: their terms, their data examples, their priorities.

<br clear="right"><br>

<img align="right" width="46%" src="docs/assets/readme/guide.png" alt="An interactive guide: the next action highlighted on the real product screen, with the steps and insights beside it">

### Interactive Guides
Hands-on training on the captured screens: the learner performs one action at a time, with the reason behind each step.

<br clear="right"><br>

<img align="right" width="46%" src="docs/assets/readme/playbook.png" alt="An implementation playbook: phases, tasks and the scenario of a first implementation wave">

### Implementation Playbooks
A step-by-step implementation coach, from scope to adoption, for a general audience, an industry or a customer context.

<br clear="right"><br>

## How it works

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/assets/readme/flow-dark-narrow.svg">
  <source media="(max-width: 600px)" srcset="docs/assets/readme/flow-light-narrow.svg">
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/flow-dark.svg">
  <img src="docs/assets/readme/flow-light.svg" width="100%" alt="How it works: 1 Capture a journey in your browser, or install a published reference. 2 Claude turns a recording into a narrated, editable reference. 3 Tailor it for a customer, an industry or a use case. 4 Share one HTML file that opens offline.">
</picture>

You work with Claude in plain language, for example *"Create a demo for a European insurer about governing AI"* or *"An interactive guide on creating business terms"*. Claude asks for what is missing, proposes a plan for your approval, then builds the file.

**No recording needed to start.** Published Reference Bundles contain ready-made Reference Demos and Guide References. Install one during setup and create your first customer demo or guide from it; record your own journeys when you need a product area the bundles do not cover.

## Why teams use it

<table>
  <tr>
    <td width="50%" valign="top"><b>Captured, not mocked up</b><br>Screens come from recordings of the real application, kept as editable HTML rather than screenshots.</td>
    <td width="50%" valign="top"><b>One reference, many audiences</b><br>A reference is tailored per customer, industry or use case; your edits are kept when it is regenerated or updated.</td>
  </tr>
  <tr>
    <td valign="top"><b>Easy to share</b><br>Each demo, guide or playbook is a single HTML file that opens offline in a browser, without a server or sign-in.</td>
    <td valign="top"><b>Grounded in official documentation</b><br>Optional Knowledge Bases of official product documentation, searched on your computer, inform Claude's explanations.</td>
  </tr>
</table>

## Get started

Two ways to install. After installation, Claude guides you through your products, content and first deliverable.

> [!NOTE]
> **Before you start:** a Claude account that includes Claude Code (your company's Claude Team or Enterprise plan, or Pro or Max), Windows 10/11 or macOS 13 or newer, about 2 GB of free space, and permission to install programs.

### Option 1 · One-command installation &nbsp; <img src="docs/assets/readme/badge-recommended.svg" height="18" alt="Recommended">

One command checks your computer, installs what is missing, sets up the Builder and opens Claude Code.

<details>
<summary><b>Windows</b> &nbsp;·&nbsp; 4 steps</summary>
<br>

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

**Next time:** open PowerShell and start Claude Code in the Builder's folder:
```powershell
cd product-experience-builder
claude
```

</details>

<details>
<summary><b>macOS</b> &nbsp;·&nbsp; 4 steps</summary>
<br>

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

**Next time:** open Terminal and start Claude Code in the Builder's folder:
```bash
cd product-experience-builder
claude
```

</details>

### Option 2 · Manual installation

Install each program yourself, then the Builder. Use this when your company does not allow the one-command installation.

<details>
<summary><b>Windows</b> &nbsp;·&nbsp; 8 steps</summary>
<br>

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

[!NOTE]
If only `claude` is not recognized, add its folder to your path, then close and open PowerShell again:
```powershell
[Environment]::SetEnvironmentVariable('Path', [Environment]::GetEnvironmentVariable('Path', 'User') + ";$HOME\.local\bin", 'User')
```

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

</details>

<details>
<summary><b>macOS</b> &nbsp;·&nbsp; 8 steps</summary>
<br>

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

[!NOTE]
If `uv` or `claude` is not found, add their folder to your path, then close and open Terminal again:
```bash
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.zprofile
```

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

</details>

<sub>Something not working? [Troubleshooting](docs/user/INSTALL.md#troubleshooting) · The same steps on one page: [INSTALL.md](docs/user/INSTALL.md)</sub>

## Content to start from

Ready-made **Reference Bundles** (demos and guides) and **Knowledge Bases** (official product documentation) are published on the [Product Experience Hub](https://github.com/mqasem92/product-experience-hub). Claude lists what is currently published for your products and installs what you choose; ask *"What can I install?"* at any time. Your own journeys are recorded with [Product Experience Capture](https://github.com/mqasem92/product-experience-capture), a browser extension for Chrome, Edge, Brave, Firefox and Safari.

> [!IMPORTANT]
> Recordings can contain the data that was on screen. Everything stays on your computer: keep your workspace private, record only what you are authorized to use, and review a recording before you share anything made from it.

## Documentation

<details>
<summary><b>For everyone who uses the Builder</b></summary>

| | |
|---|---|
| [Installation](docs/user/INSTALL.md) | Install on Windows or macOS, step by step |
| [Maintenance](docs/user/MAINTENANCE.md) | Updates, workspaces, moving to another computer |
| [Quick start](QUICK-START.md) | Where things are, and the main requests to Claude |
| [User Guide](docs/user/USER-GUIDE.md) | Every journey with prompts, commands, results and approvals |
| [Reference Bundles](docs/user/BUNDLE-GUIDE.md) | Use, make, share and update bundles |
| [What's new](CHANGES.md) | Each update, and whether you need to do anything |

</details>

<details>
<summary><b>For maintainers and contributors</b></summary>

| | |
|---|---|
| [Solution architecture](docs/architecture/SOLUTION-GUIDE.md) | Capabilities, architecture, validation and limits |
| [Documentation map](docs/README.md) | All documents by audience |
| [Current state](docs/project/CURRENT-STATE.md) | The engine's development checkpoint |
| `CLAUDE.md` | The project rules for Claude |

</details>

<br>

<p align="center">
  <sub>
    <a href="CHANGES.md">Changelog</a> ·
    <a href="https://github.com/mqasem92/product-experience-hub">Product Experience Hub</a> ·
    <a href="https://github.com/mqasem92/product-experience-capture">Product Experience Capture</a> ·
    <a href="https://github.com/mqasem92/product-experience-knowledge">Product Experience Knowledge</a>
  </sub>
</p>
