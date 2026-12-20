---
name: getting-started
description: Set up the Product Experience Builder on this computer and get the user to their first experience: installation, products, Knowledge Bases, ready-made Reference Bundles, Product Experience Capture. Use for "Get started" (the installer opens Claude Code with it), "install the Builder", "set it up for me", "set up the Product Experience Builder", "finish the setup", "continue the setup", "add a product", "I work with MuleSoft now", "install the Capture extension", "set up recording in Edge", "what can I install?", "download the Knowledge Base", "get the Customer 360 bundle". Not for updating the Builder itself (maintain-installation) or installing files already in the inbox (demo-library: "sync my inbox").
---

# Getting started: setup, configuration, first experience

Conversation: `factory/standards/shared/COMMUNICATION.md` defines how to talk to the user (tone, format, questions, progress, delivery, problems); this skill says what to accomplish and ask.

Contract: docs/contracts/distribution.md. All commands run from the Builder's folder (`node factory/factory.js …`). Everything offered comes from
what is published at that moment (the Hub and Capture releases) and what is installed here: never name a product, version, size or count
that the command output does not show. Checks and commands run quietly: the user hears what a result means for them, never raw tool output or
diagnostics (a "not a git repository" answer to a location check is simply the expected result).

**The checklist is the guide.** `node factory/factory.js start --json` recognizes every step from what is there (resumable: an interrupted setup
continues where it stopped, nothing done is repeated) and names the one next step (`next.step`). Run it at the beginning, and again after each step.
The user sees progress in their terms, not the checklist itself.

| `next.step` | What to do |
|---|---|
| `node` | Node.js 24 or newer is missing (normally the installer took care of it): ask once, then Windows `winget install --id OpenJS.NodeJS.LTS -e`, macOS `brew install node` or the LTS version from nodejs.org |
| `setup` | The installation is not finished (normally the installer ran it): `node factory/factory.js setup` in the background (a few minutes; say so first). Ask the product question meanwhile. When the knowledge runtime was set up only now, the documentation search tools of this session did not start: the user types `/mcp` and reconnects `product-knowledge` (say it once, in a code block) |
| `products` | Ask which products the user works with: one multi-select question, the products from `products` (those with published content first, each with what is published for it in a few words; products without published content: "start from your own recordings"). Then `start --products <ids>` |
| `runtime` | Knowledge Bases need uv (a small Python tool manager). Ask once, saying what it is for and that everything else works without it. Windows: `winget install --id astral-sh.uv -e --accept-package-agreements --accept-source-agreements`; macOS: `brew install uv` when Homebrew is there, otherwise `curl -LsSf https://astral.sh/uv/install.sh \| sh`. Then `setup` again (it downloads the runtime and its search model). Declined: continue without Knowledge Bases and say what that means (explanations from the web and the recordings, without the official documentation on this computer) |
| `knowledge` | `get knowledge <id>` for each (sizes from the checklist; several minutes each on a slow connection: run in the background and say so). A Knowledge Base is searchable as soon as it is installed, in this session: the search server's introduction may still say "none yet", so name it in `knowledge_bases` (or list them) rather than relying on that introduction |
| `bundles` | Offer the published Reference Bundles of the chosen products: one multi-select question, each with its title, its size, its summary in a few words and what it contains. A Reference Demo is reusable, ready-to-explore content of the real product, which can be tailored into a Presales Demo for a customer, an industry or a use case; a Guide Reference is the same for Interactive Guides. Recommend bundles for starting without recording anything. Then `start --bundles <ids>` (or `none`) and `get bundle <id>` for each chosen |
| `capture` | Ask whether the user will record their own journeys ("later" is a fine answer: ready-made content needs no recording) and in which browser, offering only those in `steps.configure.capture.browsers` (installed on this computer). Chrome, Edge and Brave keep Capture installed; Firefox (and Safari on a Mac) load it only until the browser closes, so it is added again after each start: say that in the option itself, and recommend a browser that keeps it when one is installed. Then `start --capture <browser or later>` and `get capture <browser>`; show the browser steps it prints as a short numbered list, ask once whether Capture now shows in the browser, and when the user confirms, `start --loaded`. Capture already in use (a recording made with the newest version) or already in its folder for that browser: nothing to install again, do not repeat steps |
| `create` | Done: a short summary (where the Builder and the workspace are, what is installed; Capture as downloaded, confirmed in the browser, or not confirmed) and two or three first experiences the library supports now (from `can_make`, COMMUNICATION-20), as prompts the user can say. With Knowledge Bases installed, one of them is a product question asked directly ("What is Reference 360?"): it needs no recording or reference. |

**Install location.** The Builder is where its folder is (the installer's default: the home folder); the checklist's `installation` and `workspace` are said once, in full, near the start.
Never clone or install a second copy: a request to install it again in a folder that is or contains a Builder continues the setup there.

**Problems.** A failed download says why and gives the link for a manual download (the command prints both): pass it on in the user's words,
continue with the remaining steps, and return to it at the end. GitHub's limit for requests without sign-in: say when it ends; meanwhile the last
list is used (`catalog_errors`). A company proxy: Node.js needs `NODE_USE_ENV_PROXY=1` with `HTTPS_PROXY` set; otherwise the manual links.
An Intel Mac: the Knowledge Bases' release notes may exclude it; read the release page the command names before offering one.

**Later.** The same skill adds a product (`start --products <all ids, old and new>`), a Knowledge Base, a bundle or Capture for another browser at any
time; `get` shows what is published and what is installed. `get --refresh` asks GitHub now when the user knows something was just published.
