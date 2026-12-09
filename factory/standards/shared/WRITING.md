# Guide writing standard (naming, capitalization, voice)

Type: standard

This standard covers interactive guides: Guide Reference authoring (`GUIDING.md`) and composed guides
(`factory/standards/guides/COMPOSITION.md`). It is written into the content, never applied by CSS capitalization. Presales demos
keep their own standards (`AUTHORING.md`, `NARRATION.md`).

## Capitalization
**WRITING-1** Capitalization by text type:

| Text | Case | Examples |
|---|---|---|
| Guide title (composed guide) | Title Case | Set Up a Glossary Domain and a Governance Policy |
| Task title (`story.json` `title`; a composed guide's task title) | Title Case | Create a Glossary Domain · Create a Governance Policy |
| Chapter title | Title Case | Define the Domain · Assign a Data Owner |
| Step title, group title | Sentence case | Choose the Domain asset type · Set the parent |
| Instructions, learning insights, introduction, transitions, completion | Sentence case | In **Name**, type **HR Domain**. |
| Button labels and other interface text we write | Sentence case | Start the guide |

- **WRITING-2** **Title Case:** capitalize every word except minor words (a, an, the, and, but, or, nor, for, so, yet, as, at, by, in,
  of, on, per, to, up, via, from, into, with, over, than) unless they come first or last. A verb particle may be
  capitalized: Sign In, Set Up. Capitalize each part of a hyphenated word.
- **WRITING-3** **Official capitalization always wins:** product names (Data Governance and Catalog, IDMC), acronyms (CDE, SAML)
  and native UI labels exactly as the screen shows them (**New**, **Business Glossary**, **SR_cus_Data Steward**), in
  every case style.

## Titles
- **WRITING-4** Concise, meaningful and action-oriented: a verb and its object ("Create a Governance Policy", "Define the Domain").
  Task and chapter titles: at most about 6 words. Step and group titles: at most 42 characters (GUIDING.md).
- **WRITING-5** **Intelligent rephrasing:** a title does not have to reuse the reference's or the recording's words. Choose the
  clearest professional wording for the learner and the title's role in the guide, as long as it keeps the actual
  meaning and scope and the official product terminology. A foundational task can be named by its role: a sign-in and
  navigation task at the start of a larger guide can be "Getting Started"; "Relate the policy to a term" can become
  "Link the Governed Term". Never broaden or narrow what the task really does.
- **WRITING-6** Consistent: the same verb for the same kind of action across a guide (Create, Define, Assign, Review).
- **WRITING-7** **Don't repeat the product name** in task and chapter titles when the guide already names the product. Keep it only
  where the product is the object of the task ("Sign In and Open Data Governance and Catalog").

## Guide titles (composed guides)
- **WRITING-8** Name the **collective learning objective** of the selected tasks, not their list: "Data Governance Essentials",
  "Business Glossary Fundamentals", "Onboard a Data Source". Never string task titles together ("Create X and Y"). The
  strategy is the same for 2 or 20 tasks: find what the tasks together enable, at the level the learner would search for.
- **WRITING-9** Accurate to the requested scope: don't promise more than the tasks teach. At most about 6 words, Title Case.
- **WRITING-10** A single-task guide keeps its task title.

## Summaries: introductions, transitions, completion, outcomes and achievements
**WRITING-11** These texts frame the learning; they teach the **capability**, never the recorded scenario.
- **WRITING-12** **No sample content:** sample names, business terms, descriptions, people, dates and configuration values (the
  content choices, entered values and chosen options) stay in instructions, examples and insights where they illustrate
  an action. Not in the goal, outcome, achievements, next steps, prerequisites, opening, task card, transition or
  completion. ("Create a governance policy", not "Create the Agent Data Standard policy".)
- **WRITING-13** **Concise:** an introduction, transition, outcome or completion description is one or two short sentences (about
  45 words at most; transitions and completion about 40) on the learning value. Don't enumerate the tasks (the opening
  lists them), repeat the learning path, narrate the recording, or explain how the guide was composed (references,
  separate examples, recordings).
- **WRITING-14** **Completion:** a short title (≤ about 6 words) and a description of the capabilities acquired, not the steps.
- **WRITING-15** **Achievements (`task.achieved`):** 2–4 consolidated capabilities at the right level of abstraction, each about 10
  words at most: "Created and defined a governance policy", "Established governance relationships", "Assigned policy
  accountability". Not every field, click or value.
- **WRITING-16** **Prerequisites and next steps:** the same level: capabilities and access ("Permission to create policies"; "Define
  approval workflows for policies"), not sample assets or values.
- **WRITING-17** Valuable technical depth belongs in the learning insights; conciseness here never shortens them.

## Voice
- **WRITING-18** Plain, professional English. Short sentences, second person, present tense. No marketing language.
- **WRITING-19** Teach what the evidence shows: the recorded screens and interactions, plus reliable product knowledge
  (`PRODUCT-DOCS.md`). No invention (PRODUCT-DOCS-4, PRODUCT-DOCS-5): never invent product behaviour, navigation or
  relationships between tasks.

## Checks
`factory/content/writing.js` checks this deterministically and product-neutrally:
- **Guide References:** task, chapter, step and group titles, and product repetition, give warnings in
  `guide build --check` and `report.md`. Correct them in place with `guide refine` (G3.1c).
- **Composed guides:** the guide, task and chapter titles that `composition.json` sets must be Title Case (error); a
  repeated product name, a title over about 6 words or a guide title that strings task titles together is a warning.
  Restated titles are listed ("original" → "new") for the reviewer, who checks that the meaning and scope are kept.
  The introduction, transitions and completion must be one or two short sentences within their word limits, name no
  sample content and not narrate how the guide was made (errors).
- **Summaries of Guide References** (`guide build --check`, warnings so existing references keep building): sample
  content in the goal, outcome, achievements, next steps, prerequisites, opening or completion; a long opening,
  completion or outcome; achievements outside 2–4 items or over about 10 words.
