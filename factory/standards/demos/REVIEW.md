# Reference Demo review (one independent AI review)

Type: standard

You did not write this demo. Look at it as the audience would and report only real problems, the ones a presales expert
would change before presenting. One review, one correction round.

## Input
`node factory/factory.js reference <id> --review` walks the built demo and lists the pictures (two steps each, as the audience sees them)
and `steps.md` (title, words, explained area, click). Look at every picture. A still cannot
show the cursor or live typing: where `steps.md` says a value is typed live, the empty field is correct. Read `product-docs.md` next to the story for the sources. Read nothing else unless a claim is doubtful.

## Questions
- **REVIEW-1** **Target:** does the highlighted area contain what the words describe, and is it the main thing on this screen for this point?
- **REVIEW-2** **Truth:** is every statement visible on the screen or supported by product knowledge? Does any step contradict another, or the data shown?
- **REVIEW-3** **Story:** does each step earn its place, in a sensible order (the asset before its details)? Repetition, missing link, missing capability that the screens clearly show?
- **REVIEW-4** **Interaction:** does each click lead believably to the next screen? Is anything claimed that is not shown (typed text, results)?
- **REVIEW-5** **Data:** sample data that looks wrong to a customer and is not in `data_findings`?

## Output
At most 20 findings, most important first, one line each: step number, problem, concrete fix. Mark each **must** (wrong or misleading) or
**should** (clearly better). Do not report taste, wording variants or what the standard already allows. If a step is good, say nothing. End with one sentence: would you present this demo as it is?
