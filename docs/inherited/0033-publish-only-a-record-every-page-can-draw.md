# 0033. Publish only a record every page can draw

Status: Accepted
Date: 2026-12-31

## Context

The deploy built whatever reached the main branch and published it. The build bundles the
record's files as text and reads none of them, so a file no page can draw went live, while the
suites ran beside the deploy and stopped nothing. An editing panel commits straight to the
main branch, so what the deploy meets there has passed no branch run. The suites could not
simply be put in front of it, since they described the demo record, and a deployment replaces
that.

## Evidence

Run on 2026-12-31 over copies of a real deployment, one slip in one file at a time, each copy
built and opened in a browser.

| Slip in one file | The suites then | What a visitor got |
| --- | --- | --- |
| A post's date without quotes | Pass | A blank page at `/blog` |
| A project's year without quotes | Pass | A blank page at `/projects` |
| A role's start date without quotes | Pass | A blank page at `/` and at `/experience` |
| Quotes inside a quoted title | Fail | A blank page everywhere |

The suites then also failed records that were sound, the deployment's own under the template's
suites, and the deployment's after a round of ordinary edits under its own, a pin, a chosen
order, a saved palette, and an emptied shelf. Now four sound records pass, the demo, the
deployment's before and after those edits, and one that holds nothing but a name. Six slips
are stopped, and each is told with the file it sits in.

## Options considered

- **Run the suites as they were.** They would have stopped every deployment that replaced the
  demo and let three of the four slips above through. Refused.
- **Let the deploy wait for the whole gate.** The gate also holds the documents to the
  calendar, so a post would wait for a re-alignment. Refused.
- **Read the record in the build.** A build step would keep the table of folders a second time,
  and a file it can read may still stop a page. Refused.
- **Turn what YAML made of a date back into text as it is loaded.** It mends the slips above
  and not the next one, so the pages would still have to be drawn. Left out, and it reopens
  when such a slip has cost somebody a deploy.

## Decision

The deploy runs the suites on the record as it was pushed, before it builds, and publishes
nothing where one fails. One suite draws every page with React's server renderer, each entry's
own page among them, inside the site's chrome. Every suite holds for whatever record the
repository carries. What only the demo promises stands in `tests/src/content/`, which the
deploy leaves out and a deployment deletes with the demo.

## Consequences

A slip in a file costs a failed run that names it, and visitors keep the site they had. What
only a browser does, an effect, a click, or an image that does not load, lies beyond what
drawing a page shows. A deployment that adds suites of its own runs those before it publishes
too, so one that leans on what its record says can stop a sound edit.
