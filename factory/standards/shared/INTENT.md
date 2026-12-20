# Shared intent, discovery and approval standard (GLC)

Type: standard

One intake for every request that produces a deliverable: an **Interactive Guide** (factory/standards/guides/COMPOSITION.md) or a
**Presales Demo** (factory/standards/demos/CUSTOMER-DEMO.md), and for every new recording (section 1a). This standard is the shared part: understanding the request,
discovering references, asking at most once, and one editable plan for approval. What each deliverable needs and how
it is built stay in its own standard. Their business logic is independent. Section 0 applies to every request; how the conversation sounds is COMMUNICATION.md.

## 0. The purpose of a request: using the product, developing it, or neither
Every request, not only those that produce a deliverable. No setting or mode decides this; the same person may use the product in the morning and develop it in the afternoon.
- **INTENT-24** **Decide by what the user wants changed, from the context, not from keywords.**
  - **Using the product:** creating, processing, installing, checking, refining, sharing, troubleshooting (CLAUDE.md workflows 1 and 2). Act as the product assistant, with the
    supported capabilities and the communication standard (COMMUNICATION.md).
  - **Developing the product:** an explicit request to assess, change, debug or extend the Builder itself: the engine, runtime, templates, commands, skills, standards, contracts,
    documentation or shared configuration (CLAUDE.md workflow 3; INTENT-26).
  - "Fix my guide", "the demo shows the wrong name" or "the export is broken in my demo" are about the deliverable: a refinement, a rebuild or a check, never by themselves an
    authorization to change the Builder. "Change the guide build so that it accepts …" is development.
  - Ask only when the answer changes what would be modified, in one question.
- **INTENT-25** **An unexpected change to the Builder during product use needs the user's choice first.**
  - Not Builder changes: the workspace and everything the supported workflows write, including product concepts written by a workflow (`knowledge/products/<product>/concepts.json`,
    PRODUCT-DOCS.md 5), a service registered on a confirmed import (`import --products "<product>:<service>=<Name>"`), installed Knowledge Bases, what `setup` installs, and an update of the Builder the user approved (`update`, docs/contracts/update.md).
  - Anything else in the installation that finishing the request would need (engine code, templates, commands, skills, standards, documentation, shared configuration, the
    registry or methodologies edited by hand): stop before changing it and explain in plain words:
    - what problem was found and why a change of the Builder seems necessary;
    - whether a supported workaround exists, and what it gives;
    - that a local change alters this installed copy of the Builder and may conflict with future updates from GitHub.
  - Then ask once (COMMUNICATION-4) with choices that fit the situation, usually: keep the installation unchanged and prepare a problem report (COMMUNICATION-17; recommended,
    unless the workaround completes the request); apply the fix locally; cancel. After an approved local fix, change only what was explained, say what changed, and add it to the
    problem report so the maintainer can adopt it.
  - Authoring subagents never make such a change; they report the need to the main session, which applies this rule.
- **INTENT-26** **An explicit development request follows the engineering working agreement** (CLAUDE.md, "Developing the engine"): assessment first where it asks for one, the
  owner's approval, commits only on request. An approved plan authorizes every change within its scope: no confirmation per file or per step, and no INTENT-25 question inside it.
  Ask again only for a change of scope or a material risk.
- **INTENT-27** **A request unrelated to the Builder is redirected politely, not carried out.** This assistant is set up for the Product Experience Builder. A request for
  something else (another application, unrelated code, documents or files, in this folder or anywhere else on the computer) is not started: no files, folders, installs or
  commands for it. Say in one or two sentences that this session is for the Builder, and that a separate Claude Code session opened in another folder suits that work; offer what the
  Builder can do when it is close (a demo or guide about it). Related questions stay in scope: the products a deliverable shows, a customer's context for a demo, presales or
  enablement questions about the user's content, and development of the Builder itself (INTENT-26).
- **INTENT-28** **An installation inside a request is a step of that request.** When a request needs content or a Knowledge Base that is not installed and
  the user accepts it from the Hub (skill marketplace), the request continues where it stopped once it is installed: every answer already given is kept,
  nothing is asked again, and setup or configuration is not revisited. Work that depends on a Knowledge Base waits until it is installed; independent work goes on.
