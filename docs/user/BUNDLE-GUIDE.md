# Bundle Management Guide

Type: reference

Reference Bundles are how ready-made demos and guides travel between people: one file that anybody can install and start from. This guide is for three roles:

| You want to | Read |
|---|---|
| Use bundles that somebody made | 1, 2, 4 |
| Make a bundle and give it to the team (contributor) | 1, 3 |
| Review, publish and look after the shared bundles (maintainer) | 1, 3, 5, 6 |

You do all of it by talking to the assistant (Claude Code) in the project folder. The commands are listed in section 8 for reference.

## 1. What a bundle is

A **Reference Bundle** is one file, `<name>-v<N>.pxbundle` (for example `c360-foundation-v1.pxbundle`). It holds Reference Demos and Guide References and everything they need,
so you can create customer demos and guides from them. You do not need the recordings, which are never included.

- **The bundle is what you follow.** Its name (`c360-foundation`, "Customer 360 Foundation") stays the same whatever is inside. A new recording, a refinement, an added or removed
  reference: each becomes the bundle's next version. When you install a newer version, your library follows it.
- **What never leaves your computer:** recordings, customer profiles and customer demos, supporting documents, drafts, and the private values found in the recording (names, e-mail
  addresses and similar), which are replaced by neutral ones before the file is made. A bundle that still contains one of them is not made.
- **Your customer demos and guides are never changed by a bundle.** Each keeps the version of the reference it was made from, even when that reference is updated or removed.
- **The Product Experience Hub** is a private GitHub repository where finished bundles and Knowledge Packages can be downloaded. It only distributes files. Everything in this guide
  except section 5 works without it, and without internet.
- **Where bundles are** (all inside `workspace/`):

| Folder | What it is for |
|---|---|
| `inbox/bundles/` | Bundles you want to **install**. "Sync my inbox" installs them |
| `bundles/<product>/` | Bundles you **made or approved**, one folder per product (`cross-product/` for bundles of several). The originals of what you share |
| `bundles/incoming/` | Bundles a **contributor sent you for review**. They are never installed by a sync |
| `bundles/HISTORY.md` | One line for every action that was approved, including privacy reviews and publishing |
| `library/bundles.json` | Which bundles are installed, in which version, and what was removed (kept for you; you never edit it) |
| `archive/<date>/` | Installed bundle files, and references that were removed or replaced |

**You always decide.** Creating, reviewing, publishing, removing, retiring and deleting each show one plan first, and happen only after you approve it. Installing and updating a
bundle needs no approval, unless something of your own is affected.

## 2. Install or update a bundle

1. Download the `.pxbundle` file from the Hub (or get it from a colleague).
2. Put it into `workspace/inbox/bundles/`.
3. Say **"Sync my inbox."**

The library now matches the bundle. You get one report, for example: *"Customer 360 Foundation updated to v2: 1 reference updated, 1 removed. Your 2 customer demos keep the
version they were made from."*

| The report says | Meaning |
|---|---|
| **Imported** | New here. Installed and checked |
| **Updated** | You had an earlier version and had not changed it: replaced by the new one |
| **Removed, no longer in the bundle** | It was in the earlier version only. Moved to the archive; "Restore …" brings it back |
| **Stays, also in another bundle** | No longer in this bundle, but another installed bundle still has it |
| **Skipped, already here and identical** | Nothing to do |
| **Not installed, you removed it** | You removed it earlier; "Restore …" brings it back |
| **Waiting for a decision** | It is your own: you changed it, made it here, or another installed bundle has the version you have. Choose: take the bundle's version, or keep yours |
| **Unresolved** | It cannot be installed without leaving something incomplete, with the reason. Usually: update the Product Experience Builder |
| **Skipped: you have version N** | You already have a newer version. Nothing changes |
| **NOT imported** | The file is damaged, needs a newer Product Experience Builder, or has the same version number as yours with other content (ask its maker for a new version) |

**Your demos and guides:** a demo made from a reference that was updated or removed keeps its own copy, so it can still be rebuilt and refined. To move one demo to the updated
version of its reference, say "Update the stc demo to the new reference" (a plan for your approval; "go back to its own version" undoes it). A demo made from a reference that was
replaced by a **new recording** stays as it is; make it again from the new reference when you want the new screens.

**Guides made from one recording belong together.** They share the same example business, so a bundle that changes it updates all of them together, or none.

## 3. Make a bundle, or its next version

**First:** create the references and look at them yourself (open each `demo.html` or `guide.html`). Only finished, validated references can go into a bundle.

| You say | What happens |
|---|---|
| "Create a bundle with the glossary guides." | The assistant prepares it (about a minute per reference), checks it and shows one plan: contents, file name, privacy, and the pages to look at |
| "Publish this as the next version of the Customer 360 Foundation bundle." | The same, as the next version: what is added, changed or removed. Works with a new recording (it replaces the old reference in the bundle), a refined reference, or a reference you installed and refined |
| "Add the business term guide to the glossary bundle." · "Remove the domain guide from it." · "Rename it to …" | The next version with that change |

- **Look at the pages before you approve.** Automatic checks replace the values that were recognized as private; real people's names can be missed. When you approve after looking,
  your privacy review is recorded with the bundle (`bundles/HISTORY.md`). A bundle is never published without it.
- **The next version can be made anywhere:** from a bundle you made, or one you installed. Its title and description stay unless you change them. If nothing changed, no version is made.
- **Version numbers** come from the Hub when the bundle is published. Made offline, a bundle gets the next number known on your computer; if that number is already on the Hub, the
  assistant prepares it again with the right one (you approve again).
