<!--
Type: reference
The GitHub landing page of the Product Experience Builder. Visuals: docs/assets/readme/ (made from published content).
-->

<p align="center">
  <img src="docs/assets/readme/hero.png" width="100%" alt="Product Experience Builder: real product journeys, turned into experiences that sell, teach and deliver. A presales demo, an interactive guide and an implementation playbook, made from the same recorded product.">
</p>

<p align="center">
  <a href="#install-with-claude"><img src="docs/assets/readme/button-claude.svg" height="48" alt="Install with Claude (recommended)"></a>
  &nbsp;
  <a href="#manual-installation"><img src="docs/assets/readme/button-manual.svg" height="48" alt="Manual installation"></a>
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

### Install with Claude

Recommended. Claude checks your computer, asks before installing anything, and guides you to your first experience. It picks up where it stopped if the setup is interrupted.

1. Install [Claude Code](https://claude.com/claude-code) and sign in.
2. Open it in the folder where the Builder should live, for example your Documents folder. Claude installs it into a `product-experience-builder` folder there and tells you the full path.
3. Paste this:

```text
Set up the Product Experience Builder in this folder, following
https://github.com/mqasem92/product-experience-builder/blob/main/docs/user/SETUP-WITH-CLAUDE.md
```

With your approval, Claude installs what is missing (Git, Node.js), sets up the Builder, asks which products you work with, installs their Knowledge Bases and the Reference Bundles you choose, and, if you will record, prepares Product Experience Capture for your browser. How long it takes depends mostly on your connection: the downloads are the largest part.

### Manual installation

<details>
<summary><b>Step by step</b>, for those who prefer the terminal</summary>
<br>

You need [Node.js](https://nodejs.org) 24 or newer, [Git](https://git-scm.com) and [Claude Code](https://claude.com/claude-code). [uv](https://docs.astral.sh/uv) is recommended, for searching official product documentation.

```text
git clone https://github.com/mqasem92/product-experience-builder.git
cd product-experience-builder
node factory/factory.js setup
node factory/factory.js get
```

`get` lists the Knowledge Bases, Reference Bundles and recorder versions you can install; `get knowledge <id>`, `get bundle <id>` and `get capture <browser>` install them. Then open Claude Code in the folder (`claude`) and say *"What can I make?"*. The full walkthrough: [docs/user/INSTALL.md](docs/user/INSTALL.md).

</details>

## Content to start from

Ready-made **Reference Bundles** (demos and guides) and **Knowledge Bases** (official product documentation) are published on the [Product Experience Hub](https://github.com/mqasem92/product-experience-hub). Claude lists what is currently published for your products and installs what you choose; ask *"What can I install?"* at any time. Your own journeys are recorded with [Product Experience Capture](https://github.com/mqasem92/product-experience-capture), a browser extension for Chrome, Edge, Brave, Firefox and Safari.

> [!IMPORTANT]
> Recordings can contain the data that was on screen. Everything stays on your computer: keep your workspace private, record only what you are authorized to use, and review a recording before you share anything made from it.

## Documentation

<details>
<summary><b>For everyone who uses the Builder</b></summary>

| | |
|---|---|
| [Installation](docs/user/INSTALL.md) | From nothing to the first demo or guide; updates and problems |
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
