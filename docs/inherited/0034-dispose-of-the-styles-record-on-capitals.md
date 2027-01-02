# 0034. Dispose of the style's record on capitals

Status: Accepted
Date: 2027-01-02

## Context

The style's repository moved eight commits past the pin this project carried, from e7199c1
to 8d7fe8b. One of them reached this style, and it gained one record, 0172. The others bind
the server style and the styles built on Python. A re-alignment writes a record of the
child's own naming every record the inherited folder gained, with what it bound in the tree
and what changed, and this is that record.

## Evidence

Run on 2027-01-02 on the final tree. The audit read every tracked name of this site and
found no two that differ in capitals alone, and no two modules of a folder that do once
their endings are put aside. Its selftest reported every rule firing, and the edition tool's
and the save tool's selftests, the lint, the type check, the 291 tests, and the build
passed.

## Options considered

- **Leave the pin until a larger wave arrives.** Nothing here breaks the new rule today. The
  workflow runs on Linux, though, which would pass the first pair that did, and this site is
  also worked on under Windows, where one of the two files would be missing. Refused.

## Decision

Recopy the audit and its selftest, re-pin both in the workflow, carry the record and its
ledger row, and move the pin to 8d7fe8b in the same change.

| Record | What it bound here |
| --- | --- |
| [0172, Refuse two names that differ in capitals alone](../inherited/0172-refuse-two-names-that-differ-in-capitals-alone.md) | The recopied audit and its selftest, and a row of the ledger. No file here had to be renamed. |

## Consequences

Two files whose names a Windows or macOS checkout would take for one are refused by the
workflow on Linux, before anybody checks them out there.