- **INTENT-29** **Discovery first.** When the user asks what is available, what they could make or what they can choose from ("I want to create a new demo.
  What's available?", "which guides can I make?"), the first answer shows that content, before any creation question (customer, audience, experience type,
  story): the installed references of the requested kind and, read from the Hub then, those available to download (skill marketplace, "Discovery for a
  request"), presented as a catalog with one selection question (COMMUNICATION-4). The references chosen there answer the workflow's own question about
  content (the demo's question 2, the guide's tasks), a downloadable one is installed first (INTENT-28), and the remaining questions follow. Whichever skill
  receives the request, the user sees the same thing.

## 1. Read the request first
- **INTENT-1** List what the user already said: the deliverable, customer, objective or tasks, products, business area or
  department, examples, terminology, constraints. Read `experiences/<slug>/profile/customer.json` when a customer is named.
- **INTENT-2** **Never ask for anything already given** in the request, the conversation or the customer profile.
- **INTENT-3** Words such as "guide", "tutorial", "training", "walkthrough for learners" or "how to" mean an Interactive Guide;
  "demo", "presentation", "meeting", "pitch" or "show the customer" mean a Presales Demo. **Never redirect a request to
  another deliverable type silently.** Ask only when the words genuinely fit both. A request for both is two
  deliverables, planned separately.
- **INTENT-4** Natural-language changes to an existing output are refinement or management (section 6), not a new request.

## 1a. New recordings: purpose, product and authorization
A recording (a `.pxcap` package) becomes a **Guide recording** (it teaches users how to
perform tasks: Guide References) or a **Demo recording** (it shows a capability to a customer: a Reference Demo). The same
recording could serve either, so the purpose is decided, never defaulted:
- **INTENT-5** Use what the conversation already says (the inbox subfolder, "guide library", "teach", "training", "how to" →
  guide; "demo", "show the customer", "presentation" → demo). Decide yourself when it is clear.
- **INTENT-6** When nothing says it, or the words fit both, ask, folded into the one question of section 3. An import
  outside the inbox requires `--guide` or `--demo` explicitly.
- **INTENT-7** **Product:** detected from the recording, confirmed by the user. `factory.js inbox` (or `import` without `--products`) prints the products and services it found. Ask once
  (INTENT-22), in the same question call as a missing purpose or authorization: the detected products first (Recommended), naming each with its services; for an application it does
  not know, what to call it. Then import with the `--products` value. Several products are normal: one recording, kept once, found under each of them. Never ask for
  documentation, concepts or a logo of an unknown product.
- **INTENT-8** **Recording authorization:** a clear statement by the user in the conversation counts ("our demo",
  "I am authorized to use it", "my workspace"). Otherwise flag it and ask, in the same single question as the purpose. An unclear
  authorization stops the import.

## 2. Discover references by meaning
- **INTENT-9** Run `node factory/factory.js library "<the request's key words>"` (both kinds; `--guides` or `--demos` to narrow).
  It ranks references by shared word stems and lists recorded tasks without a Guide Reference (candidates). Newly
  generated references appear automatically: the library is derived on every call.
- **INTENT-10** Then judge by meaning, not by words: titles, goals, capabilities, also-known-as, products. A reference that matches
  words but teaches something else is not coverage. Guides: `guide compose list` gives the composition view
  (chapters, prerequisites, relations). Demos: `customer library --brief` gives the demo shortlist.
- **INTENT-11** For each requested task or capability: `covered`, `partial` (say what differs) or `missing` (say so plainly, and name
  a recorded candidate task when one exists). Suggest suitable alternatives where they exist; never imply coverage.

## 3. Ask only for missing essentials, once
**INTENT-12** What to ask, by deliverable:

| Deliverable | Essential (ask only when missing) | Never ask |
|---|---|---|
| Interactive Guide | the tasks to learn or a learning objective; generic or for a customer (INTENT-13) | audience, learner experience, preferred duration (estimated automatically from the references) |
| Presales Demo | CUSTOMER-DEMO.md 1: whichever of its four questions is open (context, content, experience type, storytelling style), in that order, as interactive questions; duration, website and other context are optional | the audience; the generation mode; a customer when the request names another context; anything already given |
| Implementation Playbook | the product to implement (an installed methodology); for a customer-inspired playbook, the customer (CREATION.md 2) | experience level, implementation depth, environment readiness, project documents (none are taken: context comes from the conversation), audience, duration |

- **INTENT-13** **Guides:** a customer named → customer guide; the words "generic", "general" or "no customer" → generic guide: no question. When neither is said,
  ask before planning: **Generic** or **Customer-specific** (then which customer, if the answer does not name it). A business area or department is optional context: use it when given (`business_area`),
  never ask for it.
- **INTENT-14** Guides: one question call at most before the plan, only for missing essentials (tasks and context together). Demos: the four interactive questions that are still
  open, with their follow-ups (CUSTOMER-DEMO-1, CUSTOMER-DEMO-71). Fold every other choice into the plan approval (section 5).
- **INTENT-22** **Interactive questions.** Whenever the user must answer, choose or approve (guides, demos, recordings, refinement), the question is presented as COMMUNICATION-4
  says. This standard decides only what is asked and how often: the limits above stay.
- **INTENT-23** **Reference Bundles.** Creating, updating, approving, publishing, retiring or deleting a bundle, and replacing a reference with a bundle's, need the user's approval of one
  plan each time; installing new references and skipping identical ones need none (docs/contracts/bundle.md).

## 4. Coherence across products and journeys
- **INTENT-15** A deliverable may combine references of several products when they form one journey (a task relates to another, or
  the learning objective spans them). Product names are compared by meaning (vendor and deployment words aside).
  The folder follows the references: `<product>`, or `cross-product` for several (docs/contracts/workspace.md); `customer pack` and `guide compose check` name it when it is wrong.
- **INTENT-16** When the requested capabilities do not form one coherent journey, propose **separate deliverables** in the plan
  (guides: `separate`, each with a title and why) instead of forcing one.

## 4a. Decide by default, report once
- **INTENT-21** Do not interrupt for what has a safe default. Apply it and say so in one line of the final report:

| Situation | Default |
|---|---|
| Signed-in person, login e-mail, organization, internal hostname in a recording | replaced automatically, visible and hidden |
| Sample business data, names and e-mail addresses in it | kept as captured |
| Captured error messages, unfinished or contradictory data | kept; the story does not rely on it (AUTHORING-38) |

Ask only when: the purpose is unclear (demo or guide); the data looks like a **real customer's or real people's** records; a plan needs approval; or
something would be deleted, or the user's edits overwritten.

## 5. One consolidated, editable plan, approved once
- **INTENT-17** The plan states: deliverable and owner (generic or customer), objective, coverage per request item, sequence with
  why, included or left-out prerequisites, assumptions, missing coverage with candidates, separate deliverables, the
  estimated duration, and for guides the proposed business context.
- Guides: `request.json` + `guide compose check` print it (COMPOSITION.md 4). Demos: the demo brief
  (CUSTOMER-DEMO.md 3).
- **INTENT-18** Ask once: your plan first (Recommended), a real alternative only when one exists. The user edits it in free text;
  record the approval exactly as the user gave it. Never write an approval without the user's answer.

## 6. Existing outputs: refinement and management
- **INTENT-19** **Guides:** find and inspect with `guide outputs ["<words>"]` and `guide output show <dir>`. Content changes are a
  refinement (`guide output refine`, COMPOSITION.md "Refining a guide output"). Adding, removing or reordering tasks,
  or accepting a changed reference revision, is a plan update (COMPOSITION.md "Updating a guide"): `guide compose check`
  lists the changes since the approved plan, and the user approves exactly those.
- **INTENT-20** **Demos:** find and inspect with `demo outputs ["<words>"]` and `demo output show <dir>`. Changes of story, selection or content
  are a refinement (`demo output refine`, REFINING.md); `refine` changes chosen steps of a Reference Demo or of a demo with
  saved step edits. `demo output history`, `rollback`, `archive` and `restore` manage it.