- **Names:** lowercase words joined by hyphens, what it is about: `cdgc-glossary`, `marketplace-analytics`. **Title and description:** a short title that says what it offers, and
  one sentence on its value. They become its name on the Hub.
- **What belongs in one bundle:** what one person would use together. References that need each other (guides of one recording) are best in one bundle.
- When a new reference replaces an old one in the bundle, the assistant offers to remove the old one from your own library as well.
- A contributor who cannot publish sends the file to the maintainer (section 5).

## 4. Remove and restore

| You say | What happens |
|---|---|
| "Remove the Customer 360 Foundation bundle." | What it installed leaves your library, into the archive. A reference that another installed bundle also has, or that you made yourself, stays. References you changed are listed: say "keep mine" to keep them |
| "Remove the employee record reference." | That reference leaves your library, into the archive. Later versions of its bundle do not bring it back |
| "…permanently." | Deleted instead of archived. It comes back only by installing its bundle again |
| "Restore the Customer 360 Foundation bundle." · "Restore the employee record reference." | Back from the archive, as it was. No approval needed |

Removing never changes your customer demos and guides: each keeps its own copy of the references it was made from. The bundle file and the Hub do not change.

## 5. Review and publish (maintainer)

**A contributor sent a bundle:**

1. Put the file into `workspace/bundles/incoming/`.
2. Say **"Review the incoming bundles."** The assistant checks the file and shows what is inside, what it would change here, and its pages to look at. Nothing is installed.
3. Approve it: the file moves to `workspace/bundles/<product>/`. Or ask the contributor for changes, and delete the received file.

Two contributors used the same name or version with other content? It is refused: ask one of them for another name, or for the next version.

**Publish it on the Hub:**

Every release follows the same [publishing standards](https://github.com/mqasem92/product-experience-hub/blob/main/RELEASING.md): its name, description, place in the catalog and download
link. For a bundle, be ready to say who it is for and what people can create with it.

4. Say **"Publish the glossary bundle on the Hub"** (or "Publish this as the next version of …"). The assistant shows one plan: the contents, privacy and pages, the file, the title
   and description of the release, and the change in the catalog.
5. Approve. The assistant uploads the file, checks that the uploaded file is identical, publishes the release, updates the catalog and records it in `bundles/HISTORY.md`.

Publishing needs GitHub's command line signed in to an account that may write to the Hub (`gh auth login`, once). A Knowledge Package is published in the same way
("Publish the MuleSoft Knowledge Package"); only publish documentation that may be shared with everybody who can open the Hub.

## 6. Remove a bundle from the Hub, retire or delete its file

| | Retire (recommended) | Delete |
|---|---|---|
| You say | "Remove Customer 360 Foundation from the Hub." · "Retire the old glossary bundle." | "Delete the glossary bundle version 1 from the Hub." |
| Your file | Moves to the archive. You can put it back | Is removed for good |
| On the Hub, if you agree to that too | It leaves the catalog; the release stays as "retired" | The release and its file are removed |
| Use it when | It is outdated | It should never have been shared (for example private data) |

Neither changes anything that was installed from it. If private data was shared, delete it on the Hub **and** tell the people who downloaded it: what they downloaded stays with them.

## 7. Questions and problems

| Question | Answer |
|---|---|
| Do I need GitHub? | Only to download from the Hub (in the browser, signed in) or to publish. Everything else is local |
| What if I change an installed reference? | It is yours. A later version of its bundle asks before it replaces it |
| Two bundles have the same reference in different versions | Installing the one asks which version stays. Removing one bundle keeps what the other still has |
| Can I put several bundles in the inbox? | Yes. What they share is installed once |
| The import was interrupted | The next command takes it back. Sync again |
| "a file is open in another program" | Close the demo, guide or folder that is open, and sync again |
| "nothing new to bundle" | The references are exactly those of the last version |
| "private values would leave with the bundle" | Something private could not be replaced. Nothing was made. Ask the assistant to correct the reference first |
| "its library metadata is stale" | Ask the assistant to update the library metadata, then try again |
| A bundle of several products? | It works the same, in `cross-product/` |

## 8. Commands

The assistant runs these for you (`node factory/factory.js …`).

| Command | Does |
|---|---|
| `sync` | Installs Knowledge Packages and bundles from the inbox, lists waiting recordings, says what is ready |
| `bundle list` | Installed bundles, removed ones, and the bundle files here with their privacy review |
| `bundle inspect <bundle> [--preview]` | Contents, check, privacy review, what it would do here; `--preview`: its pages |
| `bundle create <id> [--items a,b] [--add a] [--remove b] [--title "…"] [--after N] [--reviewed]` | A new bundle, or the next version of an existing one (made or installed here); `--after`: the Hub's latest version; `--reviewed`: records the privacy review with the approval |
| `bundle import [<bundle>] [--replace all\|a,b \| --keep]` | Installs or updates; `--replace` takes the bundle's version of what waits, `--keep` keeps yours and finishes |
| `bundle approve <bundle>` · `bundle reviewed <bundle>` | A received bundle becomes one of yours · records the privacy review of a bundle file |
| `bundle remove <bundle> [--keep] [--delete]` · `bundle restore <bundle>` | Section 4 |
| `library remove <reference> [--delete]` · `library restore <reference>` | Section 4 |
| `bundle retire <bundle>` · `bundle delete <bundle>` | Section 6 |

Commands that need your approval print a plan and a code, and change nothing. With `--approve <code> --statement "<your words>"` they do exactly what was shown, or stop if
something changed since. The file format and lifecycle: [contracts/bundle.md](../contracts/bundle.md).
