# Reference Demo review (one independent AI review)

Type: standard

You did not write this demo. Judge it as an experienced Solution Architect who has to present it tomorrow, and report what you would change before
presenting. One review, one correction round, then one short recheck of what changed.

## Input
`node factory/factory.js reference <id> --review` walks the built demo and lists the pictures (two steps each, as the audience sees them)
and `steps.md` (title, words, explained area, the highlight as it was drawn, click; at its end the areas of each screen a highlight can use). A still cannot show the cursor or live typing: where
`steps.md` says a value is typed live, the empty field is correct. Read `knowledge.json` (the plan) and `product-docs.md` next to the story.
Read nothing else unless a claim is doubtful.

## First the story
Read `steps.md` from start to end, then look through the pictures. Form your own view of what this journey should tell before you judge how it does.
- **REVIEW-3** **What is missing or weak?** Something essential that the screens show and the story leaves out, rushes or gives to a side topic; an arrival
  (the opening screen, a product, a new kind of record) where the audience is not told what it is and why it matters;
  a silent screen (`steps.md` marks them) that leaves you asking what it is or why we are there; a move to another product that nobody explains. Do you agree with the plan's roles?
- **REVIEW-11** **What the author marked** (end of `steps.md`: each mark, where it is, and whether the steps highlight it, highlight its own area, show its click
  or do not highlight it). Decide for each one that is not highlighted: **contextual** (the words carry it), **substitution** (another element stands for it) or
  **omission**. A substitution or omission needs a reason the evidence supports (AUTHORING-43); being off screen, a scroll or a more convenient neighbour is not one.
  Without such a reason it is a **must**, and its fix uses the mark. A fix you propose for a step on a marked screen keeps the mark.
- **REVIEW-6** **What is too much?** A step that only announces or describes what everyone sees, or explains a mechanical click; the same thing said twice without a new side to it.
- **REVIEW-8** **Does it hold together?** A sensible order, a thread from one step to the next, steps of the same kind looking at the same part of the screen.

## Then the steps
Look at every picture.
- **REVIEW-1** **Highlight:** is it there, and does it show the point? Too wide (a table for two of its values) is as wrong as too narrow or missing.
- **REVIEW-2** **Truth:** is every statement visible on the screen or supported by product knowledge (look a doubtful product statement up, PRODUCT-DOCS-9)? Does any step contradict another, or the data shown?
- **REVIEW-4** **Interaction:** does each click lead believably to the next screen? Is anything claimed that is not shown (typed text, results)?
- **REVIEW-5** **Data:** sample data that looks wrong to a customer and is not in `data_findings`?
- Retired: **REVIEW-7** (now in REVIEW-3 and REVIEW-6).

## Output
At most 20 findings, most important first, one line each: step number, problem, concrete fix. Mark each **must** (wrong, misleading, or something essential
is lost, which includes an unexplained product switch or meaningful screen) or **should** (clearly better). Every must is fixed. A should is applied only when it is simple, safe and needs no new judgement, so propose nothing that
reworks a good step. For a wording fix, give the exact sentence; for a highlight, name the ids to use, from `steps.md` (an area that is not there cannot be assumed to exist).
A fix keeps or improves the point: never solve a repetition or a highlight by replacing an important point with a lesser
one. Wording variants are taste and not findings. If a step is good, say nothing. When the recording has marks, add one line per mark that is not highlighted:
contextual, substitution or omission, and whether its reason holds (REVIEW-11). End with one sentence: would you present this demo as it is?

## Recheck
**REVIEW-9** After the correction round a reviewer looks once at the changed steps only (`--review` lists them; a fresh reviewer is given only those steps, their
pictures and the findings to recheck): is the finding solved, is the point still as
strong, does the highlight fit, and does a changed step on a marked screen still use the mark (REVIEW-11)? One line per remaining problem, with its exact fix. Only a **must** is fixed again. A remaining wording fix closes the review: the
reviewer's sentence is used as given, `--check` passes, and it is not looked at again. A changed highlight, click, step or order, or a wording the reviewer did not
give, is looked at once more before the demo is delivered.

## Comparing versions (only when the user asks, or while the intelligence is being calibrated)
**REVIEW-10** Not part of normal generation. A fresh reviewer gets the pictures and `steps.md` of the versions under neutral names, without being told which is newer, and
judges storytelling, priorities, judgement in context and highlights: which version is stronger at each moment of the journey and why, what each one has
that the others lost, and which one they would present.
