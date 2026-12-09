# AI intelligence: validation records (2026-12-05)

Type: record

Measurements and test narratives taken when reference generation (M05.1), AI refinement (M05.2) and customer demo intelligence (M06) were accepted on 2026-12-05. They describe the state and the test assets of that day (the paths are the earlier layout 1 paths). The implemented mechanisms are described in [AI-INTELLIGENCE.md](../architecture/AI-INTELLIGENCE.md); nothing here is an instruction.

## M05.1 validation
Fixtures: `references/ref-poc-15step` and `references/ref-advanced-34step` (unchanged; checksums compared). Outputs: `review/m05.1/<id>-generated/` (demo.html, studio.html, `_internal/intelligence/`).
- **Blind test** (source titles, narration and chapters excluded): the evidence contains 0 source step titles, 0 narration sentences and 0 chapter titles. Each story was authored by a fresh AI session given only the evidence pack and AUTHORING.md.
- 15-step: 30 steps, 6 chapters, 12/12 visits in recorded order, MODAL 3 / TOOLTIP 27, 27 explanation targets, 9 navigation beacons out of 11 transitions (Next on 2, both without a reliable target, including the sign-in hand-over).
- 34-step: 54 steps, 6 chapters, 25/25 visits, MODAL 3 / TOOLTIP 51, 51 explanation targets, 20 beacons out of 24 transitions (Next on 4: 3 with no reliable target, 1 with a medium-confidence candidate the author did not use).
- Every navigation target agrees with the recorded interaction (9/9 and 20/20).
- Browser checks (`keynote`, `gallery`, `storyline`, `plain`; both demos; all pass):
  - every step renders and every explanation target is visible with its tooltip;
  - every beacon is on its element, visible and not covered;
  - every beacon click lands on the recorded next screen;
  - the screen sequence equals the recording;
  - no network requests and no page errors;
  - the Studio opens the generated reference.
- M01–M04 regressions with the changed player: player, shortcuts, href neutralisation, Studio editing, revert/import, preview, the save → build → reopen lifecycle and final offline HTML. All pass.
- **Not established by tests:** narration quality, storyline quality and visual quality need manual review.

## M05.2 validation
The test ran on an independent copy of the generated 34-step reference, `review/m05.2/ref-advanced-34step-refine-test/` (M05.1 outputs and accepted references unchanged; checksums compared).
1. **Studio edits**, automated as a user would work: three new steps (28 and 29 on the data-set Contains screen, 53 on the Retail Analytics Data overview), each with a picked explanation target and no narration. As in real use, the Studio picked the inner element under the click: #2580 and #2619 are not listed in the evidence; #6108 is. Also a manual title change on step 10. Save wrote revision 1.
2. **Brief** (`--missing`): exactly those 3 steps in scope, 52 KB. The unlisted targets were described by their contents, e.g. #2619 contains "Published" and sits inside the channel description.
3. **AI:** a fresh agent, given only REFINING.md and the brief, wrote the titles and narration ("Every field is a governed asset", "A published, approved definition", "One technical source behind the score").
4. **Apply:** revision 1 → 2, steps 28, 29 and 53 changed (title and narration), demo.html and studio.html rebuilt.
   - An independent comparison of the two revisions found: 57 steps in the same order; only those 3 steps differ, only in title and narration; chapters, every explanation target, every beacon and interaction, and the appearance are identical; the manual title on step 10 is kept.
   - Revision 1 is archived unchanged.
   - demo.html shows the new narration with tooltip and highlight on all 3 steps.
   - The Studio, with revision 1 still in browser storage, reopens at revision 2.
5. **Other requests and safeguards**, on a throw-away copy:
   - a chapter title only: 0 steps changed;
   - a highlight change with `--targets`: only that step's selector changed;
   - a step outside the scope, a target change without `--targets`, and a revision changed after the brief: all rejected with clear messages;
   - a demo without intelligence: evidence extracted once (≈6 s), reused next time (0.1 s).
- **Not established by tests:** the quality of refined narration needs manual review.

## M06 validation
| Customer (public research) | Audience · duration · style | Reference selected | Result |
|---|---|---|---|
| stc, telecom, KSA | executive · 10 min · AI recommended capability | 34-step marketplace → catalog → lineage → quality | 30 steps, 5 chapters, ≈10 min; 25 mechanical steps omitted, 4 beacons → Next; 2,659 replacements (65 entities: data products, term + definition, domains, lineage sources, regions KSA/KW/BH, warehouse, people) |
| Emirates NBD, bank, UAE | business & stewards · 20 min · persona (AI-created: fictional regulatory reporting data steward) | same 34-step reference | 58 steps (54 kept + 4 persona moments), 6 chapters, ≈20 min; 3,359 replacements (99 entities: Exposure at Default, credit domains, core banking lineage, UAE/KSA/Egypt) |
| DEWA, utility, UAE | unknown · unknown · persona (role and objective from the user) | 15-step business glossary | all 30 steps kept (enforced); 855 replacements (32 entities + 19 element texts: utility glossary domains, term Customer Account with new definition, dashboard counts, catalog sources) |

- **Selection:** each run selected and justified its reference and named the alternative it would offer. An MDM / Customer 360 request has no covering reference: it would be reported as not covered, with the 15-step glossary named as the closest.
- **Browser** (keynote and gallery, all three demos): every card shows (30/30, 58/58, 30/30); explanation targets are visible; beacons are unobstructed and land on the next step (7/7, 20/20, 9/9); no network requests or page errors; the Studio opens each as a Customer demo.
- **Consistency:**
  - 0 mapped names not found.
  - Visible reference names that remain: 5, 1 and 0. All are substrings of new names ("Device Inventory Report") or a category heading.
  - No customer's names appear in another customer's demo.
  - No source person names remain in any customer demo. The capturing user's name and two owner names in hidden menus were caught by the new hidden-name section of the pack and mapped.
- **Independence**, tested on throw-away copies:
  - After a reference edit, the customer demo is unchanged on rebuild and on `build` again (byte-identical from the pinned revision).
  - A regenerated reference is refused.
  - A Studio edit on customer A changes only A.
  - The same captured element reads "Telecom…", "Banking…" and "Insurance…" in A, B and the reference.
  - The library references' captures are identical to the original captures.
- **Not established by tests:** narration quality, persona credibility and visual fit of the replaced texts need manual review.
