# 0022. Take the template's suites and its deploy as they are

Status: Accepted
Date: 2026-12-31

## Context

The template moved three commits past the pin this deployment carried, from 084d349 to
f0af4c3. Its suites now hold for whatever record a repository carries, one of them draws
every page, and its deploy runs them before it publishes. The inherited folder gains the
template's decision 0033. A re-alignment writes a record of the child's own naming every
record the inherited folder gained, with what it bound here and what changed, and this is
that record.

Two suites here were this deployment's own. Decision 0006 has the loader suite adapted to
the real record again after every copy, and decision 0019 kept an adapted shelf suite beside
it, since the template's versions described its demo.

## Evidence

Run on 2026-12-31 over this deployment's own tree, the adapted suites and then the template's
new ones, each row one state of the record.

| The record | The adapted suites | The template's |
| --- | --- | --- |
| As it stands | Pass | Pass |
| After ordinary edits, three pins, a chosen order, a saved palette, and an emptied shelf | Fail | Pass |
| A post's date without quotes | Pass | Fail, with the file named |
| A project's year without quotes | Pass | Fail, with the file named |
| A role's start date without quotes | Pass | Fail, with the file named |
| Quotes inside a quoted title | Fail | Fail, with the file named |

Each of the last four leaves a visitor a blank page, which the template's decision 0033 found
in a browser on copies of this deployment. The new step took 3 seconds of the template's own
deploy.

## Options considered

- **Put the adapted suites in front of the deploy.** They would hold back a pin or a chosen
  order and let three of the four slips through, as the table shows. Refused.
- **Keep naming the collections that must carry items.** The adapted loader suite did, so
  that a folder nobody reads would not pass for an empty one. The template's suite counts the
  files in each folder against the items the site loads, which catches the same and still
  lets a shelf be emptied. Refused.

## Decision

The template's change is carried whole, as decision 0006 requires, all but its README, which
is the template's own, and `tests/src/content/`, which is about its demo. The one divergence
decision 0006 re-applies after every copy ends here, and the shelf suite's from decision 0019
ends with it. The rest of both records stands, and a later copy takes the template's suites
as they are.

| Record | What it bound here |
| --- | --- |
| [the template's 0033, Publish only a record every page can draw](../inherited/0033-publish-only-a-record-every-page-can-draw.md) | The deploy's test step, the suite that draws every page, the loader's name for a file no parser can read, the suites in place of the two adapted ones, four rows of the ledger where two stood, and what the guide, the map, the baseline, and the setup guide say of the suites and the deploy. |

## Consequences

An edit from the panel goes live once every page has been drawn with it. One that a page
cannot draw leaves the site as it was, with a failed run that names the file. A suite written
for this deployment alone would run before its deploy as well, so it has to hold after any
sound edit.
