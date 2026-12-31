# 0032. Name a collection's folder in words

Status: Accepted
Date: 2026-12-31

## Context

This site is a template as much as it is a site. Whoever deploys it replaces the demo record
with their own, and a collection they have nothing for leaves with its folder. The content
documents named each collection's folder by its path from the root, which is true here, where
the demo seeds every type, and false in a deployment that keeps fewer. Since the style's
[record 0159, Hold every flat document under docs to its paths and links](../inherited/0159-hold-every-flat-document-under-docs-to-its-paths-and-links.md),
the audit holds those documents to their paths, so such a deployment fails its gate on a
sentence it never wrote.

## Evidence

Run on 2026-12-31 in a deployment that follows this template, with the audit the last
re-alignment brought. It named five paths the deployment lacks, the folders of four empty
collections and the optional ordering seed, each in a document carried from here unchanged.

## Options considered

- **Have a deployment keep every folder, with a file to hold an empty one's place.** Git keeps
  no empty folder, so each would carry a tracked file that says nothing. Refused.
- **Let each deployment reword its own copy.** Every deployment would then differ from the
  template in the same lines and meet them again at each re-alignment. Refused.
- **Ask the style to leave these documents out of the check.** The check is right that a path
  a document names exists, and it was the documents that named paths a deployment may lack.
  Refused.

## Decision

A content document names a collection's folder by its own name, as a folder under
`src/content/`, and names the ordering seed the same way, as the style's own
[record 0158, Let a project carry the overlay or the withheld list alone](../inherited/0158-let-a-project-carry-the-overlay-or-the-withheld-list-alone.md)
has its editions document do. The audit reads such a name as prose, so the sentence holds
whether a deployment keeps the collection or not. The owner profile keeps its whole path,
since no deployment runs without one.

The map also drops a paragraph on personal strings, which its section on the ecosystem and
the rules of the tree both state, so that a deployment's longer copy of the map stays inside
the budget.

## Consequences

A deployment that drops a collection passes the audit with the documents as they come from
here. Nothing notices a collection's folder renamed without its document, so that stays with
review.
