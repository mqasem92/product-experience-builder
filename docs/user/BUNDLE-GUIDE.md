# Bundle Management Guide

Type: reference

Reference Bundles are how ready-made demos and guides travel between people: one file that anybody can install and start from. This guide is for three roles:

| You want to | Read |
|---|---|
| Use bundles that somebody made | 1, 2 |
| Make a bundle and give it to the team (contributor) | 1, 3 |
| Review, publish and look after the shared bundles (maintainer) | 1, 3 to 6 |

You do all of it by talking to the assistant (Claude Code) in the project folder. The commands are listed in section 8 for reference.

## 1. What a bundle is

A **Reference Bundle** is one file, `<name>-v<N>.pxbundle` (for example `cdgc-glossary-v1.pxbundle`). It holds Reference Demos and Guide References and everything they need,
so you can create customer demos and guides from them. You do not need the recordings, which are never included.

- **What never leaves your computer:** recordings, customer profiles and customer demos, supporting documents, drafts, and the private values found in the recording (names, e-mail
  addresses and similar), which are replaced by neutral ones before the file is made. A bundle that still contains one of them is not made.
- **The Product Experience Hub** is a private GitHub repository where finished bundles and Knowledge Packages can be downloaded. It only distributes files. Everything in this guide
  except section 5 works without it, and without internet.
- **Where bundles are** (all inside `workspace/`):

| Folder | What it is for |
|---|---|
| `inbox/bundles/` | Bundles you want to **install**. "Sync my inbox" installs them |
| `bundles/<product>/` | Bundles you **made or approved**, one folder per product (`cross-product/` for bundles of several). The originals of what you share |
| `bundles/incoming/` | Bundles a **contributor sent you for review**. They are never installed by a sync |
| `bundles/HISTORY.md` | One line for every action that was approved |
| `archive/<date>/bundles/` | Installed and retired bundle files |

**You always decide.** Creating, updating, approving, publishing, retiring and deleting a bundle, and replacing a reference, each show one plan first, and happen only after you approve it.
Installing new content, and skipping what you have already, needs no approval.

## 2. Use a bundle

1. Download the `.pxbundle` file from the Hub (or get it from a colleague).
2. Put it into `workspace/inbox/bundles/`.
3. Say **"Sync my inbox."**

You get one report:

| The report says | Meaning | What you do |
|---|---|---|
| **Imported** | Installed and checked. Ready to use | Ask for a demo or guide |
| **Skipped, already here and identical** | You have exactly this already | Nothing |
| **Waiting for a decision** | You have another version of it | Choose: take the bundle's version, or keep yours |
| **Unresolved** | It cannot be installed without leaving something incomplete, with the reason. Usually: update the Product Experience Builder, or it would change other guides of yours | Follow the reason, or say "keep what I have" |
| **NOT imported** | The file is damaged, or needs a newer Product Experience Builder | Download it again, or update ([INSTALL.md](INSTALL.md), "Update") |

**When you take the bundle's version:**
- Your existing demos and guides do not change. Each keeps the version of the reference it was made from, so it can still be rebuilt and refined.
- The replaced reference is kept in the archive, with any changes you made to it.
- To move one existing demo or guide to the new version, ask for it: "Update the stc demo to the new reference." It is a new plan for your approval. ("Go back to its own version" undoes that.)

**Guides made from one recording belong together.** They share the same example business, so a bundle that changes it updates all of them together, or none.

## 3. Make a bundle (contributor)

**First:** create the references and look at them yourself (open each `demo.html` or `guide.html`). Only finished, validated references can go into a bundle.

| Step | You say | What happens |
|---|---|---|
| 1 | "Create a bundle with the glossary guides." | The assistant prepares the bundle (about a minute per reference), checks it and shows the plan: contents, file name, privacy |
| 2 | Approve the plan | The file appears in `workspace/bundles/<product>/` |
| 3 | "Show me the bundle's pages." | The pages as the receiver will see them. **Look for names or data that should not leave** |
| 4 | Send the file to the maintainer | Any way you share files. You do not need access to change the Hub |

