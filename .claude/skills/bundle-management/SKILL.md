---
name: bundle-management
description: Create, update, review, approve, publish, retire or delete Reference Bundles (.pxbundle) and publish packages on the Product Experience Hub. Use for "create a bundle with the glossary guides", "update the glossary bundle", "add the business term guide to the bundle", "review the incoming bundles", "a colleague sent me a bundle to review", "publish the bundle / Knowledge Package on the Hub", "retire / delete the old bundle", "what bundles do we have". Installing a bundle ("sync my inbox", "I put a bundle in the inbox") is demo-library.
---

# Bundle management

Guide for people: docs/user/BUNDLE-GUIDE.md. Format: docs/contracts/bundle.md. All commands: `node factory/factory.js bundle …`.

**The one rule.** Creating, updating, approving, publishing, retiring and deleting each need the user's approval of one plan. Run the command: it prints the plan and a code, and changes
nothing. Show the plan in your own short words, ask with `AskUserQuestion` (Approve (Recommended) / Change something / Cancel), then run it again with `--approve <code> --statement "<the
user's words>"`. Never approve by yourself, never reuse an answer for another plan. If the plan changed, show and ask again. One question for everything that belongs together.

| Request | Do |
|---|---|
| Create a bundle | Find the references (`library --brief`). Propose a kebab-case id, title and one-sentence description; `bundle create <id> --items a,b --title "…" --description "…"`. Takes about a minute per reference: say so |
| Update, add, remove | `bundle create <id>` (same id: the next version) with `--add a`, `--remove b`, `--title`, or nothing when only a reference changed |
| What do we have / what is in it | `bundle list` · `bundle inspect <bundle> [--preview]` |
| A received bundle | It belongs in `workspace/bundles/incoming/`. `bundle inspect "<file>" --preview`: report contents, problems and remarks, and give the page paths to look at. Then `bundle approve "<file>"`, or say what the contributor should change |
| Retire, delete | `bundle retire <bundle>` or `bundle delete <bundle>`. Recommend retire unless it should never have been shared. Ask in the same question whether to do it on the Hub too, if it is published |

After creating, or before publishing: the user must look at the pages (`inspect --preview`) for names or data of real people; automatic masking can miss them. Read `workspace/NOTES.md` first, if
it exists: a reference listed there as not to be shared must not be published.

## Publish on the Hub (GitHub; only when the user asks)
The Hub is the private repository linked in docs/user/INSTALL.md section 3. Needs `gh` (`gh auth status`). Never change its visibility, never publish anything
but files of `workspace/bundles/<product>/` (bundles) and Knowledge Packages the user names.

1. `bundle inspect <bundle>` must pass. `gh release view <tag> --repo <hub>` must not exist (tag: `<id>-v<N>`; a Knowledge Package: `<id>-kb-v<N>`). A published version is never replaced.
2. Clone the Hub into the scratchpad (never into this project) and follow its `RELEASING.md`: the one standard for titles (`<Product> — Knowledge Base — v<N>`, `<Product> — Reference Bundle — <Name> — v<N>`), release descriptions, product pages and download links. Write the description from what the package really contains (`bundle inspect`; for a Knowledge Package its document list). Show one plan: file, size, sha256, title, full description, catalog change. Ask.
3. `gh release create <tag> "<file>" --repo <hub> --draft --latest=false --title "…" --notes-file <text>`; download it again (`gh release download <tag>` into the scratchpad) and compare sha256. Different: delete the draft, stop.
4. `gh release edit <tag> --repo <hub> --draft=false --latest=false`, then commit the catalog change in the Hub repository: the product page links the new version, and only a new product changes the homepage.
5. Run the check at the end of `RELEASING.md` and report the links. Retire on the Hub: remove the catalog entry, title "(retired)". Delete on the Hub: remove the entry and `gh release delete <tag> --cleanup-tag`. Both only with approval.
