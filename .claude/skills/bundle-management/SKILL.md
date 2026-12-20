---
name: bundle-management
description: Create, update, review, approve, publish, retire or delete Reference Bundles (.pxbundle) and publish packages on the Product Experience Hub; remove installed bundles or references from the library and restore them. Use for "create a bundle with the glossary guides", "publish this as the next version of the Customer 360 Foundation bundle", "update the glossary bundle", "add the business term guide to the bundle", "review the incoming bundles", "a colleague sent me a bundle to review", "publish the bundle / Knowledge Package on the Hub", "remove the bundle from my library", "remove this reference", "restore it", "remove it from the Hub", "retire / delete the old bundle", "what bundles do we have". Installing a bundle ("sync my inbox", "I put a bundle in the inbox") is demo-library.
---

# Bundle management

Guide for people: docs/user/BUNDLE-GUIDE.md.

Conversation: `factory/standards/shared/COMMUNICATION.md` defines how to talk to the user (tone, format, questions, progress, delivery, problems); this skill says what to accomplish and ask.

Format and lifecycle: docs/contracts/bundle.md (D-P29). All commands: `node factory/factory.js bundle …` and `library remove|restore`.

**The lifecycle belongs to the bundle.** A bundle id (`c360-foundation`) is the stable identity, whatever recordings or references are inside. A new recording, a refinement, an
added or removed reference: each is the bundle's next version. Installing a version makes the library follow it (demo-library, `sync`): no duplicates, no questions unless the
user's own content is affected. Existing customer demos and guides always keep the reference they were made from.

**The one rule.** Creating, approving, recording a privacy review, publishing, removing, retiring and deleting each need the user's approval of one plan. Run the command: it prints
the plan and a code, and changes nothing. Show the plan, ask (COMMUNICATION-4), then run it again with `--approve <code> --statement "<the user's
words>"`. Never approve by yourself. One question for everything that belongs together (create + privacy review + publish is one plan, one answer); a changed plan is asked again.

| Request | Do |
|---|---|
| Create a bundle | Find the references (`library --brief`). Propose a kebab-case id, title and one-sentence description; `bundle create <id> --items a,b --title "…" --description "…"`. About a minute per reference: say so |
| Next version ("publish this as the next version of Customer 360 Foundation", "update the bundle", after a refinement or a new recording) | `bundle create <id>` with `--add <new>` / `--remove <old>` when the content changes (a new recording replaces the old reference: `--add new --remove old`), nothing when only a reference changed. Title and description stay. It works from your own files and from a bundle installed here. Before a release, add `--after <N>` with the Hub's latest version (Publish, step 1). When a reference was swapped, offer in the same question to remove the old one from this library (`library remove <old>`) |
| Bundle without publishing, offline | The same `bundle create`, no `--after`: the local number. A clash on the Hub is found at publishing; then prepare it again with `--after` (a new plan) |
| What do we have / what is in it | `bundle list` (installed, removed, files and their privacy review) · `bundle inspect <bundle> [--preview]` |
| A received bundle | It belongs in `workspace/bundles/incoming/`. `bundle inspect "<file>" --preview`: report contents, problems and remarks, and give the page paths to look at. Then `bundle approve "<file>"`, or say what the contributor should change |
| Privacy review | The `bundle create` plan lists the pages: the user looks at them for names or data of real people (automatic masking can miss them). Their approval after looking: add `--reviewed` to the approved `create` (recorded in `bundles/HISTORY.md`). For an existing file: `bundle reviewed <bundle>` (plan, approval). `inspect` and `list` show it; never publish a bundle without it |
| Remove from the library ("remove the Customer 360 Foundation bundle", "remove this reference") | `bundle remove <id>` (what it installed; shared references and those made here stay; references the user changed are removed too unless `--keep`) or `library remove <reference>`. Archived; add `--delete` only when the user says permanently. Their experiences keep their copy |
| Restore ("restore it", "bring the C360 bundle back") | `bundle restore <id>` or `library restore <reference>`. No approval: nothing is lost. A reference deleted for good comes back only by installing its bundle again |
| Retire, delete the bundle file | `bundle retire <bundle>` or `bundle delete <bundle>`. Recommend retire unless it should never have been shared. Ask in the same question whether to do it on the Hub too, if it is published |

Read `workspace/NOTES.md` first, if it exists: a reference listed there as not to be shared must not be published.

## Publish on the Hub (GitHub; only when the user asks)
The Hub is the repository https://github.com/mqasem92/product-experience-hub (public; its releases are what `get` installs, docs/contracts/distribution.md). Needs `gh` (`gh auth status`). Never change its visibility, never publish anything
but files of `workspace/bundles/<product>/` (bundles) and Knowledge Packages the user names.

1. **The version comes from the Hub.** `gh release list --repo <hub> --limit 200 --json tagName`: the highest `<id>-v<N>` is the published version; prepare the bundle with
   `bundle create <id> … --after <N>`. The tag of the new version (`<id>-v<N+1>`; a Knowledge Package: `<id>-kb-v<N>`) must not exist. A published version is never replaced.
2. Clone the Hub into the scratchpad (never into this project) and follow its `RELEASING.md`: the one standard for titles (`<Product> — Knowledge Base — v<N>`, `<Product> —
   Reference Bundle — <Name> — v<N>`), release descriptions, product pages and download links. Write the description from what the package really contains (`bundle inspect`; for
   a Knowledge Package its document list); from version 2, say what changed.
3. **One plan, one question** ("publish this as the next version"): what changed (the create plan), privacy (masked values, remarks, the pages to look at), file, size, sha256,
   title, full description, catalog change. Options: *Approve and publish (I looked at the pages) (Recommended)* / *Create only, do not publish* / *Change something* / *Cancel*.
   Approve and publish: `bundle create … --approve <code> --statement "…" --reviewed`, then steps 4 and 5. A bundle made earlier: `bundle inspect` must pass and show its privacy
   review (else `bundle reviewed` in the same question).
4. `gh release create <tag> "<file>" --repo <hub> --draft --latest=false --title "…" --notes-file <text>`; download it again (`gh release download <tag>` into the scratchpad) and compare sha256. Different: delete the draft, stop.
5. `gh release edit <tag> --repo <hub> --draft=false --latest=false`, then commit the catalog change in the Hub repository: the product page links the new version (it lists the
   latest version only), and only a new product changes the homepage. Append `- <date> published <id> version <N> on the Hub (<tag>); sha256 <sha>` to `workspace/bundles/HISTORY.md`.
6. Run the check at the end of `RELEASING.md` and report the links.

**Remove from the Hub** ("remove it from the Hub"): retire by default: remove the catalog entry, add ` (retired)` to the release title. Delete only when the user says so or it
should never have been shared (private data): remove the entry and `gh release delete <tag> --cleanup-tag`. Both with approval; append the action to `bundles/HISTORY.md`. Copies
people downloaded stay with them: say so.