- **Names:** lowercase words joined by hyphens, what it is about: `cdgc-glossary`, `marketplace-analytics`. The version number is added for you.
- **Title and description:** a short title that says what it offers ("Business Glossary Essentials"), and one sentence on its value. They become its name on the Hub.
- **What belongs in one bundle:** what one person would use together. References that need each other (guides of one recording) are best in one bundle.
- **Automatic checks are not enough.** They replace the values that were recognized as private. Real people's names can be missed, so step 3 is yours.

## 4. Update a bundle

| You want to | You say |
|---|---|
| Publish a changed reference | "Update the glossary bundle." |
| Add or remove a reference | "Add the business term guide to the glossary bundle." · "Remove the domain guide from it." |
| Change its title or description | "Rename the glossary bundle to …" |

Each makes the **next version**, a new file next to the old one. A version that was used once is never used again, and a file never changes. If nothing changed, no version is made.
Removing a reference from a bundle does not remove it from anybody's library.

## 5. Review and publish (maintainer)

**A contributor sent a bundle:**

1. Put the file into `workspace/bundles/incoming/`.
2. Say **"Review the incoming bundles."** The assistant checks the file and shows what is inside, what it would change here, and its pages to look at. Nothing is installed.
3. Approve it: the file moves to `workspace/bundles/<product>/`. Or ask the contributor for changes, and delete the received file.

Two contributors used the same name or version with other content? It is refused: ask one of them for another name, or for the next version.

**Publish it on the Hub:**

Every release follows the same [publishing standards](https://github.com/mqasem92/product-experience-hub/blob/main/RELEASING.md): its name, description, place in the catalog and download
link. For a bundle, be ready to say who it is for and what people can create with it.

4. Say **"Publish the glossary bundle on the Hub."** The assistant shows one plan: the file, the title and description of the release, and the change in the catalog.
5. Approve. The assistant uploads the file, checks that the uploaded file is identical, publishes the release and updates the catalog.

Publishing needs GitHub's command line signed in to an account that may write to the Hub (`gh auth login`, once). A Knowledge Package is published in the same way
("Publish the MuleSoft Knowledge Package"); only publish documentation that may be shared with everybody who can open the Hub.

## 6. Retire or delete

| | Retire | Delete |
|---|---|---|
| You say | "Retire the old glossary bundle." | "Delete the glossary bundle version 1." |
| The file | Moves to the archive. You can put it back | Is removed for good |
| Use it when | It is outdated | It should never have been shared (for example private data) |
| On the Hub, if you agree to that too | It leaves the catalog; the release stays as "retired" | The release and its file are removed |

Neither changes anything that was installed from it: nobody's references, demos or guides are removed. If private data was shared, delete it on the Hub **and** tell the people
who downloaded it: what they downloaded stays with them.

## 7. Questions and problems

| Question | Answer |
|---|---|
| Do I need GitHub? | Only to download from the Hub (in the browser, signed in) or to publish. Everything else is local |
| What if I change an imported reference? | It is yours. A later bundle asks before it replaces it |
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
| `bundle list` | What was installed from bundles, and the bundles you made, received or have waiting |
| `bundle inspect <bundle> [--preview]` | Contents and check; `--preview`: its pages |
| `bundle create <id> --items a,b --title "…" [--description "…"]` | A new bundle; for an existing id its next version (`--add`, `--remove`) |
| `bundle import [<bundle>] [--replace all\|a,b \| --keep]` | Installs; `--replace` takes the bundle's version, `--keep` keeps yours and finishes |
| `bundle approve <bundle>` | A received bundle becomes one of yours |
| `bundle retire <bundle>` · `bundle delete <bundle>` | Section 6 |

Commands that need your approval print a plan and a code, and change nothing. With `--approve <code> --statement "<your words>"` they do exactly what was shown, or stop if
something changed since. The file format: [contracts/bundle.md](../contracts/bundle.md).
