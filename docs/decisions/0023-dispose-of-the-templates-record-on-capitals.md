# 0023. Dispose of the template's record on capitals

Status: Accepted
Date: 2027-01-02

## Context

The template moved three commits past the pin this deployment carried, from f0af4c3 to
5ee3ba5. The first two, its pages that do without a date and the profile's dropped field,
were carried here by commits of their own. The third re-aligned it with its style, whose
audit now refuses two names that differ in capitals alone, and the inherited folder gains
the template's decision 0034. A re-alignment writes a record of the child's own naming every
record the inherited folder gained, with what it bound here and what changed, and this is
that record.

## Evidence

Run on 2027-01-02 on the final tree. Every file the first two commits moved already stood
here as the template has it, the demo's profile apart, which this deployment replaces with
its own. The audit found no two tracked names here that differ in capitals alone, and its
selftest, the edition tool's and the save tool's selftests, the lint, the type check, the
273 tests, and the build passed.

## Options considered

- **Carry the audit alone, as the two commits before it were.** The audit, its selftest and
  the workflow's pins are held to the commit this deployment is aligned to, so a change to
  one of them moves the pin and asks for this record. Refused.

## Decision

The template's change is carried whole, as decision 0006 requires, and the pin moves to
5ee3ba5 with it.

| Record | What it bound here |
| --- | --- |
| [the template's 0034, Dispose of the style's record on capitals](../inherited/0034-dispose-of-the-styles-record-on-capitals.md) | The recopied audit and its selftest, their two pins in the workflow, and a row of the ledger. No file here had to be renamed. |

## Consequences

An entry added under a name that differs from another's in capitals alone is refused by the
workflow, where it used to pass on Linux and lose one of the two files in a checkout on
Windows or macOS.
