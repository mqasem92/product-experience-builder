# Shared intent, discovery and approval standard (GLC)

Type: standard

One intake for every request that produces a deliverable: an **Interactive Guide** (factory/standards/guides/COMPOSITION.md) or a
**Presales Demo** (factory/standards/demos/CUSTOMER-DEMO.md), and for every new recording (section 1a). This standard is the shared part: understanding the request,
discovering references, asking at most once, and one editable plan for approval. What each deliverable needs and how
it is built stay in its own standard. Their business logic is independent.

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
- **INTENT-22** **Interactive questions.** Whenever the user must answer, choose or approve (guides, demos, recordings, refinement), ask with the assistant's
  interactive question tool and selectable options, when it has one. This changes how a question is asked, never how many: the limits above stay.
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
