# Invariants

What must stay true about this site, one row per claim, each bound to the holder that refuses a violation and graded by what its green is worth. The rulebook's section on the invariants ledger defines the columns and the five rungs; the docs audit holds that every holder is in the tree and prints every claim held by review alone on every run, and whether a claim is true stays with review.

| Claim | Held by | Rung |
| --- | --- | --- |
| Imports point downward only, from app through pages, features, and entities to shared, never back up. | `eslint.config.js` "Imports point downward only" | impossible |
| A slice is entered only through its `index.ts`. | `eslint.config.js` "Enter a slice through its index.ts" | impossible |
| Slices of one layer never import each other through the alias. | `eslint.config.js` "Slices of one layer never import each other" | impossible |
| The environment is read only through `shared/config`. | `eslint.config.js` "Read the environment through shared/config" | impossible |
| Nothing outside `shared/config` calls `fetch`. | `eslint.config.js` "HTTP lives in its documented home" | impossible |
| Nothing in product code prints to the console. | `eslint.config.js` "no-console" | impossible |
| Colors come only from the token utilities, and no raw palette class ships. | `scripts/audit-docs.mjs` "raw palette class" | impossible |
| No test opens a connection to a host beyond this machine. | `tests/setup.ts` "refused a connection" | impossible |
| No comment in the tree defers work with a marker. | `eslint.config.js` "no-warning-comments" | impossible |
| No tracked text file carries an invisible character, a generated file apart. | `scripts/audit-docs.mjs` "checkInvisible" | impossible |
| No tracked text file holds a byte outside UTF-8, a generated file apart. | `scripts/audit-docs.mjs` "checkEncoding" | impossible |
| No two tracked names differ in capitals alone, and no two modules of a folder do once their endings are put aside, so the tree is the same on every system. | `scripts/audit-docs.mjs` "checkCapitals" | impossible |
| A word spelled in the other variety in living prose is named on every run where codespell is installed. | `scripts/audit-docs.mjs` "en-GB_to_en-US" | advised |
| No suite replaces a collaborator by patching a module's internals. | `scripts/audit-docs.mjs` "module mocking is banned" | impossible |
| An upstream entry carries no address, URL, email or absolute path, and no paragraph of one opens by saying what wrote it. | `scripts/audit-docs.mjs` "checkUpstream" | impossible |
| A record of this site's own names the commit it is aligned to, the files its style carries verbatim stand as that alignment left them, and the alignment is within the horizon or postponed in writing by an entry that names that commit. | `scripts/audit-docs.mjs` "checkAlignment" | impossible |
| The upstream file stays in the tree while the last commit carries the style's records. | `scripts/audit-docs.mjs` "checkUpstreamKept" | impossible |
| Every install script the manifest approves belongs to a package the lock installs, at the version the lock installs. | `scripts/audit-docs.mjs` "checkApprovedScripts" | impossible |
| An edition below the snapshot holds no path the workshop withholds, and its silent version names nothing of the style. | `scripts/cut-edition.mjs` "proveSilent" | listed cases |
| A file stripped for an edition differs from its source in comments and docstrings alone. | `scripts/cut-edition.mjs` "proveStrips" | listed cases |
| A file that may be run and a symbolic link are still that in an edition committed as its cut says. | `scripts/cut-edition.mjs` "proveKinds" | listed cases |
| A save moves no branch and changes neither the index nor a file of the tree it saves. | `scripts/save-work.mjs` "proveUntouched" | listed cases |
| A save's branch that another hand has moved is never moved again by the session that made it. | `scripts/save-work.mjs` "proveOtherHands" | listed cases |
| Work brought back on another machine is the work that was saved. | `scripts/save-work.mjs` "proveBroughtBack" | listed cases |
| A committed markdown file whose frontmatter cannot make an item is refused with the file named. | `tests/src/entities/record/seed.test.ts` "names the file whose frontmatter no parser can read" | listed cases |
| Every markdown file in a collection's folder becomes an item of the site. | `tests/src/entities/record/seed.test.ts` "every markdown file of its folder is an item" | listed cases |
| Nothing is published while a suite fails on the record that was pushed. | `.github/workflows/deploy.yml` "npm test" | impossible |
| Every page is drawn from the committed record without an error, each entry's own page among them. | `tests/src/app/router.test.tsx` "is drawn at" | listed cases |
| An entry whose file gives nothing but a title stops no page that shows it. | `tests/src/app/router.test.tsx` "does not stop the page at" | listed cases |
| A saved copy that breaks the record's contract never reaches a page, and its key is named. | `tests/src/entities/record/store.test.ts` "falls back and names the key when the stored shape breaks the contract" | listed cases |
| An experience entry names only known employment kinds, one or a list of them. | `tests/src/entities/record/schema.test.ts` "rejects a kind nobody defined" | listed cases |
| A saved copy the deployment has moved past is dropped rather than shown. | `tests/src/entities/record/store.test.ts` "drops the override and serves the seed when the markdown changed underneath" | listed cases |
| Pinned entries lead their section in ascending pin order, whatever the ordering policy. | `tests/src/entities/record/order.test.ts` "lifts pinned entries to the front in ascending pin order" | listed cases |
| The portfolio export round-trips through its file format with the contract fields intact. | `tests/src/features/portfolio-export/snapshot.test.ts` "round-trips through the file format with the contract fields intact" | listed cases |
| Only a browser holding a saved copy that failed its check ever shows the saved-copy notice. | review | review |
