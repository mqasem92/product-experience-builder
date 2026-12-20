---
name: marketplace
description: The Marketplace: what the Product Experience Hub publishes (Reference Bundles with Reference Demos and Guide References, Knowledge Bases), what of it is installed here, and installing several items in one go, then continuing. Use for "what's on the Hub?", "show me the Marketplace", "what can I download / install?", "what's available for MuleSoft?", "is there anything new for Customer 360?", "get the AI governance bundle", "download the MuleSoft Knowledge Base", "update the bundle"; for the content discovery of a creation request that asks what is available ("I want to create a new demo. What's available?", "which guides can I make?"; INTENT-29), whichever workflow receives it; and the on-demand check before answering or authoring when a request needs content or a Knowledge Base that is not installed (a question about a product without its Knowledge Base here, a recording or demo of such a product, a missing reference). Not for first-time setup (getting-started) or files already in the inbox (demo-library: "sync my inbox").
---

# Marketplace: browse, choose, install, continue

Conversation: `factory/standards/shared/COMMUNICATION.md` defines how to talk to the user (tone, format, questions, progress, delivery, problems); this skill says what to accomplish and ask.
Contract: docs/contracts/distribution.md. Commands run from the Builder's folder and quietly: the user hears what results mean, never command output,
skill names or how things were looked up (COMMUNICATION-1).

**Strictly on demand.** The Hub is read only when the user asks what is available, or when a request needs something that is not installed (below).
Never on a schedule, at the start of a session, or to announce what is new.

## What is read
- The Hub, with what is installed here: `node factory/factory.js get --json --refresh` when the user asked what is available (live), `get --json`
  for the on-demand check (a list from the last 10 minutes is used as it is). Per item: `installed`, `update`, `size`; a bundle's `items` (title,
  type: Reference Demo or Guide Reference, what it shows); a Knowledge Base's `areas` or `summary`.
- The installed references: `node factory/factory.js library --brief` (add `--demos` or `--guides` for one kind).
- The user's products, which come first: `node factory/factory.js start --json` (`steps.configure.products`).

**When the Hub cannot be read** (`errors`): one sentence. With an earlier list (`cached`), show it marked with its date (`checked`) and say that
downloads need the connection back; without one, say that nothing could be read. Installed content works as always. GitHub's limit for requests
without sign-in: say when it ends, if the message says so.

## Browse (the user asks what is on the Hub)
Everything published, by product, the user's products first; a product with nothing published is one line ("MuleSoft: no Reference Bundles yet;
start from your own recording"). A bundle is one row: its title, its references by kind and title in a few words, its size, its status. Presented as
a catalog (COMMUNICATION-4, catalogs and choices); what can be chosen is what is not installed or has an update. Install the choice, then continue.

## Discovery for a request (INTENT-29)
The user wants to make something and asks what is available ("I want to create a new demo. What's available?"). Before any creation question:
1. The references of the requested kind, in one catalog: the installed ones (✓ Installed) and the published ones not installed (Download, with the
   bundle's size; a bundle with several references shows them under one number, since it installs as one). Products the user works with first.
   Knowledge Bases are not part of this list (the on-demand check covers them).
2. One selection question: which references to build on, several allowed for a demo or a guide. A recommendation, when one fits the request better,
   comes first.
3. A downloadable choice is installed first; then the workflow continues (customer-demo, interactive-guide) with its own questions, the content
   question already answered (INTENT-28).

## Install, then continue
- Bundles: `node factory/factory.js get bundle <id>` for each, one after the other (seconds each). Changes the user made in the library are kept.
- Knowledge Bases: `node factory/factory.js get knowledge <id>` (several minutes each on a slow connection). Run them in the background, chained in
  one command, and say once how long it may take. When `runtime` is false, installing one needs the search tool first: say so once and offer the
  getting-started step `runtime`; offer no Knowledge Base download until then.
- A product new to the user (a Knowledge Base or bundle of a product not in their products): `node factory/factory.js start --products <their ids
  and the new one>`.
- A failed download: say why in a sentence and continue with the others; the command names the manual link.
- Afterwards one short summary of what is now installed, then **continue**: the request that led here, exactly where it stopped, with every
  answer already given kept (INTENT-28). After a plain browse: two or three things the user can now make, as prompts (COMMUNICATION-20).

**A Knowledge Base the next work depends on (wait for it).** Answers and authored content that rest on a Knowledge Base wait until it is installed
(the background command finished, `node factory/factory.js knowledge` lists it). Work that does not depend on it goes on meanwhile: discovery
questions, the brief, preparing references, importing a recording. Say what is waiting in one line; never answer from the web in the meantime and
then again from the documentation. It is searchable in this session as soon as it is installed (name it in `knowledge_bases`).

## The on-demand check (from another workflow)
Installed content comes first; the Hub is checked only when the request needs something that is not installed:
- **Content:** the library search (`library "<words>" --demos|--guides`, `customer library --brief`) finds no reference for the request's topic
  or product, or covers it only partly.
- **Knowledge Base:** the request concerns a product whose Knowledge Base is not installed (a question about it, a recording or reference of
  it, an experience about it). The product comes from the recording's or reference's products, or from the product names and aliases in
  `knowledge/ecosystems.json`.

Then match the Hub's list by product and by meaning against the items' titles and descriptions:
- **Published:** offer it once, in one question: what it adds for this request, what it contains and its size; "Install and continue" or
  "Continue without". Installed: continue the original request. Declined: continue without it and do not offer it again in this conversation.
- **Not published, or the Hub cannot be read:** continue as before (PRODUCT-DOCS-15): the web and the recording for product knowledge; for
  content, say that no reference covers it yet and that a recording can.
- An authoring subagent never offers or installs: the main session checks before it starts authors.

## The hint (when the Hub was not read)
When installed references are listed without the Hub (a request that did not ask what is available), one short line may follow if the installed
ones do not cover the request well: "More may be published on the Hub: say *show the Marketplace*." At most once per conversation, and never after
the user has seen the Hub's content or chosen what to make.
