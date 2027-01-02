/**
 * Prove each rule of the docs audit fires against a planted defect, then leave no trace.
 *
 * The audit is one script that reads the tree and prints its findings, so the proof runs it as
 * a child process. Over the tree itself it runs once, with every plant the tree takes standing
 * together, and looks for the finding each check is due on its plant. A plant builds what it
 * needs and removes what it built, a tracked plant enters the index by intent-to-add and leaves
 * it again, and a borrowed file comes back byte for byte, so the proof holds in a project built
 * from this template as well as in the template. Every further point of a rule, and every case
 * a rule leaves alone, is proved on a project of the proof's own making, a folder or a
 * repository made for the run and read by a copy of the audit, which is also where a rule that
 * only history can plant is planted. A proof git keeps from planting is named as not
 * proven, in git's own words, and never counted as a broken rule, and a plant git would not take
 * back is named as still planted; either one fails the command. The unplanted tree is checked
 * first, because a plant proves nothing in a tree that already fails.
 */

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const AUDIT = join(ROOT, "scripts", "audit-docs.mjs");
const BUDGET_WORDS = 2000;
const HORIZON_DAYS = 90;
const NOW_CAP = 5;
const NAME_CAP = 72;
const TODAY = new Date().toISOString().slice(0, 10);

/** One git call against the repository this file lives in; empty when git says no. */
function git(...args) {
  try {
    return execFileSync("git", args, { cwd: ROOT, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return "";
  }
}

/** The environment without a variable that names another repository, so a tree of a proof's own making answers for itself. */
function fixtureEnv(extra = {}) {
  return { ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_"))), ...extra };
}

// The first folder on the path that holds git. A copy of the audit calls two programs by name, git and the speller,
// and starting the speller costs a run more than everything else it does, so a copy whose subject is not spelling
// is handed this folder for its whole path and starts none, unless the speller stands beside git.
const GIT_FOLDER = `${process.env.PATH ?? ""}`.split(delimiter).find((folder) => (process.platform === "win32" ? ["git.exe", "git.cmd"] : ["git"]).some((name) => existsSync(join(folder, name)))) ?? "";

/** The environment of a copy of the audit whose subject is not spelling: the one a proof's own tree is read in, with git's folder for its whole path. */
function quietEnv(extra = {}) {
  return fixtureEnv({ PATH: GIT_FOLDER, ...extra });
}

/** Whether a run handed this environment finds the speller. */
function spelledIn(env) {
  return spawnSync("codespell", ["--version"], { encoding: "utf-8", env }).status === 0;
}

/** A git write a proof stands on was refused, so the proof has judged nothing; the message is the call, git's exit status and git's own words. */
class NotPlanted extends Error {}

// The git writes of the proofs that still stand, an index entry or a branch, each under the call that takes it
// back and beside what git said when a proof tried and was refused, empty until then. The proofs end with none.
const plantedInGit = new Map();

/** One git write, never read as an answer, which comes back as nothing when git did it and otherwise as the call, its exit status and what git said. */
function refusal(args, options = {}) {
  const done = spawnSync("git", args, { cwd: ROOT, encoding: "utf-8", ...options });
  if (done.status === 0) return "";
  const said = `${done.stderr ?? ""}`.split(/\s+/).filter(Boolean).join(" ") || done.error?.message || "git said nothing";
  return `git ${args.join(" ")} exited ${done.status ?? "without a status"}: ${said}`;
}

/** Make one git write a proof stands on and keep the call that takes it back; a refusal stops the proof, because a plant git never held shows a rule neither working nor broken. */
function plantGit(made, back) {
  const said = refusal(made);
  if (said) throw new NotPlanted(said);
  plantedInGit.set(back.join(" "), "");
}

/** Take back one git write this run made and leave alone one it never made; a refusal is kept beside the call and named when the proofs end, so the rest of a cleanup still runs. */
function unplantGit(back) {
  const call = back.join(" ");
  if (!plantedInGit.has(call)) return;
  const said = refusal(back);
  if (said) plantedInGit.set(call, said);
  else plantedInGit.delete(call);
}

/** Enter planted paths in the index by intent-to-add, so the checks that read the tracked tree see them. */
function track(...rels) {
  plantGit(["add", "-N", "--", ...rels], ["rm", "--cached", "-q", "--", ...rels]);
}

/** Take planted paths out of the index again, where this run entered them. */
function untrack(...rels) {
  unplantGit(["rm", "--cached", "-q", "--", ...rels]);
}

/** Each git write of the proofs that still stands, as what git said in refusing its take-back, or as the take-back no proof asked for. */
function stillPlanted() {
  return [...plantedInGit].map(([call, said]) => said || `git ${call} was never asked`);
}

/** One git call in a tree of a proof's own making; a refusal stops the proof in git's own words. */
function fixtureGit(tree, ...args) {
  const said = refusal(args, { cwd: tree, env: fixtureEnv() });
  if (said) throw new NotPlanted(said);
}

/** Everything in a tree of a proof's own making committed, the commit dated at noon of the day given, by the clock the audit reads. */
function fixtureCommit(tree, day) {
  fixtureGit(tree, "add", "-A");
  const dated = { GIT_AUTHOR_DATE: `${day}T12:00:00`, GIT_COMMITTER_DATE: `${day}T12:00:00` };
  const said = refusal(["-c", "user.name=selftest", "-c", "user.email=selftest@example.invalid", "-c", "commit.gpgsign=false", "commit", "-q", "-m", "fixture"], { cwd: tree, env: fixtureEnv(dated) });
  if (said) throw new NotPlanted(said);
}

/** Write the files of a tree of a proof's own making, each with the folders it needs. */
function writeFiles(tree, files) {
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(dirname(join(tree, rel)), { recursive: true });
    writeFileSync(join(tree, rel), content);
  }
}

/** A copy of the audit that prints no closing words stopped before it had read its tree, so whatever it left unsaid proves nothing, and the stop is named as a broken rule of its own. */
function heldToItsEnd(where, printed, trace = "") {
  if (/^(?:The tree agrees with its own conventions|\d+ problem\(s\)\. The tree disagrees with its own conventions\.)/m.test(`${printed}`)) return;
  wrong(`a copy of the audit over ${where} stopped before its closing words${`${trace}`.trim() ? `, saying ${JSON.stringify(`${trace}`.trim().slice(-200))}` : ""}`);
}

/**
 * What a copy of the audit prints over a folder of a proof's own making that holds the files given, once the folder
 * is made ready: the status the run ended on, its lines, the end of what it printed, and what it wrote to its error
 * stream. The copy is held to its closing words. It is started from the folder above its project unless told
 * otherwise, as a seat's audit is started from its family's root, so a question the audit asks of git from wherever
 * it was started is asked of the wrong place and shows. Its path holds git's folder alone unless the proof hands it
 * another.
 */
function madeUp(files, { ready = () => {}, env = {}, inside = false } = {}) {
  const tree = mkdtempSync(join(tmpdir(), "planted-project-"));
  try {
    writeFiles(tree, { ...files, "scripts/audit-docs.mjs": readFileSync(AUDIT) });
    ready(tree);
    const done = spawnSync(process.execPath, [join(tree, "scripts", "audit-docs.mjs")], { cwd: inside ? tree : dirname(tree), encoding: "utf-8", env: quietEnv(env) });
    heldToItsEnd("a made-up project", done.stdout, done.stderr);
    return { status: done.status, lines: `${done.stdout}`.split("\n").filter(Boolean), tail: `${done.stderr || done.stdout}`.trim().slice(-200), stray: `${done.stderr}`.trim() };
  } finally {
    rmSync(tree, { recursive: true, force: true });
  }
}

/** The findings, the advice and the checks named as not run among a run's lines, each in the order printed: a finding stands at the margin, and an advice and a check not run are indented, each under its heading; the headings and the closing words are left out. */
function saidOf(lines) {
  const closes = (line) => line.startsWith("The tree ") || line.includes("problem(s).") || line.endsWith("each named with what it needs:") || line.endsWith("decides nothing and gates nothing:");
  const indented = lines.filter((line) => line.startsWith("  ")).map((line) => line.trim());
  return {
    findings: lines.filter((line) => !line.startsWith("  ") && !closes(line)),
    advice: indented.filter((line) => !line.includes(" did not run")),
    unrun: indented.filter((line) => line.includes(" did not run")),
  };
}

/** Whether the lines said are the lines due, one for one and in their order, each due line given by the words it opens with. */
function readAs(said, due) {
  return said.length === due.length && said.every((line, index) => line.startsWith(due[index]));
}

/** The guide of a made-up project, whose index holds a row for each document and folder given. */
function guideOf(...rels) {
  return `# Planted\n\n## Documentation index\n\n| Document | What it is |\n| --- | --- |\n${rels.map((rel) => `| [${rel}](${rel}) | Planted. |\n`).join("")}`;
}

/** The audit's findings and advice on the tree as it stands, one per line, the verdict lines excluded. */
function audit() {
  const done = spawnSync(process.execPath, [AUDIT], { cwd: ROOT, encoding: "utf-8" });
  return `${done.stdout}${done.stderr}`.split("\n").filter((line) => line && !line.startsWith("The tree") && !line.includes("problem(s).") && !line.startsWith("advisory,") && !line.includes("did not run"));
}

/** Only the findings, the lines the audit would fail on; advice is indented and decides nothing. */
function findings() {
  return audit().filter((line) => !line.startsWith("  "));
}

let failures = 0;

/** Report one broken rule and count it. */
function wrong(message) {
  console.log(`WRONG: ${message}`);
  failures += 1;
}

/** Fail unless a finding carries the needle. */
function expect(problems, needle, label) {
  if (!problems.some((p) => p.includes(needle))) wrong(`${label} did not raise ${JSON.stringify(needle)}`);
}

/** Write a plant, creating the directories it needs. */
function plant(rel, content) {
  const path = join(ROOT, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

/** Remove a plant and every directory it emptied below the root. */
function unplant(rel) {
  const path = join(ROOT, rel);
  if (existsSync(path)) unlinkSync(path);
  let parent = dirname(path);
  while (parent !== ROOT && existsSync(parent) && readdirSync(parent).length === 0) {
    rmSync(parent, { recursive: true });
    parent = dirname(parent);
  }
}

// What the audit says of a file that holds a byte outside UTF-8.
const FOREIGN_BYTE = "holds a byte that is no UTF-8; a tracked text file is UTF-8, so save the file again as UTF-8, or declare it linguist-generated in .gitattributes where a machine wrote it and the tree keeps it as written";

// The proof's repository keeps its project in a folder, as a seat is kept in its family's, so the workflows read are
// the ones at the repository's top and never the project's own. Each folder beside the audit's own is a project kept
// inside that project. The workflows name six of them in the ways a step can, one after a number sign that stands
// inside a word and opens no comment, and brush past the rest. Five more hold a character a pattern reads as more
// than itself, and a workflow names each all the same. Three more of that kind, and one that no workflow names though
// a line holds a word its name opens with, stand only where the system gives a folder such a name, which a Windows
// desk does not.
const WORKFLOW_MARKED = ["plus+sign", "caret^sign", "dollar$sign", "paren(1)", "bracket[1]"];
const WORKFLOW_MARKED_ELSEWHERE = process.platform === "win32" ? [] : ["star*sign", "query?sign", "back\\slash"];
const WORKFLOW_NAMED = ["after-sign", "below", "by-cd", "by-key", "quoted", "under-longer", ...WORKFLOW_MARKED, ...WORKFLOW_MARKED_ELSEWHERE];
const WORKFLOW_UNNAMED = ["after-code", "at-start", "dotted", "dotted-before", "hyphened", "in-comment", "in-own-folder", "in-text", "longer", "prefixed", "v1.2", "word", ...(process.platform === "win32" ? [] : ["bar|sign"])];
const UNNAMED = "no workflow at the repository's root names this folder by its whole path outside a comment";

/** The proof's files at the repository's top, two workflows and a file beside them that is none, though its name holds a workflow's ending, and the project's own workflow, which runs nowhere. */
function workflowPlants() {
  const first =
    "on: push\njobs:\n  planted:\n    runs-on: ubuntu-latest\n    defaults:\n      run:\n" +
    "        working-directory: by-key\n    steps:\n" +
    "      - run: cd by-cd && make\n" +
    "      - run: make -C Seat/under-longer\n" +
    "      - run: cat below/notes.txt\n" +
    "      - run: make # after-code\n" +
    "      # in-comment has no steps yet\n" +
    "# at-start has none either\n" +
    "      - run: ls longer-name dotted.old wordy unprefixed un-hyphened un.dotted-before v1x2\n" +
    "      - run: echo planted#mark && cd after-sign && make\n" +
    `      - run: ls ${[...WORKFLOW_MARKED, ...WORKFLOW_MARKED_ELSEWHERE].map((name) => `'${name}'`).join(" ")} bar\n`;
  return {
    ".github/workflows/ci.yml": first,
    ".github/workflows/more.yaml": 'on: push\njobs:\n  second:\n    runs-on: ubuntu-latest\n    steps:\n      - run: cd "quoted" && make\n',
    ".github/workflows/notes.yml.txt": "in-text\n",
    "seat/.github/workflows/ci.yml": "on: push\njobs:\n  own:\n    runs-on: ubuntu-latest\n    steps:\n      - run: cd in-own-folder && make\n",
  };
}

/** The kept projects that a copy of the audit names as ones no workflow names, the copy kept in the seat's folder of a repository of the proof's own making that holds the files given. */
function unnamedIn(plants) {
  const top = mkdtempSync(join(tmpdir(), "planted-workflows-"));
  try {
    fixtureGit(top, "init", "-q", ".");
    fixtureGit(top, "config", "core.autocrlf", "false");
    writeFiles(top, { ...plants, "seat/scripts/audit-docs.mjs": readFileSync(AUDIT) });
    fixtureCommit(top, daysAgo(0));
    const done = spawnSync(process.execPath, [join(top, "seat", "scripts", "audit-docs.mjs")], { cwd: join(top, "seat"), encoding: "utf-8", env: quietEnv() });
    heldToItsEnd("the project kept in a folder of the proof's repository", done.stdout, done.stderr);
    return `${done.stdout}`.split("\n").filter((line) => line.includes(UNNAMED)).map((line) => line.split("/: ")[0]).sort();
  } finally {
    rmSync(top, { recursive: true, force: true });
  }
}

/** A copy of the audit, kept in a folder of a repository of the proof's own making, names exactly the kept projects no workflow at the repository's top names, and in a repository with no workflows' folder, or with a file standing in that folder's place at its top and in the project, it names the one project kept there. */
function proveWorkflowNames() {
  const kept = (names) => Object.fromEntries(names.map((name) => [`seat/${name}/AGENTS.md`, "# Planted\n"]));
  const named = unnamedIn({ ...workflowPlants(), ...kept([...WORKFLOW_NAMED, ...WORKFLOW_UNNAMED]) });
  const wanted = [...WORKFLOW_UNNAMED].sort();
  if (JSON.stringify(named) !== JSON.stringify(wanted)) wrong(`of the projects kept in the proof's repository the audit named ${JSON.stringify(named)} as ones no workflow names, where ${JSON.stringify(wanted)} are`);
  const placed = { ".github/workflows": "A file stands where the folder would.\n", "seat/.github/workflows": "A file stands where the folder would.\n" };
  for (const [shape, more] of [["with no workflows' folder", {}], ["where a file stands in the place of the workflows' folder", placed]]) {
    const alone = unnamedIn({ ...kept(["kept-alone"]), ...more });
    if (JSON.stringify(alone) !== JSON.stringify(["kept-alone"])) wrong(`in a repository ${shape} the audit named ${JSON.stringify(alone)} as kept projects no workflow names, where the one kept there is`);
  }
}

// The entries the queue-age proof plants, each beside the empty line of the section it takes the place of.
const AGED_NEXT = ["- Nothing queued.", "- Planted queued work that stands"];
const AGED_DEFERRED = ["- Nothing deferred.", "- Planted deferred work a day short"];
const AGED_NOW = ["- Nothing in flight.", "- Planted in-flight work that stands"];

/** A legal state file holding the entries given, each in place of its section's empty line and dated the day given. */
function agedState(day, entries) {
  return entries.reduce((text, [empty, entry]) => text.replace(`${empty}\n`, `${entry} (${day})\n`), STATE_CANON);
}

/**
 * What a copy of the audit names as standing too long in a repository of the proof's own making. Each commit is
 * dated that many days before today and brings the entries given, with the audit where it says so, and the
 * entries are dated today on disk, the way an entry is kept alive without a change of text. No plant can give
 * this tree's own history an old entry.
 */
function agedFindings(commits) {
  const tree = mkdtempSync(join(tmpdir(), "planted-aged-"));
  try {
    fixtureGit(tree, "init", "-q", ".");
    fixtureGit(tree, "config", "core.autocrlf", "false");
    for (const [days, withAudit, entries] of commits) {
      if (withAudit) {
        mkdirSync(join(tree, "scripts"), { recursive: true });
        writeFileSync(join(tree, "scripts", "audit-docs.mjs"), readFileSync(AUDIT));
      }
      writeFileSync(join(tree, "STATE.md"), agedState(daysAgo(days), entries));
      fixtureCommit(tree, daysAgo(days));
    }
    // The copy stands on disk whether a commit brought it or none did, and it is run from there.
    writeFiles(tree, { "STATE.md": agedState(daysAgo(0), commits.at(-1)[2]), "scripts/audit-docs.mjs": readFileSync(AUDIT) });
    const done = spawnSync(process.execPath, [join(tree, "scripts", "audit-docs.mjs")], { cwd: tree, encoding: "utf-8", env: quietEnv() });
    heldToItsEnd("a repository of the proof's own making", done.stdout, done.stderr);
    return `${done.stdout}`.split("\n").filter((line) => line.includes("has stood unchanged"));
  } finally {
    rmSync(tree, { recursive: true, force: true });
  }
}

/**
 * A queued entry a day past two horizons is named, while a deferred one a day short and one in flight are not, an
 * entry older than the rule is counted from the rule's arrival, and one in a project the audit has reached in no
 * commit is not counted at all. The ages are planted at their edge, so the proof starts over where the day turned
 * while it ran.
 */
function proveQueueAge() {
  const two = HORIZON_DAYS * 2;
  const day = daysAgo(0);
  const stood = agedFindings([[two * 2, true, []], [two + 1, false, [AGED_NEXT, AGED_NOW]], [two, false, [AGED_NEXT, AGED_NOW, AGED_DEFERRED]]]);
  const younger = agedFindings([[two * 2, false, [AGED_NEXT]], [Math.floor(HORIZON_DAYS / 3), true, [AGED_NEXT]]]);
  const unruled = agedFindings([[two * 2, false, [AGED_NEXT]]]);
  if (daysAgo(0) !== day) {
    proveQueueAge();
    return;
  }
  if (stood.length !== 1 || !stood[0].includes(`in Next for ${two + 1} days`)) wrong(`of a queued entry a day past two horizons, a deferred one a day short and one in flight, the audit named ${stood.length > 0 ? stood.join("; ") : "none"}`);
  if (younger.length > 0) wrong(`an entry older than the rule was counted from its own first day and named: ${younger.join("; ")}`);
  if (unruled.length > 0) wrong(`an entry of a project the audit has reached in no commit was named: ${unruled.join("; ")}`);
}

// The alignment proof's repository holds its projects each in a folder, with a copy of the audit, a selftest, an
// edition tool, a save tool, a guide whose index marks one document frozen and one not, an upstream file, a record
// that names a commit and a state file. Its three commits are dated a day past the horizon, on the horizon's own day
// and ten days ago, so every age stands at its edge, and one project's audit stands on disk alone, in no commit. The
// words of the findings are the audit's own.
const ALIGNED_AT = "0123456789ab";
const ELSEWHERE = "ba9876543210";
const ALIGNED_GUIDE = "# Planted\n\n| Document | What it is |\n| --- | --- |\n| [docs/RULES.md](docs/RULES.md) | The rules. Frozen; do not edit. |\n| [docs/NOTES.md](docs/NOTES.md) | Notes. |\n";
const POSTPONING = `- Re-alignment past \`${ALIGNED_AT}\` is postponed, because the planted freeze holds`;
const UNRECORDED = "no record under docs/decisions/ names that commit; an adoption or a re-alignment is written as a record of the project's own that names the commit it aligned to";
const DRIFTED = "a file the style carries verbatim changes only when the project re-aligns";
const OVERDUE = "re-align to the template, or postpone in writing with an entry under Deferred in STATE.md that opens";
const UPSTREAMLESS = "missing, while this project's last commit carries the style's records under docs/inherited/; a project built from a style keeps its upstream file, whose first line names the commit it is aligned to, so put the file back with git checkout <commit> -- docs/UPSTREAM.md, where <commit> is the newest that git log --diff-filter=AM -- docs/UPSTREAM.md lists";
const ANSWERED = "a postponement names the commit the project is aligned to, so delete the entry where a re-alignment has answered it, or name the aligned commit in it";

// The copies of the audit only read the repository, so one helper runs them side by side, each told to leave the
// index as it finds it, and hands back what each printed under its project's name.
const SIDE_BY_SIDE = `
const { spawn } = require("node:child_process");
const { join } = require("node:path");
const [tree, ...projects] = process.argv.slice(1);
const run = (project) =>
  new Promise((done) => {
    let printed = "";
    const copy = spawn(process.execPath, [join(tree, project, "scripts", "audit-docs.mjs")], { cwd: join(tree, project) });
    copy.stdout.on("data", (data) => (printed += data));
    copy.on("close", () => done([project, printed]));
  });
Promise.all(projects.map(run)).then((all) => process.stdout.write(JSON.stringify(all)));
`;

/** One planted project's files, aligned where the words say, with a record naming the commit given and the state file given. */
function alignedProject({ at = `at \`${ALIGNED_AT}\``, recorded = ALIGNED_AT, state = STATE_CANON } = {}) {
  return {
    "scripts/audit-docs.mjs": readFileSync(AUDIT),
    "scripts/cut-edition.mjs": "// The planted edition tool.\n",
    "scripts/save-work.mjs": "// The planted save tool.\n",
    "scripts/audit-docs-selftest.mjs": "// The planted selftest.\n",
    "AGENTS.md": ALIGNED_GUIDE,
    "docs/RULES.md": "# Rules\n\nA planted rule.\n",
    "docs/NOTES.md": "# Notes\n\nA planted note.\n",
    "docs/UPSTREAM.md": `# Upstream\n\nAligned to Planted ${at}.\n\nEvery entry is a lead, not a verdict.\n\n## Open\n\nNothing open.\n`,
    "docs/decisions/0001-planted-alignment.md": `# 0001. Planted alignment\n\nStatus: Accepted\nDate: 2026-01-01\n\nAligned at ${recorded}.\n`,
    "STATE.md": state,
  };
}

/** The projects a day past the horizon whose state files each hold one entry, named by whether the entry postpones the re-alignment. */
function postponedProjects() {
  const entry = `${POSTPONING} (${daysAgo(0)})\n`;
  const deferred = (line) => alignedProject({ state: STATE_CANON.replace("- Nothing deferred.\n", line) });
  return {
    postponed: deferred(entry),
    "postponed-plain": deferred(entry.replaceAll("`", "")),
    "postponed-short": deferred(entry.replace(ALIGNED_AT, ALIGNED_AT.slice(0, 7))),
    "postponed-long": deferred(entry.replace(ALIGNED_AT, `${ALIGNED_AT}cdef`)),
    "postponed-whole": deferred(entry.replace(ALIGNED_AT, `${ALIGNED_AT}${"0".repeat(28)}`)),
    "unanswered-elsewhere": deferred(entry.replace(ALIGNED_AT, ELSEWHERE)),
    "unanswered-unreasoned": deferred(entry.replace(", because the planted freeze holds", "")),
    "unanswered-bare": deferred(entry.replace(", because the planted freeze holds", ", because")),
    "unanswered-worded": deferred(entry.replace("- Re-alignment", "- A planted note that Re-alignment")),
    "unanswered-inside": deferred(entry.replace("- Re-alignment", "- A planted note - Re-alignment")),
    "unanswered-six": deferred(entry.replace(ALIGNED_AT, ALIGNED_AT.slice(0, 6))),
    "unanswered-next": alignedProject({ state: STATE_CANON.replace("- Nothing queued.\n", entry) }),
  };
}

/** The proof's three commits, each as its age in days and the files it writes in each project's folder, and last the files that stand on disk in no commit. */
function alignmentCommits() {
  const changed = "# Rules\n\nA planted rule, changed.\n";
  const moved = alignedProject();
  // Two projects hold no upstream file, one whose commit carries its style's records and one that carries none.
  const bare = Object.fromEntries(Object.entries(moved).filter(([name]) => name !== "docs/UPSTREAM.md"));
  const first = {
    bare,
    fileless: { ...bare, "docs/inherited/0001-planted.md": "# 0001. Planted\n" },
    aged: alignedProject(),
    respelled: alignedProject({ at: `at ${ALIGNED_AT.slice(0, 7)}`, recorded: ALIGNED_AT.slice(0, 7) }),
    moved: alignedProject({ at: `at \`${ELSEWHERE}\``, recorded: ELSEWHERE }),
    late: { ...alignedProject(), "scripts/audit-docs.mjs": "// The audit arrives with the third commit.\n" },
    unruled: { ...alignedProject(), "scripts/audit-docs.mjs": "// The audit stands on disk alone, in no commit.\n" },
    arrow: alignedProject({ at: "at the host's own commit" }),
    stateless: Object.fromEntries(Object.entries(moved).filter(([name]) => name !== "STATE.md")),
    ...postponedProjects(),
  };
  // One project's guide marks three more rows frozen, each at an edge of a row's shape: one with its words straight after
  // the bar, which is frozen, one that opens past the margin and one whose link has no words, which are no rows of the form.
  const edged = `${ALIGNED_GUIDE}| [docs/TIGHT.md](docs/TIGHT.md) |Frozen; do not edit. |\n  | [docs/INDENTED.md](docs/INDENTED.md) | Indented. Frozen; do not edit. |\n| [](docs/WORDLESS.md) | Wordless. Frozen; do not edit. |\n`;
  const edges = Object.fromEntries(["TIGHT", "INDENTED", "WORDLESS"].map((name) => [`docs/${name}.md`, `# ${name}\n\nA planted line.\n`]));
  // A guide that quotes a frozen row inside a line marks nothing by it, and one whose row names no path marks nothing by that row.
  const quoting = `${ALIGNED_GUIDE}\nThe row | [docs/NOTES.md](docs/NOTES.md) | Notes. Frozen; do not edit. | is quoted in this line.\n`;
  const pathless = `${ALIGNED_GUIDE}| [nothing]() | A row with no path. Frozen; do not edit. |\n`;
  const second = {
    fresh: alignedProject(),
    unrecorded: alignedProject({ recorded: ELSEWHERE }),
    misrecorded: alignedProject({ recorded: `f${ALIGNED_AT.slice(1)}` }),
    drifted: alignedProject(),
    carried: alignedProject(),
    noted: alignedProject(),
    quoted: { ...alignedProject(), "AGENTS.md": quoting },
    pathless: { ...alignedProject(), "AGENTS.md": pathless },
    edged: { ...alignedProject(), ...edges, "AGENTS.md": edged },
  };
  const entry = `### ${daysAgo(0)} A planted repair\n\nKind: defect\nPin: ${ALIGNED_AT}\n\nThe repair stands in \`docs/RULES.md\` until the template lands it.\n`;
  const third = {
    respelled: { "docs/UPSTREAM.md": moved["docs/UPSTREAM.md"] },
    moved: { "docs/UPSTREAM.md": moved["docs/UPSTREAM.md"], "docs/decisions/0002-planted-re-alignment.md": moved["docs/decisions/0001-planted-alignment.md"] },
    late: { "scripts/audit-docs.mjs": readFileSync(AUDIT) },
    arrow: { "docs/RULES.md": changed },
    carried: { "docs/RULES.md": changed, "docs/UPSTREAM.md": moved["docs/UPSTREAM.md"].replace("Nothing open.\n", entry) },
    // The changed file is named above the open entries, where the word carries nothing.
    noted: { "docs/RULES.md": changed, "docs/UPSTREAM.md": moved["docs/UPSTREAM.md"].replace("a lead, not a verdict.\n", "a lead, not a verdict, and `docs/RULES.md` is named here, above the open entries.\n") },
    drifted: {
      "docs/RULES.md": changed,
      "docs/NOTES.md": "# Notes\n\nA planted note, changed.\n",
      "AGENTS.md": ALIGNED_GUIDE.replace(" Frozen; do not edit.", ""),
      "docs/inherited/0001-planted.md": "# 0001. Planted\n",
      "scripts/cut-edition.mjs": "// The planted edition tool, changed.\n",
      "scripts/save-work.mjs": "// The planted save tool, changed.\n",
      "scripts/audit-docs-selftest.mjs": "// The planted selftest, changed.\n",
      "scripts/audit-docs.mjs": Buffer.concat([readFileSync(AUDIT), Buffer.from("// A planted line the style never shipped.\n")]),
    },
    quoted: { "docs/NOTES.md": "# Notes\n\nA planted note, changed.\n" },
    pathless: { "scripts/cut-edition.mjs": "// The planted edition tool, changed.\n" },
    edged: Object.fromEntries(Object.entries(edges).map(([name, text]) => [name, `${text}A planted line more.\n`])),
  };
  return [
    [HORIZON_DAYS + 1, first],
    [HORIZON_DAYS, second],
    [10, third],
    [null, { unruled: { "scripts/audit-docs.mjs": readFileSync(AUDIT) } }],
  ];
}

/** What a copy of the audit says of each planted project's alignment, in a repository of the proof's own making whose commits are dated to put every age at its edge, with the names of the three commits. */
function alignmentFindings() {
  const tree = mkdtempSync(join(tmpdir(), "planted-aligned-"));
  const said = {};
  const commits = [];
  try {
    fixtureGit(tree, "init", "-q", ".");
    fixtureGit(tree, "config", "core.autocrlf", "false");
    for (const [days, projects] of alignmentCommits()) {
      for (const [rel, content] of Object.entries(projects).flatMap(([project, files]) => Object.entries(files).map(([name, data]) => [join(project, name), data]))) {
        mkdirSync(dirname(join(tree, rel)), { recursive: true });
        writeFileSync(join(tree, rel), content);
      }
      if (days === null) continue;
      fixtureCommit(tree, daysAgo(days));
      commits.push(fixtureSaid(tree, "rev-parse", "HEAD"));
    }
    const projects = readdirSync(tree).filter((name) => name !== ".git").sort();
    const done = spawnSync(process.execPath, ["-e", SIDE_BY_SIDE, tree, ...projects], { encoding: "utf-8", env: quietEnv({ GIT_OPTIONAL_LOCKS: "0" }), maxBuffer: 64 * 1024 * 1024 });
    for (const [project, printed] of JSON.parse(done.stdout || "[]")) {
      heldToItsEnd(`the planted project ${project}`, printed);
      said[project] = printed.split("\n").filter((line) => [UNRECORDED, DRIFTED, OVERDUE, UPSTREAMLESS, ANSWERED].some((words) => line.includes(words))).sort();
    }
  } finally {
    rmSync(tree, { recursive: true, force: true });
  }
  return { said, commits };
}

/** Each line that names a file changed since a project's alignment names the commit the alignment is held from, by its first twelve characters, in its words and in the command that puts the file back; a line that names another is a broken rule. */
function heldToItsCommit(project, lines, commit) {
  const held = `${commit}`.slice(0, 12);
  const named = (line) => line.includes(`this project's commit ${held}, from which its alignment is held;`) && (line.includes(": was not there at ") || line.includes(`put the file back with git checkout ${held} -- ${line.split(": ")[0]}, or `));
  if (!Array.isArray(lines) || !lines.every(named)) wrong(`of the planted project ${project} the audit named another commit than ${held} as the one its alignment is held from: ${JSON.stringify(lines)}`);
}

/**
 * A project a day past the horizon is named, with a state file or without one, and one on the horizon's day is not, a
 * postponement in writing answers it in the Deferred section alone, opening its line as the rule gives it, naming the
 * aligned commit in any spelling from seven characters to its whole name and going on to a reason, and one that names
 * another commit is named for it, a commit spelled anew keeps its first day and one moved to starts a new one, a
 * project older than the rule is counted from the rule's arrival and one the rule has not reached is not counted, a
 * commit no record names is named, one a record names without its first character among them, each file the style
 * carries verbatim that changed since the alignment is named with the commit the alignment is held from and no other
 * file is, the selftest among them and a document a row quoted inside a line marks not, but for one an open entry
 * carries, where a word above the open entries carries none, a row whose words follow its bar with nothing between
 * them is one the freeze reads and one that opens past the margin or whose link has no words is not, a row that names
 * no path stops nothing, an arrow at its host's commit is left alone, and a project whose commit carries its style's
 * records and no upstream file is named where one that carries neither is not. The ages are planted at their edge, so
 * the proof starts over where the day turned while it ran.
 */
function proveAlignment() {
  const day = daysAgo(0);
  const { said, commits } = alignmentFindings();
  if (daysAgo(0) !== day) {
    proveAlignment();
    return;
  }
  const overdue = [`docs/UPSTREAM.md: aligned at ${ALIGNED_AT} for ${HORIZON_DAYS + 1} days, past the ${HORIZON_DAYS}-day horizon`];
  const wanted = {
    aged: overdue,
    respelled: overdue,
    drifted: ["docs/RULES.md: differs", "docs/inherited/0001-planted.md: was not there", "scripts/audit-docs-selftest.mjs: differs", "scripts/audit-docs.mjs: differs", "scripts/cut-edition.mjs: differs", "scripts/save-work.mjs: differs"],
    unrecorded: [`docs/UPSTREAM.md: aligned at ${ALIGNED_AT}, and ${UNRECORDED}`],
    misrecorded: [`docs/UPSTREAM.md: aligned at ${ALIGNED_AT}, and ${UNRECORDED}`],
    noted: ["docs/RULES.md: differs"],
    pathless: ["scripts/cut-edition.mjs: differs"],
    edged: ["docs/TIGHT.md: differs"],
    stateless: overdue,
    fileless: [`docs/UPSTREAM.md: ${UPSTREAMLESS}`],
  };
  for (const project of Object.keys(postponedProjects())) wanted[project] = project.startsWith("postponed") ? [] : overdue;
  // The entry that names another commit is named for it too, by its line in the state file.
  wanted["unanswered-elsewhere"] = [`STATE.md:${STATE_CANON.split("\n").indexOf("- Nothing deferred.") + 1}: postpones the re-alignment past ${ELSEWHERE}`, ...overdue];
  for (const project of ["arrow", "bare", "carried", "fresh", "late", "moved", "quoted", "unruled", ...Object.keys(wanted)]) {
    const found = said[project] ?? [];
    const starts = wanted[project] ?? [];
    if (found.length !== starts.length || !found.every((line, index) => line.startsWith(starts[index]))) {
      wrong(`of the planted project ${project} the audit said ${JSON.stringify(found)} of its alignment, where ${JSON.stringify(starts)} was due`);
    }
  }
  // The drifted project was aligned in the second commit, which is the one each of its findings names.
  heldToItsCommit("drifted", said.drifted, commits[1]);
}

/** A legal state file, every section holding its empty line, that the point plants are cut from. */
const STATE_CANON = "# Project State\n\n## Now\n\n- Nothing in flight.\n\n## Next\n\n- Nothing queued.\n\n## Deferred\n\n- Nothing deferred.\n\n## Blocked\n\n- Nothing blocked.\n";

/** A calendar date some days back on the local clock, the one the audit reads a stamp against. */
function daysAgo(days) {
  const day = new Date();
  day.setDate(day.getDate() - days);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
}

const UPSTREAM_HEAD = "# Upstream\n\nAligned to Planted at 0123456789ab.\n\nEvery entry is a lead, not a verdict.\n\n## Open\n\n";
const UPSTREAM_PARTS = "**What it is.** x.\n\n**How the work surfaced it.** x.\n\n**Why it is believed better.** x.\n\n**Records checked.** None.\n";

// Paths whose lengths are chosen so the cut falls where one character decides it: a hundred that fill a run to
// the last character, then one a character longer and ninety-eight more that leave a run one character short of
// taking the next, then that next one, alone.
const RUN_PATHS = Array.from({ length: 200 }, (_, n) => `f/${String(n).padStart(3, "0")}-${"x".repeat(n === 100 ? 61 : 60)}.md`);
const RUN_CUTS = [RUN_PATHS.slice(0, 100), RUN_PATHS.slice(100, 199), RUN_PATHS.slice(199)];

/**
 * The audit shows what the spelling pass read and not how its runs were cut, so a stand-in for the tool, first
 * on the path, records what it is handed in a repository of the proof's own making: the tracked files and
 * nothing else, in git's order, cut where the limit asks and nowhere else. A system that runs only a compiled
 * program by name cannot be handed the stand-in, and the proof says so there.
 */
function proveSpellingRuns() {
  if (process.platform === "win32") {
    console.log("spelling runs plant skipped: this system runs only a compiled program by name, so no stand-in for the tool can be handed to the audit");
    return;
  }
  const scratch = mkdtempSync(join(tmpdir(), "planted-runs-"));
  const calls = join(scratch, "calls.txt");
  const tree = join(scratch, "tree");
  const file = (rel, text) => {
    mkdirSync(dirname(join(tree, rel)), { recursive: true });
    writeFileSync(join(tree, rel), text);
  };
  try {
    mkdirSync(join(scratch, "bin"));
    writeFileSync(join(scratch, "bin", "codespell"), `#!/bin/sh\n( IFS='\t'; printf '%s\\n' "$*" ) >> '${calls}'\n`, { mode: 0o755 });
    file("scripts/audit-docs.mjs", readFileSync(AUDIT));
    for (const rel of [...RUN_PATHS, ".hidden/notes.md", "claims/notes.md", "planted.map", "turned"]) file(rel, "Planted.\n");
    fixtureGit(tree, "init", "-q", ".");
    fixtureGit(tree, "add", "-A");
    // A path git tracks as a file becomes a folder on disk, and a file is written that git does not track.
    unlinkSync(join(tree, "turned"));
    file("turned/notes.md", "Planted.\n");
    file("untracked.md", "Planted.\n");
    const done = spawnSync(process.execPath, [join(tree, "scripts", "audit-docs.mjs")], { cwd: tree, encoding: "utf-8", env: fixtureEnv({ PATH: `${join(scratch, "bin")}${delimiter}${process.env.PATH}` }) });
    heldToItsEnd("the repository whose speller is a stand-in", done.stdout, done.stderr);
    const handed = existsSync(calls) ? readFileSync(calls, "utf-8").split("\n").filter(Boolean).map((line) => line.split("\t")) : [];
    // A call opens with its options, each a name and a value, and the paths follow.
    const runs = handed.filter((args) => args[0] !== "--version").map((args) => args.slice(args.findIndex((arg, index) => index % 2 === 0 && !arg.startsWith("--"))));
    if (JSON.stringify(runs) !== JSON.stringify(RUN_CUTS)) {
      wrong(`the tool was handed ${runs.length} run(s) of ${runs.map((run) => run.length).join(", ")} path(s), ${runs.flat().filter((rel) => !RUN_PATHS.includes(rel)).length} of them not the planted files, where runs of ${RUN_CUTS.map((run) => run.length).join(", ")} were due`);
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/**
 * The names of the records of the project's own that the last commit holds, in order. The immutability check reads
 * an edit to a record as a change against the last commit, so a record that commit does not hold, one git does not
 * track or one that is only staged, has no change for it to refuse, and a plant on one proves nothing.
 */
function landedRecords() {
  const held = new Set(git("ls-tree", "-r", "-z", "--name-only", "HEAD", "--", "docs/decisions").split("\0").filter(Boolean).map((rel) => rel.split("/").pop()));
  return readdirSync(join(ROOT, "docs", "decisions")).sort().filter((name) => name.endsWith(".md") && held.has(name));
}

/** The text of one record of the project's own. */
function recordText(name) {
  return readFileSync(join(ROOT, "docs", "decisions", name), "utf-8");
}

/** The lowest-numbered accepted record of the project's own that the last commit holds, read with either line ending, or undefined. */
function acceptedRecord() {
  return landedRecords().find((name) => /\r?\nStatus: Accepted\r?\n/.test(recordText(name)));
}

/** A record the last commit does not hold, untracked or entered in the index alone, sorting before every real one, is never the record the immutability plant chooses. */
function proveLandedChoice() {
  for (const [name, staged] of [["0000-planted-untracked-record.md", false], ["0000-planted-staged-record.md", true]]) {
    const rel = `docs/decisions/${name}`;
    try {
      plant(rel, "# 0000. Planted\n\nStatus: Accepted\nDate: 2026-01-01\n\n## Decision\n\nPlanted.\n");
      if (staged) track(rel);
      if (acceptedRecord() === name) wrong(`the immutability plant chose ${staged ? "a staged" : "an untracked"} record, whose edit the immutability check cannot see`);
    } finally {
      untrack(rel);
      unplant(rel);
    }
  }
}

function proveAnchors() {
  const scopes = [
    ["immutability", "records held immutable on every line beyond their Status line and a link target repaired to resolve: every file below a subfolder of docs/"],
    ["queue age", "entries of Next, Deferred, and Blocked held to two horizons of unchanged text"],
    ["filename cap", "record filenames held to seventy-two characters"],
    ["disposition", "records the inherited folder gained held to a citing record of the project's own"],
    ["em dash budget", "records held to the em dash budget of two per file"],
  ];
  for (const [label, scope] of scopes) {
    const arrival = git("log", "--reverse", "--format=%H", "-S", scope, "--", "scripts/audit-docs.mjs").split(/\s+/).filter(Boolean)[0];
    if (!arrival) console.log(`anchor plant skipped: the ${label} scope sentence has not reached history yet`);
    else if (git("show", `${arrival}^:scripts/audit-docs.mjs`).includes(scope)) wrong(`the ${label} anchor is older than the commit that introduced the current scope`);
  }
}


/** The lowest record number no record under docs/inherited uses, from one up; the folder may not exist yet. */
function freeInheritedNumber() {
  const inherited = join(ROOT, "docs", "inherited");
  const taken = new Set(existsSync(inherited) ? readdirSync(inherited).map((name) => name.slice(0, 4)) : []);
  for (let n = 1; n < 10000; n += 1) {
    const candidate = String(n).padStart(4, "0");
    if (!taken.has(candidate)) return candidate;
  }
  return "9999";
}

// The branch the tree's plants hold at main's tip, and the call that takes it back.
const STALE_BRANCH = "planted-stale-branch";
const STALE_BRANCH_BACK = ["branch", "-D", STALE_BRANCH];

/** Record numbers no record under docs/decisions uses, from nine hundred up, as many as asked for. */
function freeNumbers(count) {
  const taken = new Set(readdirSync(join(ROOT, "docs", "decisions")).map((name) => name.slice(0, 4)));
  const free = [];
  for (let n = 900; n < 10000 && free.length < count; n += 1) {
    const candidate = String(n).padStart(4, "0");
    if (!taken.has(candidate)) free.push(candidate);
  }
  return free;
}

/** Write a plant that stands for one run, and keep how it leaves. */
function plantFor(undo, rel, content) {
  undo.push(() => unplant(rel));
  plant(rel, content);
}

/** Give a file of the tree other bytes for one run, or write one the tree lacks, and keep how its own bytes come back. */
function borrow(undo, rel, content) {
  const path = join(ROOT, rel);
  const original = existsSync(path) ? readFileSync(path) : null;
  undo.push(() => (original === null ? unplant(rel) : writeFileSync(path, original)));
  plant(rel, content);
}

/** The number of the line that opens with the words given, in a text. */
function lineAt(text, opening) {
  return text.split("\n").findIndex((line) => line.startsWith(opening)) + 1;
}

/** The branch plant: a local branch at main's tip, which main already holds. */
function plantBranch(undo) {
  if (git("rev-parse", "--verify", "--quiet", "refs/heads/main").trim() === "") {
    console.log("stale branch plant skipped: no local branch named main");
    return [];
  }
  undo.push(() => unplantGit(STALE_BRANCH_BACK));
  plantGit(["branch", STALE_BRANCH, "main"], STALE_BRANCH_BACK);
  return [[`branch ${STALE_BRANCH} is already merged into main`, "the stale branch plant"]];
}

// What the tracked plants enter in the index for the run, each with the findings it is due: a folder and a layer
// with no room, a root file no document names, a file under docs/ that is no markdown, a file in a folder of docs/
// with no row, a file over the dash budget, one with a character no reader sees, one that cites a record by its
// number alone, one with a byte outside UTF-8, a suite that patches a module, and a folder with a guide of its own
// and no audit.
const TRACKED_PLANTS = [
  ["stray-planted/note.txt", "nobody gave this a room\n", ["stray-planted/: exists in the tree but has no room"]],
  ["src/planted-layer/note.ts", "export const planted = 1;\n", ["src/planted-layer/: exists in the tree but has no room"]],
  ["ROGUE-PLANTED.txt", "nobody named this\n", ["ROGUE-PLANTED.txt: sits at the root but neither the map nor the baseline names it"]],
  ["docs/planted.png", "not a document\n", ["docs/planted.png: docs/ holds markdown documents only"]],
  ["docs/planted-folder/GUIDE.md", "# Guide\n", ["docs/planted-folder/ has no row in the AGENTS.md index", "a file below a docs/ subfolder is a dated record named YYYY-MM-DD-short-kebab-title.md"]],
  ["docs/PLANTED-DASHES.md", "\u2014 \u2014 \u2014\n", ["docs/PLANTED-DASHES.md carries 3 em dashes; the budget is 2 per file"]],
  ["docs/PLANTED-INVISIBLE.md", "a\u200bb\n", ["docs/PLANTED-INVISIBLE.md:1: carries U+200B, an invisible character"]],
  ["docs/PLANTED-CITED.md", "# Planted\n\nSee decision 0001 in passing.\n", ["docs/PLANTED-CITED.md:3: cites record 0001 by bare number"]],
  ["docs/PLANTED-BYTES.md", Buffer.concat([Buffer.from("# Planted\n\nA line.\nA line with the byte "), Buffer.from([0xe9]), Buffer.from(" in it.\n")]), [`docs/PLANTED-BYTES.md:4: ${FOREIGN_BYTE}`]],
  ["tests/planted-seam.ts", 'vi.mock("@/shared/api")\n', ["tests/planted-seam.ts:1: patches a module with 'vi.mock('; module mocking is banned"]],
  ["planted-kept/AGENTS.md", "# Planted guide\n", ["planted-kept/: carries a guide of its own and no docs audit", `planted-kept/: ${UNNAMED}`]],
];

/** The tracked plants, written and entered in the index by intent-to-add, so the checks that read the tracked tree see them. */
function plantTracked(undo) {
  const rels = TRACKED_PLANTS.map(([rel]) => rel);
  undo.push(() => untrack(...rels));
  for (const [rel, content] of TRACKED_PLANTS) plantFor(undo, rel, content);
  track(...rels);
  return TRACKED_PLANTS.flatMap(([rel, , needles]) => needles.map((needle) => [needle, `the tracked plant ${rel}`]));
}

/** The plants under docs/ that git does not track: two flat documents, records named out of the form, past the cap and under one number, a copy of an inherited record, a record with a dead link, and a record main does not hold that carries three spliced clauses, one across a wrap and one in a list item, beside a label, a list's opening and a label of two words behind a list marker. */
function plantRecords(undo) {
  const [twin, copied, linked, spliced, long] = freeNumbers(5);
  const carried = freeInheritedNumber();
  const head = "\n\nStatus: Accepted\nDate: 2026-01-01\n\n";
  const copy = `${head}## Decision\n\nPlanted twice.\n`;
  const splices = "## Context\n\nThe reader found the second defect, which is why: the dot was gone.\n- **A label.** Rejected: it duplicates what the tree records.\nThe audit gains three checks:\n\nReproduced in a fresh environment with the seat's development\nrequirements: the revealed type was nothing.\n- Completeness review: collapsed, the marker is not a word.\n- The agent ran the whole review: it found the marker counted.\n";
  const plants = {
    "docs/lowercase-planted.md": "# Planted\n",
    "docs/PLANTED.md": `# Planted\n\n${"word ".repeat(2001)}\n`,
    "docs/decisions/bad-name-planted.md": "# Bad\n",
    [`docs/decisions/${long}-planted-with-a-title-so-long-that-it-runs-past-the-seventy-two-character-cap.md`]: `# ${long}. Planted${head}`,
    [`docs/decisions/${twin}-planted-twin-a.md`]: `# ${twin}. Planted twin${head}`,
    [`docs/decisions/${twin}-planted-twin-b.md`]: `# ${twin}. Planted twin${head}`,
    [`docs/inherited/${carried}-planted-template.md`]: `# ${carried}. Planted template${copy}`,
    [`docs/decisions/${copied}-planted-template.md`]: `# ${copied}. Planted template${copy.replace("Status: Accepted", "Status: Superseded by 0999")}`,
    [`docs/decisions/${linked}-planted-dead-link.md`]: `# ${linked}. Planted dead link${head}## Decision\n\nSee [gone](../GONE-PLANTED.md) here.\n`,
    [`docs/decisions/${spliced}-planted-splice.md`]: `# ${spliced}. Planted splice${head}${splices}`,
  };
  for (const [rel, content] of Object.entries(plants)) plantFor(undo, rel, content);
  return [
    ["docs/lowercase-planted.md: organic documents are UPPERCASE markdown", "a flat document in small letters"],
    ["docs/PLANTED.md: not registered in the AGENTS.md index", "a flat document with no row"],
    [`docs/PLANTED.md: 2003 words of prose against the ${BUDGET_WORDS}-word budget`, "a flat document past the budget"],
    ["docs/decisions/bad-name-planted.md: records are named NNNN-short-kebab-title.md", "a record named out of the form"],
    [`docs/decisions/${long}-planted-with-a-title-so-long-that-it-runs-past-the-seventy-two-character-cap.md: filename is 84 characters, the cap is ${NAME_CAP}`, "a record named past the cap"],
    [`share the number ${twin}`, "two records under one number"],
    [`is the template's record docs/inherited/${carried}-planted-template.md`, "a copy of an inherited record"],
    [`docs/decisions/${linked}-planted-dead-link.md:8: links to ../GONE-PLANTED.md, which does not resolve`, "a dead link in a record"],
    ...[8, 13, 15].map((line) => [`docs/decisions/${spliced}-planted-splice.md:${line}: the colon after`, "a spliced clause in a record main does not hold"]),
  ];
}

/** The plants outside docs/ that git does not track: a workflow whose action is pinned by a tag, and a component with a raw palette class. */
function plantCode(undo) {
  const due = [];
  plantFor(undo, ".github/workflows/PLANTED.yml", "on: push\njobs:\n  planted:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n");
  due.push([".github/workflows/PLANTED.yml:6: actions/checkout@v7 is pinned by a name that can move", "a workflow action pinned by tag"]);
  if (!existsSync(join(ROOT, "src"))) console.log("palette plant skipped: this tree has no src/");
  else {
    plantFor(undo, "src/planted-selftest.tsx", 'export const Planted = () => <div className="bg-red-500" />;\n');
    due.push(['src/planted-selftest.tsx:1: raw palette class "bg-red-500"; colors come from the token utilities', "the raw palette plant"]);
  }
  return due;
}

/** What is appended to the guide for the run, with what each appended line is due: two paths and a link the tree lacks, a record cited without its title, a paragraph of eight references and a banned word. */
function plantGuide(undo) {
  const path = join(ROOT, "AGENTS.md");
  if (!existsSync(path)) {
    console.log("append plant skipped: AGENTS.md is not in this tree");
    return [];
  }
  const name = readdirSync(join(ROOT, "docs", "decisions")).sort().find((entry) => entry.endsWith(".md") && recordText(entry).split("\n")[0].includes(". "));
  const cited = name ? `\nSee [decision ${name.slice(0, 4)}](docs/decisions/${name}) in passing.\n` : "";
  if (!name) console.log("citation plant skipped: no titled record in this tree");
  const names = Array.from({ length: 8 }, (_, n) => `\`planted_${n}\``).join(", ");
  const text = `${readFileSync(path, "utf-8")}\nNames \`docs/GHOST-PLANTED.md\` and \`.github/workflows/GHOST-PLANTED.yml\` and links [nowhere](docs/NOWHERE-PLANTED.md) in passing.\n${cited}\nThe planted paragraph names ${names} in one breath.\n\nWe delve into it here.\n`;
  borrow(undo, "AGENTS.md", text);
  const at = (opening) => `AGENTS.md:${lineAt(text, opening)}: `;
  return [
    [`${at("Names `docs/GHOST-PLANTED.md`")}names \`docs/GHOST-PLANTED.md\`, which does not exist`, "a path the guide names"],
    [`${at("Names `docs/GHOST-PLANTED.md`")}names \`.github/workflows/GHOST-PLANTED.yml\`, which does not exist`, "a path under a dot folder the guide names"],
    [`${at("Names `docs/GHOST-PLANTED.md`")}links to docs/NOWHERE-PLANTED.md, which does not resolve`, "a link in the guide"],
    ...(name ? [[`${at("See [decision ")}cites ${name.slice(0, 4)} without its title`, "a record the guide cites without its title"]] : []),
    [`${at("The planted paragraph names")}this paragraph names 8 references`, "a paragraph of eight references in the guide"],
    [`${at("We delve into it here.")}inflated vocabulary or weasel attribution, 'delve'`, "a banned word in the guide"],
  ];
}

/** What is appended to the map and to the readme for the run: a drawn file no folder holds, a floor claim that is not the manifest's, and a misspelling, advised where a speller stands on the path. */
function plantAppended(undo) {
  const due = [];
  const append = (rel, text) => {
    if (existsSync(join(ROOT, rel))) borrow(undo, rel, Buffer.concat([readFileSync(join(ROOT, rel)), Buffer.from(text)]));
    else console.log(`append plant skipped: ${rel} is not in this tree`);
    return existsSync(join(ROOT, rel));
  };
  if (append("docs/ARCHITECTURE.md", "\n```text\nplanted/\n\u2514\u2500\u2500 ghost_planted_file.ts\n```\n")) due.push(["the tree names ghost_planted_file.ts, which exists nowhere in this repository", "a file the map draws"]);
  const engines = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf-8")).engines?.node?.match(/>=\s*(\d+(?:\.\d+)*)/)?.[1];
  const claimed = engines === "18" ? "20" : "18";
  const spelled = spelledIn(process.env);
  if (!append("README.md", `\nRequires Node ${claimed}+ here.\n\nThe reciever waits here.\n`)) return due; // codespell:ignore reciever
  if (engines) due.push([`README.md: claims Node ${claimed}+ while engines declares ${engines}`, "a floor claim in the readme"]);
  else console.log("version plant skipped: package.json declares no engines floor");
  if (spelled) due.push(["reciever ==> receiver", "a misspelling in the readme"]); // codespell:ignore reciever
  else console.log("spelling plant skipped: codespell is not on PATH");
  return due;
}

/** The state file as the run reads it: a section renamed, an entry of Blocked past its horizon and six entries in Now. */
function plantState(undo) {
  const path = join(ROOT, "STATE.md");
  if (!existsSync(path)) {
    console.log("STATE plants skipped: no STATE.md in this tree");
    return [];
  }
  const six = Array.from({ length: 6 }, (_, n) => `- Planted in-flight work ${n} (${TODAY})\n`).join("");
  const planted = readFileSync(path, "utf-8").replace(/\r\n/g, "\n").replace("## Next", "## Queue").replace("## Blocked\n", "## Blocked\n\n- Planted stale blocked work (2025-01-01)\n").replace("## Now\n", `## Now\n\n${six}`);
  borrow(undo, "STATE.md", planted);
  return [["not the four the schema fixes", "a STATE plant"], [`against the ${HORIZON_DAYS}-day horizon of Blocked`, "a STATE plant"], [`entries against the cap of ${NOW_CAP}`, "a STATE plant"]];
}

// Rows the ledger plant inserts below the ledger's header, each with the finding its own line must raise.
const INVARIANT_PLANTS = [
  ["| Planted claim with a ghost holder. | `docs/GHOST-PLANTED.md` | listed cases |", "holder docs/GHOST-PLANTED.md is not a tracked file"],
  ['| Planted claim with a rung off the list. | `AGENTS.md` "Documentation index" | proved |', "rung 'proved' is not one of"],
  ["| Planted claim held by review under another rung. | review | impossible |", "a holder of review pairs only with the rung review"],
  ["| Planted claim short of a cell. | review |", "three cells and none empty"],
];

/** The ledger as the run reads it, the planted rows below its header, each due its finding at its own line and the row review holds due its advice. */
function plantLedger(undo) {
  const path = join(ROOT, "docs", "INVARIANTS.md");
  if (!existsSync(path)) {
    console.log("invariant plants skipped: no docs/INVARIANTS.md in this tree");
    return [];
  }
  const lines = readFileSync(path, "utf-8").replace(/\r\n/g, "\n").split("\n");
  const separator = lines.indexOf("| Claim | Held by | Rung |") + 1;
  borrow(undo, "docs/INVARIANTS.md", [...lines.slice(0, separator + 1), ...INVARIANT_PLANTS.map(([row]) => row), ...lines.slice(separator + 1)].join("\n"));
  const due = INVARIANT_PLANTS.map(([row, needle], offset) => [`docs/INVARIANTS.md:${separator + 2 + offset}: `, needle, `invariant plant ${JSON.stringify(row)}`]);
  return [...due, [`docs/INVARIANTS.md:${separator + 4}: held by review alone`, "", "the review row"]];
}

/** The files the run reads other bytes of, each with what it is due: an upstream file whose entry names no kind, an ignore file without the working trees' folders, and a manifest that approves an install script the lock installs at another version and one it never installs. */
function plantBorrowed(undo) {
  const due = [];
  borrow(undo, "docs/UPSTREAM.md", `${UPSTREAM_HEAD}### ${TODAY} Planted entry\n\nPin: 0123456789ab\n\n${UPSTREAM_PARTS}`);
  due.push(["Planted entry: no Kind line reading improvement or defect", "an UPSTREAM.md plant"]);
  if (!existsSync(join(ROOT, ".gitignore"))) console.log("ignore plant skipped: no .gitignore in this tree");
  else {
    borrow(undo, ".gitignore", `${readFileSync(join(ROOT, ".gitignore"), "utf-8").split(/\r?\n/).filter((line) => ![".worktrees/", ".claude/worktrees/"].includes(line.trim())).join("\n")}\n`);
    due.push([".gitignore: a second working tree's directory is ignored before it is created", "the ignore plant"]);
  }
  const lock = join(ROOT, "package-lock.json");
  if (!existsSync(lock)) {
    console.log("approval plant skipped: no package-lock.json in this tree");
    return due;
  }
  // A package the lock installs, so a check that read the name and not the version would pass the plant.
  const installed = Object.keys(JSON.parse(readFileSync(lock, "utf-8")).packages ?? {}).find((key) => key.startsWith("node_modules/"));
  const name = installed?.slice("node_modules/".length) ?? "planted-package";
  const manifest = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf-8"));
  manifest.allowScripts = { ...manifest.allowScripts, [`${name}@0.0.0-planted`]: true, "planted-unversioned": true };
  borrow(undo, "package.json", `${JSON.stringify(manifest, null, 2)}\n`);
  due.push([`package.json: allowScripts approves ${name} at 0.0.0-planted, which package-lock.json does not install`, "an approval the lock installs at another version"]);
  due.push(["package.json: allowScripts approves planted-unversioned, which package-lock.json does not install", "an approval the lock never installs"]);
  return due;
}

/** A line added to the body of a record the last commit holds, which no record admits. */
function plantRecordEdit(undo) {
  const name = acceptedRecord();
  if (!name) {
    console.log("immutability plant skipped: the last commit holds no accepted record of this project's own to plant on");
    return [];
  }
  borrow(undo, `docs/decisions/${name}`, Buffer.concat([readFileSync(join(ROOT, "docs", "decisions", name)), Buffer.from("\nplanted body edit\n")]));
  return [[`docs/decisions/${name}: edited beyond its Status line in the working tree`, `a body edit to ${name}`]];
}

/**
 * Every plant the tree itself takes, standing together for one run of the audit, so each check that reads the tree
 * fires once on a planted defect, through the audit's own list and over the tree's own files, and every plant
 * leaves: a branch main already holds, files entered in the index by intent-to-add, files git does not track,
 * lines appended to the guide, the map and the readme, the state file, the ledger, the upstream file, the ignore
 * file and the manifest read with other bytes, and a line added to a record the last commit holds. The points of
 * each rule and the cases it leaves alone are proved on projects of the proofs' own making.
 */
function proveTreePlants() {
  const undo = [];
  try {
    const due = [...plantBranch(undo), ...plantTracked(undo), ...plantRecords(undo), ...plantCode(undo), ...plantGuide(undo), ...plantAppended(undo), ...plantState(undo), ...plantBorrowed(undo), ...plantRecordEdit(undo)];
    const rows = plantLedger(undo);
    const lines = audit();
    for (const [needle, label] of due) expect(lines, needle, label);
    for (const [where, needle, label] of rows) expect(lines.filter((line) => line.trimStart().startsWith(where)), needle, label);
  } finally {
    for (const back of undo.reverse()) back();
  }
}

/** Where the planted branch's name is taken, the proof of the tree's plants stops in git's words, before anything else is planted, and leaves standing the branch it did not make. */
function proveRefusedBranch() {
  if (git("rev-parse", "--verify", "--quiet", "refs/heads/main").trim() === "") {
    console.log("refused branch plant skipped: no local branch named main");
    return;
  }
  const said = refusal(["branch", STALE_BRANCH, "main"]);
  if (said) throw new NotPlanted(said);
  try {
    if (!stops(proveTreePlants)) wrong("the tree's plants were judged with a branch the proof could not make");
  } finally {
    if (refusal(["rev-parse", "--verify", "--quiet", `refs/heads/${STALE_BRANCH}`])) {
      wrong("the proof of the tree's plants removed a branch it did not make");
    } else {
      plantedInGit.set(STALE_BRANCH_BACK.join(" "), "");
      unplantGit(STALE_BRANCH_BACK);
    }
  }
}

/** One call run with its lines kept off the terminal and its broken rules kept out of the count: what it printed, how many rules it called broken, and the refusal that stopped it, if one did. */
function captured(call) {
  const lines = [];
  const log = console.log;
  const counted = failures;
  let refused = null;
  console.log = (line) => lines.push(String(line));
  try {
    call();
  } catch (error) {
    if (!(error instanceof NotPlanted)) throw error;
    refused = error;
  } finally {
    console.log = log;
  }
  const broken = failures - counted;
  failures = counted;
  return { lines, broken, refused };
}

/** Whether a proof stopped on a refused plant. */
function stops(proof) {
  return captured(proof).refused !== null;
}

/** What git sees changed or untracked in this project's tree, which a proof stopped by a refusal must leave as it found it. */
function treeState() {
  return git("status", "--porcelain", "--untracked-files=all", "--", ".");
}

/** With the index where git cannot write it, each proof that plants there stops in git's words, none judges a plant git never held, and no planted file or branch stays. */
function proveRefusedIndex() {
  const before = treeState();
  const held = process.env.GIT_INDEX_FILE;
  const scratch = mkdtempSync(join(tmpdir(), "planted-index-"));
  process.env.GIT_INDEX_FILE = join(scratch, "absent", "index");
  try {
    for (const proof of [proveTreePlants, proveLandedChoice]) {
      if (!stops(proof)) wrong(`${proof.name} judged a plant the index never held`);
    }
  } finally {
    if (held === undefined) delete process.env.GIT_INDEX_FILE;
    else process.env.GIT_INDEX_FILE = held;
    rmSync(scratch, { recursive: true, force: true });
  }
  if (plantedInGit.size > 0 || treeState() !== before) wrong("a proof stopped by a refused plant left a file in the tree or a plant in the selftest's own count");
}

/** A git write git refuses comes back as the call, its exit status and git's own words, one git does comes back as nothing, and a refused plant stops its proof and is not counted as standing. */
function proveRefusalWords() {
  const absent = "planted-absent/never-written.md";
  const said = refusal(["add", "-N", "--", absent]);
  if (!/^git add -N -- planted-absent\/never-written\.md exited [1-9][0-9]*: \S/.test(said) || said.endsWith("git said nothing")) wrong(`a refused git write came back as ${JSON.stringify(said)}, not as the call, its exit status and git's words`);
  if (refusal(["rev-parse", "--git-dir"])) wrong("a git call that succeeded came back as a refusal");
  const { refused } = captured(() => track(absent));
  if (refused === null) wrong("a plant git refused did not stop its proof");
  else if (!refused.message.startsWith(`git add -N -- ${absent} exited `)) wrong(`a refused plant stopped its proof with ${JSON.stringify(refused.message)}, not with git's refusal`);
  if (plantedInGit.size > 0) wrong(`a plant git refused was counted as standing: ${stillPlanted().join("; ")}`);
  if (captured(() => fixtureGit(ROOT, "rev-parse", "--verify", "--quiet", "refs/heads/planted-absent-branch")).refused === null) wrong("a call git refused in a tree of a proof's own making did not stop its proof");
}

/** A take-back of what this run never made asks git nothing, one no proof asked for is named as such, and one git refuses is kept beside its call. */
function proveKeptRefusal() {
  const absent = "planted-absent/never-entered.md";
  const call = `rm --cached -q -- ${absent}`;
  untrack(absent);
  if (plantedInGit.size > 0) wrong("taking back a plant this run never made was kept as a refusal, so git was asked");
  plantedInGit.set(call, "");
  try {
    if (stillPlanted().join("\n") !== `git ${call} was never asked`) wrong(`a plant no proof took back was named as ${JSON.stringify(stillPlanted())}`);
    untrack(absent);
    if (!(plantedInGit.get(call) ?? "").startsWith(`git ${call} exited `)) wrong(`a take-back git refused was kept as ${JSON.stringify(plantedInGit.get(call))}, not beside its call in git's words`);
  } finally {
    plantedInGit.delete(call);
  }
}

/** A planted path enters the index and leaves it, seen through git's own list of the tracked tree, and nothing is left counted as standing. */
function provePlantRoundTrip() {
  const rel = "planted-round-trip.md";
  const listed = () => git("ls-files", "--", rel).trim() !== "";
  plant(rel, "# Planted\n");
  try {
    track(rel);
    if (!listed()) wrong("a plant git accepted is not in the tracked tree the audit reads");
    untrack(rel);
    if (listed() || plantedInGit.size > 0) wrong("a plant taken back still stands, in the index or in the selftest's own count");
  } finally {
    untrack(rel);
    unplant(rel);
  }
}

const ALL_FIRE = "every rule fires";

/**
 * The proofs a selftest's source defines and nothing runs, each a function at the top of the file, named as a
 * proof, whose name stands nowhere but where it is defined, a line that is a comment left out of the reading.
 */
function unrunProofs(source) {
  const code = source.replace(/^\s*(\/\/|\/\*|\*).*$/gm, "");
  const defined = [...code.matchAll(/^function (prove\w*)\(/gm)].map((match) => match[1]);
  return defined.filter((name) => code.split(new RegExp(`\\b${name}\\b`)).length === 2).sort();
}

/**
 * Of the proofs in a source of this proof's own making, one on the list, one called by that proof, one defined
 * inside that proof and one left out, with a comment that still carries its name, the one left out alone is
 * named as never run.
 */
function proveUnrunProofs() {
  const planted = "function proveListed() {\n  function proveInside() {}\n  proveCalled();\n}\nfunction proveCalled() {}\nfunction proveLeftOut() {}\n// proveLeftOut waits here.\nrunProofs([proveListed]);\n";
  const named = unrunProofs(planted);
  if (named.join() !== "proveLeftOut") wrong(`of four planted proofs, one on the list, one called, one defined inside another and one left out, ${JSON.stringify(named)} were named as never run`);
}

/** Run each proof, and name each one git kept from planting with git's refusal, counted apart and never as a broken rule; asked for the first alone, no proof runs after one that failed or was kept from running. */
function runProofs(proofs, first = false) {
  let unproven = 0;
  const before = failures;
  for (const proof of proofs) {
    if (first && (failures > before || unproven > 0)) break;
    try {
      proof();
    } catch (error) {
      if (!(error instanceof NotPlanted)) throw error;
      unproven += 1;
      console.log(`NOT PROVEN: ${proof.name} could not plant what it judges, ${error.message}`);
    }
  }
  return unproven;
}

/** The selftest's last lines, which say every rule fires only when each rule fired, each proof ran and nothing a proof planted in git still stands. */
function closing(broken, unproven, planted) {
  const lines = planted.map((said) => `STILL PLANTED: ${said}`);
  if (broken > 0) lines.push(`${broken} rule(s) do not work`);
  if (unproven > 0) lines.push(`${unproven} proof(s) could not plant what they judge, since git refused the write, so their rules are neither proven nor broken`);
  if (planted.length > 0) lines.push(`${planted.length} plant(s) git still holds, each named above by the call that takes it back`);
  return lines.length > 0 ? lines : [ALL_FIRE];
}

/** Print the selftest's last lines, with every plant git still holds, and give the exit status, zero only when every rule fires. */
function close(broken, unproven) {
  const last = closing(broken, unproven, stillPlanted()).join("\n");
  console.log(last);
  return last === ALL_FIRE ? 0 : 1;
}

// What the selftest's last lines must be for each count of broken rules, of proofs git kept from running,
// and of plants git still holds.
const CLOSINGS = [
  [[0, 0, []], ["every rule fires"]],
  [[2, 0, []], ["2 rule(s) do not work"]],
  [[0, 1, []], ["1 proof(s) could not plant what they judge, since git refused the write, so their rules are neither proven nor broken"]],
  [[0, 0, ["planted words"]], ["STILL PLANTED: planted words", "1 plant(s) git still holds, each named above by the call that takes it back"]],
  [
    [2, 1, ["planted words"]],
    [
      "STILL PLANTED: planted words",
      "2 rule(s) do not work",
      "1 proof(s) could not plant what they judge, since git refused the write, so their rules are neither proven nor broken",
      "1 plant(s) git still holds, each named above by the call that takes it back",
    ],
  ],
];

/** A proof git kept from planting is named once with git's refusal and counted apart from the rules that did not fire, no proof runs after the first that fails or is refused where the first alone is asked for, and the last lines say every rule fires only when nothing is broken, unproven or still planted. */
function proveProofCount() {
  let unproven = 0;
  const refusedProof = () => {
    throw new NotPlanted("git add -N -- planted.md exited 128: planted words");
  };
  const { lines, broken } = captured(() => {
    unproven = runProofs([refusedProof, () => wrong("planted"), () => {}]);
  });
  if (unproven !== 1 || broken !== 1) wrong(`a refused proof beside one broken rule was counted as ${unproven} unproven and ${broken} broken`);
  const wanted = ["NOT PROVEN: refusedProof could not plant what it judges, git add -N -- planted.md exited 128: planted words", "WRONG: planted"];
  if (lines.join("\n") !== wanted.join("\n")) wrong(`a refused proof was reported as ${JSON.stringify(lines)}`);
  const ran = [];
  const counted = (name, broken) => () => {
    ran.push(name);
    if (broken) wrong("planted");
  };
  const stopped = [[counted("sound", false), counted("broken", true), counted("after", false)], [refusedProof, counted("after a refusal", false)]].map((proofs) => {
    let refusals = 0;
    const kept = captured(() => {
      refusals = runProofs(proofs, true);
    });
    return [kept.broken, refusals];
  });
  if (JSON.stringify([stopped, ran]) !== JSON.stringify([[[1, 0], [0, 1]], ["sound", "broken"]])) wrong(`asked for the first proof that fails alone, the proofs that ran were ${JSON.stringify(ran)} and they counted ${JSON.stringify(stopped)}`);
  for (const [[rules, proofs, planted], last] of CLOSINGS) {
    if (closing(rules, proofs, planted).join("\n") !== last.join("\n")) wrong(`${rules} broken, ${proofs} unproven and ${planted.length} still planted closed as ${JSON.stringify(closing(rules, proofs, planted))}`);
  }
  proveExitStatus();
}

/** The exit status and the last lines the selftest gives for these counts, the lines kept off the terminal. */
function closed(broken, unproven) {
  let status = 0;
  const { lines } = captured(() => {
    status = close(broken, unproven);
  });
  return [status, lines.join("\n")];
}

/** The selftest exits clean only when every rule fires, and fails on a broken rule, on a proof git kept from running, and on a plant git still holds, which it names. */
function proveExitStatus() {
  if (closed(0, 0).join("|") !== "0|every rule fires") wrong(`nothing broken, unproven or still planted closed as ${JSON.stringify(closed(0, 0))}`);
  for (const [rules, proofs] of [[1, 0], [0, 1]]) {
    if (closed(rules, proofs)[0] !== 1) wrong(`${rules} broken and ${proofs} unproven closed with a clean exit`);
  }
  const call = "rm --cached -q -- planted-absent/still-planted.md";
  plantedInGit.set(call, "planted words");
  let last;
  try {
    last = closed(0, 0);
  } finally {
    plantedInGit.delete(call);
  }
  if (last[0] !== 1 || !last[1].startsWith("STILL PLANTED: planted words\n")) wrong(`a plant git still holds closed as ${JSON.stringify(last)}`);
}

/** A repository naming no remote reports the workflow as not run; the rehearsal's child is where this fires. */
function proveNoRemoteReport() {
  if (git("remote").trim() !== "") {
    console.log("no-remote report skipped: this repository names a remote, so the rehearsal's child proves it");
    return;
  }
  const done = spawnSync(process.execPath, [AUDIT], { cwd: ROOT, encoding: "utf-8" });
  if (!`${done.stdout}${done.stderr}`.includes("names no remote")) wrong("a repository with no remote did not report the workflow as not run");
}

// The desk the document points are read at, a project of the proof's own making in a repository that holds no commit:
// a guide whose index names every document, an ignore file written with carriage returns and a blank line, a manifest
// that declares its floor, the four documents the budget leaves alone, each a word past it, a document a page may
// link to, the records it may cite, each with the heading its point needs, three folders named as no path is, and a
// file in each folder the audit never walks. The guide, the readme, the state file and a document the list of living
// documents names each name one path the tree lacks, so each is read and read once, and beside the documents stand a
// file that is no markdown, which names a path too, and a folder named like a document. One document is declared
// generated and holds every defect a tracked file is named for, and it is the one file the proof enters in the index,
// so the desk tracks a single file.
const POINT_WORDS = "word ".repeat(2000);
const POINT_SKIPPED = { ".git": "planted_in_git.ts", node_modules: "planted_in_modules.ts", __pycache__: "planted_in_cache.ts", dist: "planted_in_dist.ts", build: "planted_in_build.ts", ".venv": "planted_in_venv.ts" };
const POINT_DESK = {
  ".gitignore": ".worktrees/\r\n.claude/worktrees/\r\n\r\ndocs/planted-covered/\r\ndocs/planted-covered.json\r\n-planted/covered.json\r\n\r\n",
  "package.json": '{ "engines": { "node": ">=24" } }\n',
  "README.md": `# Planted\n\n${POINT_WORDS}word\n\nNames \`docs/GHOST-README-PLANTED.md\` here.\n`,
  "docs/BASELINE.md": "# Planted baseline\n\nNames `docs/GHOST-LISTED-PLANTED.md` here.\n",
  "docs/NOTES.txt": "Names `docs/GHOST-TEXT-PLANTED.md` here.\n",
  "docs/POINT-FOLDER.md/kept.txt": "kept\n",
  "docs/INVARIANTS.md": `# Planted\n\n${POINT_WORDS}word\n\n| Claim | Held by | Rung |\n| --- | --- | --- |\n| Planted claim. | review | review |\n`,
  "docs/UPSTREAM.md": `# Upstream\n\nAligned to Planted at 0123456789ab.\n\n${POINT_WORDS}word\n\n## Open\n\nNothing open.\n`,
  "docs/REAL.md": "# Real\n",
  ".gitattributes": "docs/DECLARED.md linguist-generated\n",
  "docs/DECLARED.md": "\u2014 \u2014 \u2014 \u200b\nWe delve into it here.\nSee decision 0001 in passing.\n",
  "docs/decisions/0001-planted-title.md": "# 0001. Planted title\n\nA first planted record.\n",
  "docs/inherited/0002-planted-inherited.md": "# 0002. Inherited title\n\nA second planted record.\n",
  "docs/claims/0003-planted-claim.md": "# 0003. Claim title\n\nA third planted record.\n",
  "docs/decisions/0004-planted-two-sentences.md": "# 0004. First part. Second part\n\nA fourth planted record.\n",
  "docs/decisions/0005-planted-2nd-title.md": "# 0005. Second title\n\nA fifth planted record.\n",
  "docs/decisions/0006-planted-untitled.md": "# Untitled\n\nA sixth planted record.\n",
  "docs/decisions/0007-planted-headless.md": "Planted. No heading opens this record.\n",
  "docs/decisions/0008-.md": "# 0008. Nameless title\n\nAn eighth planted record.\n",
  "docs/decisions/0009-planted-backup.md.txt": "# 0009. Backup title\n",
  "docs/decisions/0010-planted-dotless.md": "# 0010 Dotless title\n\nA tenth planted record.\n",
  "tools/real_file.ts": "export const real = 1;\n",
  "http-planted/kept.txt": "kept\n",
  "-planted/kept.txt": "kept\n",
  "@planted/kept.txt": "kept\n",
  ...Object.fromEntries(Object.entries(POINT_SKIPPED).filter(([folder]) => folder !== ".git").map(([folder, name]) => [`${folder}/${name}`, "export const planted = 1;\n"])),
};
// What the run says of the desk itself beyond the path each of its four documents names: the record with no name
// after its number, and as advice the ledger's one row, which review alone holds.
const POINT_REST = { findings: ["docs/decisions/0008-.md: records are named NNNN-short-kebab-title.md"], advice: ["docs/INVARIANTS.md:7: held by review alone, so nothing decides it; Planted claim."] };

/** A fenced tree of one folder that draws the entries given, each on a line of its own from the third. */
function drawnTree(...entries) {
  return `\`\`\`text\nplanted/\n${entries.map((entry) => `├── ${entry}\n`).join("")}\`\`\`\n`;
}

/** The budget's points, each as its name, a document's text and what is due of it: the edge of two thousand words from both sides, and the words a fence or a table's row holds, which are not counted. */
function budgetPoints() {
  const over = [": 2001 words of prose against the 2000-word budget; split by fission"];
  return [
    ["a document of two thousand words", POINT_WORDS, []],
    ["a document of two thousand and one", `${POINT_WORDS}word\n`, over],
    ["words inside a fence", `${POINT_WORDS}\n\`\`\`text\nfive words inside a fence\n\`\`\`\n`, []],
    ["words in a table's row", `${POINT_WORDS}\n| five words in a row |\n`, []],
    ["words after a fence has closed", `\`\`\`text\nfenced\n\`\`\`\n${POINT_WORDS}word\n`, over],
    ["words under a fence that never closes", `${POINT_WORDS}\n\`\`\`text\n${POINT_WORDS}word\n`, []],
    ["two thousand words set apart by tabs and by runs of spaces", `${"word\t".repeat(1000)}${"word   ".repeat(1000)}`, []],
    ["two thousand and one set apart the same way", `${"word\t".repeat(1000)}${"word   ".repeat(1001)}`, over],
  ];
}

/** The points of the rule for a backticked path: what is named at its own line, what the ignore file covers, and what is no claim to hold a tree to. */
function claimPoints() {
  const ghost = "docs/GHOST-PLANTED.md";
  const named = (line, token = ghost) => `:${line}: names \`${token}\`, which does not exist`;
  const marks = ["<", ">", "*", "{", "}", "$", "|", "\\", "=", '"', "'"];
  return [
    ["a path the tree does not hold", `Names \`${ghost}\` here.\n`, [named(1)]],
    ["the same below a first line that is blank", `\nNames \`${ghost}\` here.\n`, [named(2)]],
    ["the same between doubled marks", `Names \`\`${ghost}\`\` here.\n`, [named(1)]],
    ["the same behind a dot and a slash", `Names \`./${ghost}\` here.\n`, [named(1, `./${ghost}`)]],
    ["the same behind a slash", `Names \`/${ghost}\` here.\n`, [named(1, `/${ghost}`)]],
    ["the same with spaces inside its marks", `Names \` ${ghost} \` here.\n`, [named(1)]],
    ["a folder the tree does not hold, named with its slash", "Names `docs/planted-ghost/` here.\n", [named(1, "docs/planted-ghost/")]],
    ["a folder the tree holds, named with its slash and without", "Names `docs/decisions/` and `docs/decisions` here.\n", []],
    ["a file the tree holds, named plainly and behind a dot and a slash", "Names `docs/REAL.md` and `./docs/REAL.md` here.\n", []],
    ["a file the tree holds, named behind a slash", "Names `/docs/REAL.md` here.\n", []],
    ["a file the ignore file covers", "Names `docs/planted-covered.json` here.\n", []],
    ["a file the ignore file covers, named behind a slash", "Names `/docs/planted-covered.json` here.\n", []],
    ["a file the ignore file covers in a folder whose name opens with a hyphen", "Names `/-planted/covered.json` here.\n", []],
    ["a folder the ignore file covers, named with its slash", "Names `docs/planted-covered/` here.\n", []],
    ["a file in a folder the ignore file covers", "Names `docs/planted-covered/run.json` here.\n", []],
    ["a path with a space in it", "Names `docs/GHOST PLANTED.md` here.\n", []],
    ["a path with each mark that no path holds, each in a paragraph of its own", marks.map((mark) => `Names \`docs/a${mark}b.md\` here.\n`).join("\n"), []],
    ["a path with an address's mark in it", "Names `docs/planted://ghost` here.\n", []],
    ["a path that opens as an address does, with a hyphen and with an at sign", "Names `http-planted/ghost.md`, `-planted/ghost.md` and `@planted/ghost.md` here.\n", []],
    ["a path in a folder the tree does not hold, named plainly and behind a slash", "Names `ghost-root/file.md` and `/ghost-root/file.md` here.\n", []],
    ["a path broken over two lines inside its marks", "Names `docs/GHOST-\nPLANTED.md` here.\n", []],
    ["a name with no slash", "Names `GHOST-PLANTED.md` here.\n", []],
  ];
}

/** The points of the rule for a drawn tree: a file no folder holds, named at its own line under every fence that draws a tree, and the lines that name no file. */
function treePoints() {
  const ghost = "ghost_planted.ts";
  const nowhere = (line, name = ghost) => `:${line}: the tree names ${name}, which exists nowhere in this repository`;
  const kinds = ["ABC.DEF", "abc.def", "123.456", "___.___", "---.---", "Ghost-Planted_2.Tar-2_X"];
  const skipped = Object.values(POINT_SKIPPED);
  return [
    ["a file no folder holds", drawnTree("real_file.ts", ghost), [nowhere(4)]],
    ["the same below a first line that is blank", `\n${drawnTree("real_file.ts", ghost)}`, [nowhere(5)]],
    ["the same in a fence with no word after its marks", drawnTree(ghost).replace("```text", "```"), [nowhere(3)]],
    ["the same after an empty fence", `\`\`\`text\n\`\`\`\n\n${drawnTree(ghost)}`, [nowhere(6)]],
    ["the same with a comment beside it", drawnTree(`${ghost}  # a planted comment`), [nowhere(3)]],
    ["files drawn under a folder and at the tree's end", "```text\nplanted/\n├── tools/\n│   ├── real_file.ts\n│   └── nested_ghost.ts\n└── last_ghost.ts\n```\n", [nowhere(5, "nested_ghost.ts"), nowhere(6, "last_ghost.ts")]],
    ["a name of each kind of character", drawnTree(...kinds), kinds.map((name, index) => nowhere(3 + index, name))],
    ["a name with two dots", drawnTree("ghost.planted.ts"), [nowhere(3, "ghost.planted.ts")]],
    ["a file each folder the audit never walks holds alone", drawnTree(...skipped), skipped.map((name, index) => nowhere(3 + index, name))],
    ["a file's name in a fence that draws no tree", `\`\`\`text\n${ghost}\n\`\`\`\n`, []],
    ["a name that opens with its dot, one that closes with it and one with none", drawnTree(".ghost_planted", "ghost_planted.", "ghost_planted"), []],
    ["a name with a space in it, one with words after it and a path drawn on one line", drawnTree("ghost planted.ts", "ghost_planted.ts (planned)", "tools/real_file.ts"), []],
  ];
}

/** The points of the rule for a relative link: one that resolves, one that does not, named at its own line, and the targets the rule does not follow. */
function linkPoints() {
  const dead = (line, target = "NOWHERE.md") => `:${line}: links to ${target}, which does not resolve`;
  return [
    ["a link that resolves", "See [it](REAL.md) here.\n", []],
    ["a link that does not", "See [it](NOWHERE.md) here.\n", [dead(1)]],
    ["the same below a first line that is blank", "\nSee [it](NOWHERE.md) here.\n", [dead(2)]],
    ["the same with no words in its brackets", "See [](NOWHERE.md) here.\n", [dead(1)]],
    ["the same inside a code span", "See `[it](NOWHERE.md)` here.\n", []],
    ["the same after a code span on its line", "See `a span` and [it](NOWHERE.md) here.\n", [dead(1)]],
    ["a link with a title after its path", 'See [it](NOWHERE.md "A title") here.\n', []],
    ["an address, a secure address, a mail address and a place on the page", "See [a](http://example.invalid/page), [b](https://example.invalid/page), [c](mailto:planted@example.invalid) and [d](#part) here.\n", []],
    ["a link to a part of a document that is there", "See [it](REAL.md#part) here.\n", []],
    ["a link to a part of a document that is not", "See [it](NOWHERE.md#part) here.\n", [dead(1, "NOWHERE.md#part")]],
    ["two links on a line, the second dead", "See [it](REAL.md) and [that](NOWHERE.md) here.\n", [dead(1)]],
    ["two links with a comma alone between them, the first dead", "See [it](NOWHERE.md),[that](REAL.md) here.\n", [dead(1)]],
    ["the two halves of a link with a code span between them", "See [it]`a span`(NOWHERE.md) here.\n", []],
    ["a link into a folder", "See [the records](decisions/) here.\n", []],
  ];
}

/** The points of the rule for a record's citation: the title carried in the citation's own paragraph or not, the three folders a record is cited from, and the files that are no record with a title to carry. */
function citationPoints() {
  const first = "decisions/0001-planted-title.md";
  const bare = (line, number, title) => `:${line}: cites ${number} without its title; a citation carries the number and the title, ${title}`;
  return [
    ["a citation without the title", `See [the record](${first}) here.\n`, [bare(1, "0001", "Planted title")]],
    ["a citation with it", `See [record 0001, Planted title](${first}) here.\n`, []],
    ["one without it below a first line that is blank", `\nSee [the record](${first}) here.\n`, [bare(2, "0001", "Planted title")]],
    ["the title on another line of the paragraph", `See [the record](${first}) here.\nIts title is Planted title.\n`, []],
    ["the title in the paragraph after", `See [the record](${first}) here.\n\nIts title is Planted title.\n`, [bare(1, "0001", "Planted title")]],
    ["the path named in prose above the citation", `The file ${first} is cited below.\n\nSee [the record](${first}) here.\n`, [bare(3, "0001", "Planted title")]],
    ["a citation of a section of the record", `See [the record](${first}#context) here.\n`, [bare(1, "0001", "Planted title")]],
    ["a citation into the inherited folder", "See [the record](inherited/0002-planted-inherited.md) here.\n", [bare(1, "0002", "Inherited title")]],
    ["a citation into a folder of claims", "See [the claim](claims/0003-planted-claim.md) here.\n", [bare(1, "0003", "Claim title")]],
    ["half of a title of two sentences", "See [record 0004, First part](decisions/0004-planted-two-sentences.md) here.\n", [bare(1, "0004", "First part. Second part")]],
    ["a record whose name holds a digit", "See [the record](decisions/0005-planted-2nd-title.md) here.\n", [bare(1, "0005", "Second title")]],
    ["a record whose heading is out of form", "See [the record](decisions/0006-planted-untitled.md) here.\n", []],
    ["a record that opens with no heading", "See [the record](decisions/0007-planted-headless.md) here.\n", []],
    ["a record whose heading has no dot after its number", "See [the record](decisions/0010-planted-dotless.md) here.\n", []],
    ["a file with no name after its number", "See [the record](decisions/0008-.md) here.\n", []],
    ["a file named past a record's ending", "See [the record](decisions/0009-planted-backup.md.txt) here.\n", []],
    ["a record that is not there", "See [the record](decisions/0099-planted-ghost.md) here.\n", [":1: links to decisions/0099-planted-ghost.md, which does not resolve"]],
  ];
}

/** The points of the form advice: a paragraph of eight references, advised at the line it opens on, what counts as a reference, and the lines that are no prose. */
function formPoints() {
  const names = Array.from({ length: 9 }, (_, n) => `\`planted_${n}\``);
  const links = [..."abcdefg"].map((letter) => `[${letter}](REAL.md#${letter})`);
  const eight = names.slice(0, 8).join(" ");
  const seven = names.slice(0, 7).join(" ");
  const dense = (line, count = 8) => `:${line}: this paragraph names ${count} references; `;
  return [
    ["eight names in a paragraph", `The paragraph names ${eight} here.\n`, [dense(1)]],
    ["seven names", `The paragraph names ${seven} here.\n`, []],
    ["nine names", `The paragraph names ${names.join(" ")} here.\n`, [dense(1, 9)]],
    ["eight links, two with a comma alone between them and one with no words", `The paragraph links ${links.slice(0, 5).join(" ")} ${links[5]},${links[6]} [](REAL.md) here.\n`, [dense(1)]],
    ["seven names and an empty pair of marks", `The paragraph names ${seven} \`\` here.\n`, []],
    ["seven links and a link with no path", `The paragraph links ${links.join(" ")} [h]() here.\n`, []],
    ["seven links and a link with a space in its path", `The paragraph links ${links.join(" ")} [h](h h.md) here.\n`, []],
    ["eight names in a table's row, a heading, a quote, two list items and a numbered item", `| ${eight} |\n# ${eight}\n> ${eight}\n* ${eight}\n- ${eight}\n1. ${eight}\n`, []],
    ["eight names in an indented list item and an indented numbered item", `  - ${eight}\n  2. ${eight}\n`, []],
    ["eight names inside a fence", `\`\`\`text\n${eight}\n\`\`\`\n`, []],
    ["eight names on the second line of a paragraph", `The paragraph opens here\nand names ${eight} on its second line.\n`, [dense(1)]],
    ["eight names in a last paragraph that no line break closes", `A first paragraph.\n\nThe last paragraph names ${eight} here.`, [dense(3)]],
    ["eight names in a paragraph that holds a number and a full stop", `In step 2. the paragraph names ${eight} here.\n`, [dense(1)]],
    ["eight names on a line that opens with a full stop", `. The paragraph names ${eight} here.\n`, [dense(1)]],
    ["four names in each of two paragraphs", `The first names ${names.slice(0, 4).join(" ")} here.\n\nThe second names ${names.slice(4, 8).join(" ")} here.\n`, []],
  ];
}

/** The points of the floor claim: a claim that is not the manifest's floor, under either name of the runtime, and what is no claim of a floor. */
function floorPoints() {
  const claims = (version) => `: claims Node ${version}+ while engines declares 24; the version story is one number`;
  return [
    ["a floor claim that is not the declared one", "Requires Node 20+ here.\n", [claims("20")]],
    ["the same under the runtime's longer name", "Requires Node.js 20+ here.\n", [claims("20")]],
    ["the declared floor", "Requires Node 24+ here.\n", []],
    ["a version with no plus after it", "Runs on Node 20 here.\n", []],
    ["a floor with a minor version", "Requires Node 20.1+ here.\n", [claims("20.1")]],
    ["two floor claims, the first the declared one", "Requires Node 24+ and Node 18+ here.\n", [claims("18")]],
    ["the runtime's name in small letters", "Requires node 20+ here.\n", []],
    ["the runtime's name before a plus sign", "Adds Node + its packages here.\n", []],
    ["a version that ends in a dot", "Requires Node 20.+ here.\n", []],
  ];
}

/**
 * Each edge of the rules that read a living document's text, its budget, the paths it names, the trees it draws, its
 * links, its citations of records, its form and its floor claims, raises its finding at its own line, and the legal
 * twin beside the edge raises none. Each point is a document of its own in one project of the proof's own making,
 * read in one run of a copy of the audit, and the run says nothing else but what the desk itself is due: of the four
 * documents the budget leaves alone, each a word past it, it says nothing of their length, and of a file under docs/
 * that is no markdown and a folder there named like a document it says nothing at all, and nothing of the one file
 * the desk tracks, which is declared generated.
 */
function proveDocumentPoints() {
  const points = [...budgetPoints(), ...claimPoints(), ...treePoints(), ...linkPoints(), ...citationPoints(), ...formPoints(), ...floorPoints()];
  const page = (index) => `docs/POINT-${String(index + 1).padStart(3, "0")}.md`;
  const pages = Object.fromEntries(points.map(([, text], index) => [page(index), text]));
  const state = STATE_CANON.replace("- Nothing queued.", `- Planted work that names \`docs/GHOST-STATE-PLANTED.md\` and runs on, ${POINT_WORDS}word (${daysAgo(0)})`);
  // The guide names its index's own heading in a line of the index, above the rows, which stay rows of the index all the same.
  const index = guideOf("docs/BASELINE.md", "docs/INVARIANTS.md", "docs/UPSTREAM.md", "docs/REAL.md", "docs/DECLARED.md", ...Object.keys(pages)).replace("| Document |", "The rows of the ## Documentation index follow.\n\n| Document |");
  const guide = `${index}\nNames \`docs/GHOST-GUIDE-PLANTED.md\` here.\n`;
  const ready = (tree) => {
    fixtureGit(tree, "init", "-q", ".");
    writeFiles(tree, { [`.git/${POINT_SKIPPED[".git"]}`]: "export const planted = 1;\n" });
    fixtureGit(tree, "add", "-N", "--", "docs/DECLARED.md");
  };
  const { lines, tail } = madeUp({ ...POINT_DESK, ...pages, "AGENTS.md": guide, "STATE.md": state }, { ready });
  const { findings, advice } = saidOf(lines);
  const said = [...findings, ...advice];
  points.forEach(([name, , due], index) => {
    const found = said.filter((line) => line.startsWith(`${page(index)}:`)).map((line) => line.slice(page(index).length));
    if (!readAs(found, due)) wrong(`the document point ${JSON.stringify(name)} raised ${JSON.stringify(found)}, where ${JSON.stringify(due)} was due`);
  });
  // What no point's own page opens is the desk's, the folder named like a document among it.
  const pointed = (line) => points.some((_, index) => line.startsWith(`${page(index)}:`));
  const rest = { findings: findings.filter((line) => !pointed(line)), advice: advice.filter((line) => !pointed(line)) };
  const lacked = (rel, text, name) => `${rel}:${text.split("\n").findIndex((line) => line.includes(name)) + 1}: names \`docs/${name}.md\`, which does not exist`;
  const due = [lacked("AGENTS.md", guide, "GHOST-GUIDE-PLANTED"), lacked("README.md", POINT_DESK["README.md"], "GHOST-README-PLANTED"), lacked("STATE.md", state, "GHOST-STATE-PLANTED"), lacked("docs/BASELINE.md", POINT_DESK["docs/BASELINE.md"], "GHOST-LISTED-PLANTED"), ...POINT_REST.findings];
  if (!readAs(rest.findings, due) || !readAs(rest.advice, POINT_REST.advice)) {
    wrong(`of the document points' desk the audit said ${JSON.stringify(rest.findings.length + rest.advice.length > 0 ? [...rest.findings, ...rest.advice].slice(0, 6) : tail)}, where ${JSON.stringify([...due, ...POINT_REST.advice])} was due`);
  }
}

/** The lines said that no due line opens, and the due lines that open no line said, each due line answering for one line. */
function apart(said, due) {
  const strays = [...said];
  const missed = [];
  for (const start of [...due].sort((a, b) => b.length - a.length)) {
    const at = strays.findIndex((line) => line.startsWith(start));
    if (at === -1) missed.push(start);
    else strays.splice(at, 1);
  }
  return { strays, missed };
}

// The lines of one planted workflow that stand at the edges of the pin rule, each with the words its finding opens
// with after the line's own place, or nothing where the line is left alone: a moving name, bare and in either kind
// of quotes, a commit with its version in each way a comment may write one, a commit with none, a commit one
// character too long, a commit under no name and one under two, a version that words stand before and one that no
// space stands before, a step whose uses line opens no list item, a uses line at the margin, one with no space
// after its dash and one with none after its colon, the word in a step's name, a local action, a container image,
// and a uses line that names nothing.
const PIN = "3d3c42e5aac5ba805825da76410c181273ba90b1";
const MOVES = "is pinned by a name that can move";
const UNVERSIONED = "names its commit and not its version";
const PIN_LINES = [
  ["      - uses: actions/checkout@v7", `actions/checkout@v7 ${MOVES}`],
  ['      - uses: "actions/setup-node@v7"', `actions/setup-node@v7 ${MOVES}`],
  ["      - uses: 'actions/cache@v7'", `actions/cache@v7 ${MOVES}`],
  [`      - uses: actions/checkout@${PIN} # v7`, null],
  [`      - uses: "actions/checkout@${PIN}" # v7`, null],
  [`      - uses: 'actions/checkout@${PIN}' # v7`, null],
  [`      - uses: actions/checkout@${PIN} #v7`, null],
  [`      - uses: actions/checkout@${PIN} # 7.0.1`, null],
  [`      - uses: actions/checkout@${PIN}`, `actions/checkout@${PIN} ${UNVERSIONED}`],
  [`      - uses: actions/checkout@${PIN} pinned # v7`, `actions/checkout@${PIN} ${UNVERSIONED}`],
  [`      - uses: "actions/checkout@${PIN}"# v7`, `actions/checkout@${PIN} ${UNVERSIONED}`],
  [`      - uses: actions/checkout@${PIN}0 # v7`, `actions/checkout@${PIN}0 ${MOVES}`],
  [`      - uses: @${PIN} # v7`, `@${PIN} ${MOVES}`],
  [`      - uses: actions/checkout@v7@${PIN} # v7`, `actions/checkout@v7@${PIN} ${MOVES}`],
  ["        uses: actions/upload-artifact@v7", `actions/upload-artifact@v7 ${MOVES}`],
  ["uses: actions/download-artifact@v7", `actions/download-artifact@v7 ${MOVES}`],
  ["      -uses: actions/github-script@v7", `actions/github-script@v7 ${MOVES}`],
  ["      - uses:actions/labeler@v7", `actions/labeler@v7 ${MOVES}`],
  ["      - name: what uses: actions/stale@v7 does", null],
  ["      - uses: ./local/action", null],
  ["      - uses: docker://alpine:3.20", null],
  ["      - uses:", null],
];
const WORKFLOW_HEAD = "on: push\njobs:\n  planted:\n    runs-on: ubuntu-latest\n    steps:\n";

// The words a file of every defect carries, one defect to a line after the first, and the lines the rule for a bare
// citation reads and does not read: a record cited by its number under either word, in the singular and the plural,
// a longer word that ends in one, a number of five digits, a bracket before the word, the three owners, and a bare
// number that its owner clears on the same line under each of the three, where a number of five digits clears none.
const EDGE_WORDS = "See decision 0001 in passing.\nWe delve into it here.\n";
const DEFECTS = `\u2014 \u2014 \u2014 \u200b\n${EDGE_WORDS}The reciever waits here.\n`; // codespell:ignore reciever
const CITED_LINES = [
  ["See decision 0001 in passing.", "0001"],
  ["See record 0002 in passing.", "0002"],
  ["See the decisions 0003 in passing.", "0003"],
  ["See the records 0004 in passing.", "0004"],
  ["The indecision 0005 stays out.", null],
  ["See decision 00061 in passing.", null],
  ["See [decision 0007 in a link's words.", null],
  ["See the style's decision 0008, an inherited record 0009 and our own decision 0010.", null],
  ['The form "decision 0011" is the style\'s decision 0011.', null],
  ['The form "record 0012" is the inherited record 0012.', null],
  ['The form "decision 0013" is our own decisions 0013.', null],
  ["See decision 0014 beside the style's decision 00141.", "0014"],
];

// The banned vocabulary, a line for each word or phrase the list holds, written as the finding quotes it, and the
// lines the list leaves alone, each a listed word with a letter joined on at the side where the list wants a word's
// edge.
const BANNED = ["paradigm shift", "game-changer", "ever-evolving", "cutting-edge", "delve", "tapestry", "supercharge", "transformative", "multifaceted", "meticulous", "paramount", "embark", "it's worth noting", "at the end of the day", "in today's world", "let's dive", "going forward", "a testament to", "marks a pivotal", "plays a vital role", "experts agree", "studies show", "widely regarded as", "TODO", "FIXME", "TBD", "as an ai", "as a language model", "i hope this helps", "certainly!"];
const SPARED = ["undelve", "xtapestry", "tapestryx", "xsupercharge", "xtransformative", "transformativex", "xmultifaceted", "multifacetedx", "xmeticulous", "meticulousx", "xparamount", "paramountx", "xembark", "embarkx", "xTODO", "TODOx", "xFIXME", "FIXMEx", "xTBD", "TBDx", "as an aid"];

// The classes a raw palette name may open with and the colors it may name, a line of a component for each, and the
// lines the rule leaves alone: one digit, four digits, and a name joined to a longer word on either side.
const PALETTE_KINDS = ["bg", "text", "border", "ring", "fill", "stroke", "from", "via", "to"];
const PALETTE_COLORS = ["red", "orange", "amber", "yellow", "lime", "green", "emerald", "teal", "cyan", "sky", "blue", "indigo", "violet", "purple", "fuchsia", "pink", "rose", "slate", "gray", "zinc", "neutral", "stone"];
const PALETTE_RAW = [...PALETTE_KINDS.map((kind) => `${kind}-red-500`), ...PALETTE_COLORS.map((color) => `bg-${color}-50`)];
const PALETTE_SPARED = ["bg-red-5", "bg-red-5000", "xbg-red-500", "bg-red-500x", "bg-token-500"];

// The rows of the made-up project's ledger, each with the finding its own line raises, or nothing where the row is
// taken: a holder the tree does not hold, a needle its file does not hold, a rung off the list, review paired with
// another rung from either side, a row short of a cell and one with an empty cell, a holder out of its marks, with
// words before it or after it, or empty, a needle out of its quotes or empty, each rung of the list under a legal
// holder, a row with no closing mark and one with spaces after it. The ledger is written with carriage returns.
const LEDGER_SHAPE = "a holder is a tracked path in backticks";
const LEDGER_CELLS = "a row is a claim, a holder, and a rung, three cells and none empty";
const LEDGER_ROWS = [
  ["| Planted claim with a ghost holder. | `docs/GHOST-PLANTED.md` | listed cases |", "holder docs/GHOST-PLANTED.md is not a tracked file"],
  ['| Planted claim with a missing needle. | `AGENTS.md` "planted needle nobody wrote" | listed cases |', "holder AGENTS.md does not contain 'planted needle nobody wrote'"],
  ['| Planted claim with a rung off the list. | `AGENTS.md` "Documentation index" | proved |', "rung 'proved' is not one of impossible, generated cases, listed cases, advised, review"],
  ["| Planted claim held by review under another rung. | review | impossible |", "a holder of review pairs only with the rung review"],
  ['| Planted claim with a file holder under the review rung. | `AGENTS.md` "Documentation index" | review |', "the rung review pairs only with a holder of review"],
  ["| Planted claim short of a cell. | review |", LEDGER_CELLS],
  ["| Planted claim with an empty cell. |  | listed cases |", LEDGER_CELLS],
  ["| Planted claim with a holder out of its marks. | AGENTS.md | listed cases |", LEDGER_SHAPE],
  ["| Planted claim with words before its holder. | see `AGENTS.md` | listed cases |", LEDGER_SHAPE],
  ["| Planted claim with words after its holder. | `AGENTS.md` and more | listed cases |", LEDGER_SHAPE],
  ["| Planted claim with an empty holder. | `` | listed cases |", LEDGER_SHAPE],
  ["| Planted claim with a needle out of its quotes. | `AGENTS.md` Documentation index | listed cases |", LEDGER_SHAPE],
  ['| Planted claim with an empty needle. | `AGENTS.md` "" | listed cases |', LEDGER_SHAPE],
  ["| Planted claim held by review. | review | review |", null],
  ['| Planted claim with a needle its file holds. | `AGENTS.md` "Documentation index" | listed cases |', null],
  ["| Planted claim under the first rung. | `AGENTS.md` | impossible |", null],
  ["| Planted claim under the second rung. | `AGENTS.md` | generated cases |", null],
  ["| Planted claim under the fourth rung. | `AGENTS.md` | advised |", null],
  ["| Planted claim with no closing mark. | `AGENTS.md` | listed cases", null],
  ["| Planted claim with spaces after its row. | `AGENTS.md` | listed cases |  ", null],
];

// Tracked files carrying one misspelling each, with whether the spelling pass reads them: a hidden name and a name
// on the skip list, a folder's or a file's, are passed over, while a name that only holds a listed one, or differs
// from it where the listed one has a dot, is read; and a path git tracks as a file that is a folder on disk.
const REACH = [
  ["planted-reach/plain/notes.md", true],
  ["planted-reach/.hidden/notes.md", false],
  ["planted-reach/claims/notes.md", false],
  ["planted-reach/claims-kept/notes.md", true],
  ["planted-reach/kept-claims/notes.md", true],
  ["planted-reach/planted.map", false],
  ["planted-reach/package-lock.json", false],
  ["planted-reach/package-lockxjson", true],
  ["zz-planted-reach.md", true],
];
const REACH_TURNED = "planted-reach/turned";
const MISSPELLED = "The reciever waits here.\n"; // codespell:ignore reciever

// A character no reader sees out of each run of them the rule names, each in a file of its own.
const UNSEEN = ["\u200b", "\u202a", "\u2060", "\u2066", "\ufeff"];
const FOREIGN_BYTES = Buffer.from([0xe9]);

/** The made-up project's map, which draws a tree and, in a fence that draws none, names a folder. */
function plantedMap() {
  const drawn = [".github/", "docs/", "edition/", "scripts/", "tests/", "plain-planted/", "planted-reach/", "kept-named/", "kept-python/", "src/", "\u2502   \u251c\u2500\u2500 housed-layer/  # a planted comment", "\u2502   \u2514\u2500\u2500 palette/", "package.json"];
  const tree = drawn.map((entry, index) => (entry.startsWith("\u2502") ? `${entry}\n` : `${index === drawn.length - 1 ? "\u2514" : "\u251c"}\u2500\u2500 ${entry}\n`)).join("");
  return `# Planted map\n\n\`\`\`text\nplanted/\n${tree}\`\`\`\n\n\`\`\`text\nstray-fenced/\n\`\`\`\n`;
}

/** The made-up project's files under docs/, the zone's own points among them. */
function plantedDocs() {
  const record = (number, title, body = `${title} stands here.`) => `# ${number}. ${title}\n\nStatus: Accepted\nDate: 2026-01-01\n\n## Decision\n\n${body}\n`;
  const dated = ["2026-01-01-planted-2nd-note.md", "2026-01-01-planted.md.txt", "2026-01-01-.md", "20260-01-01-planted.md", "2026-1-01-planted.md", "2026-01-1-planted.md", "x2026-01-01-planted.md", "2026-01-01-Planted.md"];
  return {
    "docs/ARCHITECTURE.md": plantedMap(),
    "docs/BASELINE.md": "# Planted baseline\n\nThe root keeps `.gitignore`, `.gitattributes`, `package-lock.json`, `eslint.config.js`, `zz-planted-reach.md`, `./.editorconfig` and `tools/run.sh`.\n",
    "docs/INVARIANTS.md": `# Planted ledger\n\n| Claim | Held by | Rung |\n| --- | --- | --- |\n${LEDGER_ROWS.map(([row]) => `${row}\n`).join("")}\n| Planted claim below the table's end. | \`GHOST-PLANTED.md\` | listed cases |\n`.replace(/\n/g, "\r\n"),
    "docs/PROSE.md": `# Planted\n\n${EDGE_WORDS}`,
    "docs/lowercase-planted.md": "# Planted\n",
    "docs/PLANTED-UNLISTED.md": "# Planted\n",
    "docs/planted.png": "not a document\n",
    "docs/planted-folder/2026-01-01-planted-note.md": "# Planted\n\nSee [gone](../GONE-DATED-PLANTED.md) here.\n",
    "docs/planted-folder/GUIDE.md": "# Planted\n",
    ...Object.fromEntries(dated.map((name) => [`docs/briefings/${name}`, "# Planted\n"])),
    "docs/decisions/0001-planted-first.md": record("0001", "Planted first", DEFECTS.trim()),
    "docs/decisions/0002-planted-links.md": record("0002", "Planted links", "See [the map](../ARCHITECTURE.md), [gone](../GONE-PLANTED.md) and `[a form](../FORM-PLANTED.md)` here.\n\nSee [a place](https://example.invalid/page), [a letter](mailto:planted@example.invalid), [a part](#decision) and [a lost part](../LOST-PLANTED.md#part) here.\n\nSee [an older place](http://example.invalid/page) and the halves [of a link]`a span`(../HALVES-PLANTED.md) here."),
    "docs/decisions/NOTES-LINKED.txt": "See [gone](../GONE-TEXT-PLANTED.md) here.\n",
    "docs/decisions/bad-name-planted.md": record("0000", "Planted bad name"),
    "docs/decisions/0094-planted.md.backup.md": record("0094", "Planted past its ending"),
    "docs/decisions/0095-.md": record("0095", "Planted with no name"),
    "docs/decisions/00961-planted.md": record("0096", "Planted five digits"),
    "docs/decisions/0097-Planted.md": record("0097", "Planted capital"),
    "docs/decisions/x0098-planted.md": record("0098", "Planted prefix"),
    "docs/decisions/0099-planted-twin-a.md": record("0099", "Planted twin a"),
    "docs/decisions/0099-planted-twin-b.md": record("0099", "Planted twin b"),
    // An inherited record's words again, under a line of the project's own below the heading, which makes it no copy.
    "docs/decisions/0100-planted-near-copy.md": record("0100", "Planted near copy", "Planted inherited twin a stands here.").replace("\n\nStatus:", "\nA line of its own under the heading.\n\nStatus:"),
    "docs/decisions/NOTES.txt": record("0002", "Planted inherited twin a"),
    [`docs/decisions/${"planted-".repeat(9)}long.txt`]: "A planted file that is no record.\n",
    "docs/inherited/0001-planted-inherited.md": Buffer.concat([Buffer.from(record("0001", "Planted inherited", `${DEFECTS.trim()}\n\nSee [gone](../GONE-INHERITED-PLANTED.md) here.`)), FOREIGN_BYTES, Buffer.from("\n")]),
    "docs/inherited/bad-name-inherited.md": record("0000", "Planted bad inherited name"),
    "docs/inherited/0002-planted-twin-a.md": record("0002", "Planted inherited twin a"),
    "docs/inherited/0002-planted-twin-b.md": record("0002", "Planted inherited twin b"),
  };
}

/** The made-up project's files outside docs/ that the prose rules read or leave alone. */
function plantedProse() {
  const cited = CITED_LINES.map(([line]) => `${line}\n`).join("");
  const words = [...BANNED.map((word) => `The line says ${word} here.\n`), ...SPARED.map((word) => `The line says ${word} here.\n`)].join("");
  const declared = `\u2014 \u2014 \u2014 \u200b\n${EDGE_WORDS}`;
  const generated = Buffer.concat([Buffer.from(`${DEFECTS}A line with the byte `), FOREIGN_BYTES, Buffer.from(" in it.\n")]);
  return {
    "plain-planted/notes.md": DEFECTS,
    "plain-planted/cited.md": cited,
    "plain-planted/words.md": words,
    "plain-planted/two-dashes.md": "\u2014 \u2014\n",
    ...Object.fromEntries([...REACH.map(([rel]) => rel), REACH_TURNED].map((rel) => [rel, MISSPELLED])),
    "plain-planted/gone.md": DEFECTS,
    "plain-planted/binary.bin": Buffer.concat([Buffer.from([0]), Buffer.from(DEFECTS), FOREIGN_BYTES]),
    "plain-planted/bytes-first.md": Buffer.concat([FOREIGN_BYTES, Buffer.from(" opens the file.\nA second line.\n")]),
    "plain-planted/bytes-later.md": Buffer.concat([Buffer.from("\n# Planted\n\nA line with the letter \u00e9 in it.\nA line with the byte "), FOREIGN_BYTES, Buffer.from(" in it.\nA last line with "), FOREIGN_BYTES, Buffer.from(".\n")]),
    ...Object.fromEntries(UNSEEN.map((character, index) => [`plain-planted/unseen-${index + 1}.md`, `A first line.\nA second line with ${character} in it.\n`])),
    "plain-planted/declared-set.md": generated,
    "plain-planted/declared-true.md": generated,
    "plain-planted/deep/words.md": EDGE_WORDS,
    "plain-planted/declared-false.md": declared,
    "plain-planted/declared-unset.md": declared,
    ".gitattributes": "plain-planted/declared-set.md linguist-generated\nplain-planted/declared-true.md linguist-generated=true\nplain-planted/declared-false.md linguist-generated=false\nplain-planted/declared-unset.md -linguist-generated\n",
    ".github/planted-notes.md": DEFECTS,
    "scripts/audit-docs-selftest.mjs": `// A planted selftest.\n// ${EDGE_WORDS.replace("\n", "\n// ")}`,
    "eslint.config.js": `// A planted configuration.\n// ${EDGE_WORDS.replace("\n", "\n// ")}`,
  };
}

/** The made-up project's files that the rules for rooms, kept projects, seams, the palette and install approvals read. */
function plantedCode() {
  const manifest = { engines: { node: ">=24" }, allowScripts: { "planted-held": true, "planted-pinned@1.2.3": true, "@planted/scoped": true, "@planted/scoped-pinned@2.0.0": true, "planted-nested@3.0.0": true, "planted-moved@1.0.0": true, "planted-absent": true, "@planted/absent@1.0.0": true, "q@1.0.0": true, "@planted/unheld": true, "z@2.0.0": true } };
  const lock = { packages: { "": { name: "planted" }, "node_modules/planted-held": { version: "0.1.0" }, "node_modules/planted-pinned": { version: "1.2.3" }, "node_modules/@planted/scoped": { version: "0.2.0" }, "node_modules/@planted/scoped-pinned": { version: "2.0.0" }, "node_modules/planted-held/node_modules/planted-nested": { version: "3.0.0" }, "node_modules/planted-moved": { version: "1.0.1" }, "node_modules/q": { version: "1.0.0" } } };
  const kept = (name, audit) => ({ [`${name}/AGENTS.md`]: "# A kept project\n", ...(audit ? { [`${name}/scripts/${audit}`]: "// Its own audit.\n" } : {}) });
  return {
    "package.json": `${JSON.stringify(manifest, null, 2)}\n`,
    "package-lock.json": `${JSON.stringify(lock, null, 2)}\n`,
    LICENSE: "A planted license.\n",
    ".editorconfig": "root = true\n",
    "tools/run.sh": "#!/bin/sh\n",
    "ROGUE-PLANTED.txt": "nobody named this\n",
    "stray-planted/note.txt": "nobody gave this a room\n",
    "stray-fenced/note.txt": "a fence that draws no tree named this\n",
    "src/loose-file.ts": "export const loose = 1;\n",
    "src/housed-layer/note.ts": "export const housed = 1;\n",
    "src/planted-layer/deep/note.ts": "export const planted = 1;\n",
    "src/palette/raw.tsx": [...PALETTE_RAW, ...PALETTE_SPARED].map((name) => `export const C${name.replace(/[^a-z0-9]/g, "")} = "${name}";\n`).join(""),
    "src/palette/inner/raw.ts": 'export const inner = "text-blue-500";\n',
    "src/palette/raw.js": 'export const plain = "bg-red-500";\n',
    "tests/planted-seam.ts": 'import { vi } from "vitest";\n\nvi.mock("@/shared/api");\n',
    "tests/planted-binary.bin": Buffer.concat([Buffer.from([0]), Buffer.from('vi.mock("@/shared/api");\n')]),
    "tests/planted-gone.ts": 'vi.mock("@/shared/api");\n',
    "tests/planted-turned": 'vi.mock("@/shared/api");\n',
    "tools/raw.ts": 'export const outside = "bg-red-500";\n',
    "src/palette/raw.tsv": "bg-red-500\n",
    "src/palette/deep.ts": `${"//\n".repeat(19)}"bg-red-500"\n`,
    "src/palette/seam.test.ts": 'vi.mock("@/shared/api");\n',
    ...kept("kept-named", "audit-docs.mjs"),
    ...kept("kept-python", "audit_docs.py"),
    ...kept("kept-host", "audit_inquiry.py"),
    ...kept("guide-planted", null),
    "kept-named/notes.md": DEFECTS,
    "kept-named/tests/seam.ts": 'vi.mock("@/shared/api");\n',
    "kept-named/inner/AGENTS.md": "# A project the kept project keeps\n",
    "kept-named.md": "\u2014 \u2014 \u2014\n",
    "docs/planted-notes/AGENTS.md": "# Notes kept under the documents' own folder\n",
    "edition/overlay/AGENTS.md": "# A public guide\n\n\u2014 \u2014 \u2014\n",
  };
}

/** The made-up project's tracked files. */
function plantedProject() {
  const rows = ["docs/ARCHITECTURE.md", "docs/BASELINE.md", "docs/INVARIANTS.md", "docs/PROSE.md", "docs/decisions/", "docs/inherited/", "docs/briefings/"];
  return {
    "AGENTS.md": guideOf(...rows),
    "README.md": "# Planted\n",
    "STATE.md": STATE_CANON,
    ".gitignore": ".worktrees/\n",
    ".github/workflows/PLANTED-EDGES.yml": `${WORKFLOW_HEAD}${PIN_LINES.map(([line]) => `${line}\n`).join("")}      - run: cd kept-named && make\n`,
    ".github/workflows/PLANTED-EDGES.yaml": `${WORKFLOW_HEAD}${PIN_LINES[0][0]}\n`,
    ".github/workflows/PLANTED-NOTES.yml.txt": `${PIN_LINES[0][0]}\n`,
    ".github/workflows/PLANTED-FOLDER.yml/kept.txt": `${PIN_LINES[0][0]}\n`,
    "edition/overlay/.github/workflows/PLANTED.yml": `${WORKFLOW_HEAD}${PIN_LINES[0][0]}\n`,
    ...plantedDocs(),
    ...plantedProse(),
    ...plantedCode(),
  };
}

/** What a copy of the audit says over the made-up project, its findings and its advice, and the end of what it printed. */
function plantedSaid() {
  const ready = (tree) => {
    fixtureGit(tree, "init", "-q", ".");
    fixtureGit(tree, "config", "core.autocrlf", "false");
    fixtureGit(tree, "add", "-A");
    for (const gone of ["plain-planted/gone.md", "tests/planted-gone.ts", REACH_TURNED, "tests/planted-turned"]) unlinkSync(join(tree, gone));
    // Each path git tracks as a file becomes a folder on disk, which the speller would walk if it were handed it and a check that reads a file's bytes cannot open.
    writeFiles(tree, { [`${REACH_TURNED}/notes.md`]: MISSPELLED, "tests/planted-turned/notes.ts": 'vi.mock("@/shared/api");\n' });
  };
  const { lines, tail } = madeUp(plantedProject(), { ready, env: { PATH: process.env.PATH ?? "" } });
  return { ...saidOf(lines), tail };
}

/** What a run over the made-up project is to say, each finding and each advice by the words it opens with; the speller's advice is due where the speller is on the path. */
function plantedDue() {
  const edges = ".github/workflows/PLANTED-EDGES.yml";
  const undated = "a file below a docs/ subfolder is a dated record named YYYY-MM-DD-short-kebab-title.md";
  const misnamed = "records are named NNNN-short-kebab-title.md";
  const dashed = (rel) => `${rel} carries 3 em dashes; the budget is 2 per file`;
  const unseen = (rel, line, point = "200B") => `${rel}:${line}: carries U+${point}, an invisible character`;
  const bare = (rel, line, number) => `${rel}:${line}: cites record ${number} by bare number`;
  const banned = (rel, line, word) => `${rel}:${line}: inflated vocabulary or weasel attribution, '${word}'`;
  const dead = (rel, line, target) => `${rel}:${line}: links to ${target}, which does not resolve`;
  const ledger = (index) => `docs/INVARIANTS.md:${5 + index}: `;
  // The three files that hold every defect and stand under no exception: one plain, and two the attributes file names without declaring them generated.
  const defective = ["plain-planted/notes.md", "plain-planted/declared-false.md", "plain-planted/declared-unset.md"];
  const findings = [
    "docs/lowercase-planted.md: not registered in the AGENTS.md index",
    "docs/lowercase-planted.md: organic documents are UPPERCASE markdown",
    "docs/PLANTED-UNLISTED.md: not registered in the AGENTS.md index",
    ...["0094-planted.md.backup.md", "0095-.md", "00961-planted.md", "0097-Planted.md", "bad-name-planted.md", "x0098-planted.md"].map((name) => `docs/decisions/${name}: ${misnamed}`),
    "docs/decisions/: 0099-planted-twin-a.md and 0099-planted-twin-b.md share the number 0099; renumber the newer record",
    `docs/inherited/bad-name-inherited.md: ${misnamed}`,
    "docs/inherited/: 0002-planted-twin-a.md and 0002-planted-twin-b.md share the number 0002; recopy the folder whole from the template",
    ...["2026-01-01-.md", "2026-01-01-Planted.md", "2026-01-01-planted.md.txt", "2026-01-1-planted.md", "2026-1-01-planted.md", "20260-01-01-planted.md", "x2026-01-01-planted.md"].map((name) => `docs/briefings/${name}: ${undated}`),
    ...["docs/planted-folder/2026-01-01-planted-note.md", "docs/planted-folder/GUIDE.md"].map((rel) => `${rel}: docs/planted-folder/ has no row in the AGENTS.md index`),
    `docs/planted-folder/GUIDE.md: ${undated}`,
    "docs/planted-notes/AGENTS.md: docs/planted-notes/ has no row in the AGENTS.md index",
    `docs/planted-notes/AGENTS.md: ${undated}`,
    "docs/planted.png: docs/ holds markdown documents only",
    ...LEDGER_ROWS.flatMap(([, words], index) => (words === null ? [] : [ledger(index) + words])),
    `${ledger(0)}names \`docs/GHOST-PLANTED.md\`, which does not exist`,
    dead("docs/decisions/0002-planted-links.md", 8, "../GONE-PLANTED.md"),
    dead("docs/decisions/0002-planted-links.md", 10, "../LOST-PLANTED.md#part"),
    dead("docs/planted-folder/2026-01-01-planted-note.md", 3, "../GONE-DATED-PLANTED.md"),
    ...[".github/planted-notes.md", "docs/decisions/0001-planted-first.md", "edition/overlay/AGENTS.md", "kept-named.md", ...defective].map(dashed),
    unseen(".github/planted-notes.md", 1),
    unseen("docs/decisions/0001-planted-first.md", 8),
    ...defective.map((rel) => unseen(rel, 1)),
    ...["200B", "202A", "2060", "2066", "FEFF"].map((point, index) => unseen(`plain-planted/unseen-${index + 1}.md`, 2, point)),
    `plain-planted/bytes-first.md:1: ${FOREIGN_BYTE}`,
    `plain-planted/bytes-later.md:5: ${FOREIGN_BYTE}`,
    ...CITED_LINES.flatMap(([, number], index) => (number === null ? [] : [bare("plain-planted/cited.md", index + 1, number)])),
    bare("plain-planted/deep/words.md", 1, "0001"),
    ...defective.map((rel) => bare(rel, 2, "0001")),
    ...["guide-planted", "kept-host", "kept-python"].map((kept) => `${kept}/: ${UNNAMED}`),
    "guide-planted/: carries a guide of its own and no docs audit",
    "tests/planted-seam.ts:3: patches a module with 'vi.mock('; module mocking is banned",
    ".gitignore: a second working tree's directory is ignored before it is created; the Working trees section names .worktrees/ and .claude/worktrees/, missing .claude/worktrees/",
    ...PIN_LINES.flatMap(([, words], index) => (words === null ? [] : [`${edges}:${6 + index}: ${words}`])),
    `.github/workflows/PLANTED-EDGES.yaml:6: ${PIN_LINES[0][1]}`,
    `edition/overlay/.github/workflows/PLANTED.yml:6: ${PIN_LINES[0][1]}`,
    ...["guide-planted", "kept-host", "src/planted-layer", "stray-fenced", "stray-planted"].map((folder) => `${folder}/: exists in the tree but has no room`),
    ...["ROGUE-PLANTED.txt", "kept-named.md"].map((name) => `${name}: sits at the root but neither the map nor the baseline names it`),
    'src/palette/inner/raw.ts:1: raw palette class "text-blue-500"; colors come from the token utilities',
    'src/palette/deep.ts:20: raw palette class "bg-red-500"; colors come from the token utilities',
    ...PALETTE_RAW.map((name, index) => `src/palette/raw.tsx:${index + 1}: raw palette class "${name}"; colors come from the token utilities`),
    "package.json: allowScripts approves planted-moved at 1.0.0, which package-lock.json does not install",
    "package.json: allowScripts approves planted-absent, which package-lock.json does not install",
    "package.json: allowScripts approves @planted/absent at 1.0.0, which package-lock.json does not install",
    "package.json: allowScripts approves @planted/unheld, which package-lock.json does not install",
    "package.json: allowScripts approves z at 2.0.0, which package-lock.json does not install",
  ];
  // A row of three cells whose holder is the word review is advised, whatever its rung.
  const reviewed = LEDGER_ROWS.flatMap(([row], index) => {
    const [claim, holder, rung] = row.split("|").slice(1).map((cell) => cell.trim());
    return holder === "review" && rung ? [`${ledger(index)}held by review alone, so nothing decides it; ${claim}`] : [];
  });
  const advice = [...reviewed, ...defective.map((rel) => banned(rel, 3, "delve")), banned("plain-planted/deep/words.md", 2, "delve"), ...BANNED.map((word, index) => banned("plain-planted/words.md", index + 1, word))];
  if (spelledIn(fixtureEnv())) {
    for (const rel of ["plain-planted/notes.md:4", ...REACH.filter(([, read]) => read).map(([path]) => `${path}:1`)]) advice.push(`${rel}: reciever ==> receiver`); // codespell:ignore reciever
  }
  return { findings, advice };
}

/**
 * A copy of the audit over a made-up project, every file of it added to the index and none committed, says of it
 * exactly what is due, every finding and every advice and no other.
 *
 * Under docs/ it names a flat document with no row in the index and one in small letters, each row of the ledger that
 * the rule for a row refuses, at its own line, with the rows review holds as advice and a row below the table's end
 * read as no row, a dead link in a record of the project's own and in a dated one and none in an inherited record, in
 * a code span, where a code span parts a link's two halves, under an address of either kind or in a file that is no
 * markdown, each record named out of the form and each pair that shares a number, in the project's own folder and in
 * the inherited one, each file of a registered folder that is named as no dated record is, a folder with no row, and
 * a file that is no markdown. A file that is no markdown beside the records is held to no cap on its name and is no
 * copy of a style's record, whatever it holds, and no more is a record with a line of its own below its heading. A
 * file of every defect is named for its dashes, its character no reader sees, its bare citation and its banned word,
 * and its misspelling where a speller stands on the path, which reads a tracked file under a plain name once and
 * passes over one under a hidden name or a name on its skip list and a tracked path that is a folder on disk; the
 * same file in the workflows' folder and in a record is named for the first two alone, and the prose law's own
 * document, a file named as the selftest is, the lint configuration, an inherited record, a file declared generated
 * in either way the attribute is written, a file that is no text, a file the tree no longer holds and the file of a
 * project kept inside are named for none, while a file the attributes file names without declaring it generated is
 * named for all, and a file three folders deep is read for its citation and its word like any other. A file of two
 * dashes is within the budget. A character out of each run the rule names is named by its number, and a byte outside
 * UTF-8 at its line, the first of two, and not in a file declared generated, whose misspelling the speller is not
 * handed either. A record is cited by bare number under either word, in the singular and the plural, and not where a
 * longer word ends in one, a fifth digit follows, a bracket opens the words or its owner stands before it, and an
 * owner clears a bare number on its own line and never one that is the opening of a longer number. Each banned word
 * is advised at its line by its own letters, and none where a letter is joined on at a side the list wants a word's
 * edge.
 *
 * Of the projects kept inside, one a workflow names is left alone, each other is named for that, the one with a guide
 * and no audit is named for it, a project a kept project keeps is not read, and a guide under docs/ or under the
 * editions' folder makes no project. A patched module is named under tests/ at its line and nowhere else, and a path
 * there that is a folder on disk is passed over. Each line of a workflow at an edge of the pin rule is named in the
 * workflows' folder under either ending and in the folder the editions lay over a cut, and a file that is no
 * workflow, though its name holds a workflow's ending, and a folder named like one are read for nothing. A folder
 * with no room is named at the root and one level below src/, a folder named only in a fence that draws no tree among
 * them, a root file neither document names is named, and a file drawn in the tree, one named in the baseline behind a
 * dot and a slash and a folder named there by a file inside it are housed. A raw palette name is named at its line
 * under each class and each color, in a component and in a module below a folder, on a short line twenty lines down
 * as on the first, and not with one digit or four, joined to a longer word, in a file that is no TypeScript, one
 * letter past the ending among them, or outside src/. An approval is named where the lock installs the package at
 * another version or not at all, by its name and its version apart, under a scope and under a name of one letter
 * alike, and not where the lock installs it by name, at the version, under a scope or below another package.
 */
function provePlantedProject() {
  const { findings, advice, tail } = plantedSaid();
  const due = plantedDue();
  const found = apart(findings, due.findings);
  const advised = apart(advice, due.advice);
  const strays = [...found.strays, ...advised.strays];
  const missed = [...found.missed, ...advised.missed];
  if (strays.length + missed.length > 0) {
    wrong(`of the made-up project the audit said ${JSON.stringify(strays.length > 0 ? strays.slice(0, 3) : tail)} beyond what was due and left unsaid ${JSON.stringify(missed.slice(0, 3))}, in ${findings.length} finding(s) and ${advice.length} advice where ${due.findings.length} and ${due.advice.length} were due`);
  }
}

// Tracked names of a made-up project, each row a name and the one it is named with, or null where it meets none: the
// plain twins first, a file, a folder named once for all below it and letters past the plain ones, then the modules
// that meet once the ending an import leaves off is put aside, in each of its shapes and through a folder's index,
// and then names that only look alike.
const CAPITAL_ROWS = [
  ["src/whole/Page.tsx", null],
  ["src/whole/page.tsx", ["src/whole/Page.tsx", "file"]],
  ["src/Shell/index.ts", null],
  ["src/Shell/two.ts", null],
  ["src/shell/index.ts", ["src/Shell", "folder"]],
  ["src/shell/three.ts", null],
  ["src/words/\u00c9t\u00e9.css", null],
  ["src/words/\u00e9t\u00e9.css", ["src/words/\u00c9t\u00e9.css", "file"]],
  ["src/pair/Rules.tsx", null],
  ["src/pair/rules.ts", ["src/pair/Rules.tsx", "module"]],
  ["src/pair/Typed.ts", null],
  ["src/pair/typed.d.ts", ["src/pair/Typed.ts", "module"]],
  ["src/pair/Plain.jsx", null],
  ["src/pair/plain.mjs", ["src/pair/Plain.jsx", "module"]],
  ["src/pair/Older.cts", null],
  ["src/pair/older.js", ["src/pair/Older.cts", "module"]],
  ["src/pair/Panel.tsx", null],
  ["src/pair/panel/index.ts", ["src/pair/Panel.tsx", "module"]],
  ["src/calm/Readme", null],
  ["src/calm/Tint.ts.css", null],
  ["src/calm/indexed/Up.ts", null],
  ["src/calm/readme.ts", null],
  ["src/calm/tint.css.ts", null],
  ["src/calmed/up.tsx", null],
  ["src/calm/Rules.test.tsx", null],
  ["src/calm/rules.test.ts", null],
  ["src/calm/Theme.tsx", null],
  ["src/calm/theme.css", null],
  ["src/calm/Same.ts", null],
  ["src/calm/Same.tsx", null],
  ["src/calm/View.tsx", null],
  ["src/calm/view/part.ts", null],
  ["src/calm/Ruled.ts", null],
  ["src/calmer/ruled.tsx", null],
];

/**
 * Each tracked name that meets another once capitals are put aside is named with the one it meets, as a file or a
 * folder or as the module an import would take for it, each once, and no name that only looks like one is. The names
 * go into the index one by one, since a system that keeps one of two such names cannot hold both on the disk.
 */
function proveCapitals() {
  const words = { file: "differs from it in capitals alone", folder: "differs from it in capitals alone", module: "is the same module once capitals are put aside" };
  const ready = (tree) => {
    fixtureGit(tree, "init", "-q", ".");
    fixtureGit(tree, "-c", "core.ignorecase=false", "-c", "core.autocrlf=false", "update-index", "--add", "--", ...CAPITAL_ROWS.map(([path]) => path));
  };
  const { lines } = madeUp(Object.fromEntries(CAPITAL_ROWS.map(([path]) => [path, ""])), { ready });
  const said = saidOf(lines).findings.filter((line) => line.includes("once capitals are put aside") || line.includes("in capitals alone")).map((line) => line.split(",")[0]).sort();
  const due = CAPITAL_ROWS.flatMap(([path, met]) => (met === null ? [] : [`${met[1] === "folder" ? dirname(path) : path}: ${met[0]} ${words[met[1]]}`])).sort();
  if (said.join("\n") !== due.join("\n")) wrong(`of names that meet once capitals are put aside the audit said ${JSON.stringify(said)}, where ${JSON.stringify(due)} was due`);
}

/** What git answers to one question in a tree of a proof's own making; a refusal stops the proof in git's own words. */
function fixtureSaid(tree, ...args) {
  const done = spawnSync("git", args, { cwd: tree, encoding: "utf-8", env: fixtureEnv() });
  if (done.status !== 0) throw new NotPlanted(`git ${args.join(" ")} exited ${done.status ?? "without a status"}: ${`${done.stderr ?? ""}`.split(/\s+/).filter(Boolean).join(" ") || "git said nothing"}`);
  return `${done.stdout}`.trim();
}

/** What a copy of the audit prints in each folder named of a tree of a proof's own making, the copies run side by side, two dozen at a time, each told to leave the index as it finds it and each held to its closing words. */
function printedSideBySide(tree, projects) {
  const printed = {};
  for (let at = 0; at < projects.length; at += 24) {
    const done = spawnSync(process.execPath, ["-e", SIDE_BY_SIDE, tree, ...projects.slice(at, at + 24)], { encoding: "utf-8", env: quietEnv({ GIT_OPTIONAL_LOCKS: "0" }), maxBuffer: 64 * 1024 * 1024 });
    for (const [project, text] of JSON.parse(done.stdout || "[]")) {
      heldToItsEnd(`the planted project ${project}`, text);
      printed[project] = text;
    }
  }
  return printed;
}

// The history proof's repository holds its projects each in a folder, as the alignment proof's does. Two commits
// come before the audit, one brings it, and two follow, so a record stands before the rules, with them or after
// them, and some files stand on disk in no commit. The words below are those of the findings the proof reads.
const HISTORY_WORDS = ["the cap is", "em dashes", "gained by a re-alignment", "is the template's record", "edited beyond its Status line", "the clone is shallow", "aligns this arrow at the host's own commit", "claims Node"];
const DASHED = "\u2014 \u2014 \u2014";
const SIBLING = "See [decision 0001, Planted first](0001-planted-first.md) for the rule.";
const REPAIRED = SIBLING.replace("0001-planted-first.md", "0003-planted-old-dashes.md");
const PAIRED = "See [first](0001-planted-first.md),[second](0001-planted-first.md) for the rule.";

/** An upstream file aligned where the words say, with nothing open. */
function historyUpstream(at) {
  return `# Upstream\n\nAligned to Planted at ${at}.\n\n## Open\n\nNothing open.\n`;
}

/** A planted record with its heading and its Status line, and a body that no other planted record shares unless its lines are given. */
function historyRecord(number, title, ...lines) {
  return `# ${number}. ${title}\n\nStatus: Accepted\nDate: 2026-01-01\n\n## Decision\n\n${lines.length > 0 ? lines.join("\n") : `${title} stands here.`}\n`;
}

/** A planted record over the dash budget, three dashes in a body of its own. */
function dashedRecord(number, title) {
  return historyRecord(number, title, `${title} stands here. ${DASHED}`);
}

/** A record's filename of exactly the length given. */
function sizedName(number, length) {
  return `${number}-planted-${"n".repeat(length - 16)}.md`;
}

/**
 * The records of the grown project that the fourth commit changes, each by its name, as it stands at first and as
 * the change leaves it: a body line, the Status line alone, a link target moved to one that resolves and to one
 * that does not, the targets of two links of one word each, with a comma alone between them, moved to one that
 * resolves, a list line, a line added, a line removed, the Status line turned into prose, a line turned into a
 * Status line, and a target moved on a last line that no line break closes.
 */
function historyEdits() {
  const moved = historyRecord("0005", "Planted status moved");
  const replaced = historyRecord("0012", "Planted status replaced");
  const turned = historyRecord("0013", "Planted into status");
  return {
    "0004-planted-edited-body.md": [historyRecord("0004", "Planted edited body"), historyRecord("0004", "Planted edited body", "Planted edited body stands here, edited.")],
    "0005-planted-status-moved.md": [moved, moved.replace("Status: Accepted", "Status: Superseded by 0999")],
    "0006-planted-link-repaired.md": [historyRecord("0006", "Planted link repaired", SIBLING), historyRecord("0006", "Planted link repaired", REPAIRED)],
    "0007-planted-link-broken.md": [historyRecord("0007", "Planted link broken", SIBLING), historyRecord("0007", "Planted link broken", SIBLING.replace("0001-planted-first.md", "0099-planted-nowhere.md"))],
    "0008-planted-bullet.md": [historyRecord("0008", "Planted bullet", "- A planted point."), historyRecord("0008", "Planted bullet", "- A planted point, edited.")],
    "0009-planted-line-added.md": [historyRecord("0009", "Planted line added"), historyRecord("0009", "Planted line added", "Planted line added stands here.", "", "A planted line more.")],
    "0010-planted-line-removed.md": [historyRecord("0010", "Planted line removed", "A first planted line.", "", "A second planted line."), historyRecord("0010", "Planted line removed", "A first planted line.")],
    "0029-planted-one-line-added.md": [historyRecord("0029", "Planted one line added", "A first planted line."), historyRecord("0029", "Planted one line added", "A first planted line.", "A second planted line.")],
    "0030-planted-one-line-removed.md": [historyRecord("0030", "Planted one line removed", "A first planted line.", "A second planted line."), historyRecord("0030", "Planted one line removed", "A first planted line.")],
    "0012-planted-status-replaced.md": [replaced, replaced.replace("Status: Accepted", "A planted sentence where the status stood.")],
    "0013-planted-into-status.md": [turned, turned.replace("Planted into status stands here.", "Status: Withdrawn")],
    "0014-planted-last-line.md": [historyRecord("0014", "Planted last line", SIBLING).replace(/\n$/, ""), historyRecord("0014", "Planted last line", REPAIRED).replace(/\n$/, "")],
    "0027-planted-two-links.md": [historyRecord("0027", "Planted two links", PAIRED), historyRecord("0027", "Planted two links", PAIRED.replaceAll("0001-planted-first.md", "0003-planted-old-dashes.md"))],
  };
}

/** The grown project's files in each of the five commits, and last the files that stand on disk in no commit: a project that adopted its style before the rules came, gained records before them, with them and after them, and changed records of its own the same way. */
function grownCommits() {
  const edits = Object.entries(historyEdits());
  const decisions = "docs/decisions/";
  const inherited = "docs/inherited/";
  const lined = ["A first planted line.", "", "A line between them.", "", "A last planted line."];
  const first = {
    ...Object.fromEntries(edits.map(([name, [before]]) => [decisions + name, before])),
    "docs/UPSTREAM.md": historyUpstream("`0123456789ab`"),
    [`${inherited}0001-planted-adopted.md`]: historyRecord("0001", "Planted adopted"),
    [`${decisions}0001-planted-first.md`]: historyRecord("0001", "Planted first"),
    [decisions + sizedName("0002", 73)]: historyRecord("0002", "Planted old name"),
    [`${decisions}0003-planted-old-dashes.md`]: dashedRecord("0003", "Planted old dashes"),
    [`${decisions}0011-planted-two-hunks.md`]: historyRecord("0011", "Planted two hunks", ...lined),
    [`${decisions}0015-planted-edited-with-the-rule.md`]: historyRecord("0015", "Planted edited with the rule"),
    [`${decisions}0016-planted-edited-early.md`]: historyRecord("0016", "Planted edited early"),
    [`${decisions}0028-planted-working-repair.md`]: historyRecord("0028", "Planted working repair", SIBLING),
    // Two files over the budget that are no records, a flat document and a note two folders deep, each older than the rule and held all the same.
    "docs/PLANTED-OLD-DASHES.md": `# Planted\n\n${DASHED}\n`,
    "notes/planted/old-dashes.txt": `${DASHED}\n`,
  };
  const second = { [`${inherited}0002-planted-early-gain.md`]: historyRecord("0002", "Planted early gain"), [`${decisions}0016-planted-edited-early.md`]: historyRecord("0016", "Planted edited early", "Planted edited early stands here, edited.") };
  const third = {
    "scripts/audit-docs.mjs": readFileSync(AUDIT),
    [`${inherited}0003-planted-gained-with-the-rule.md`]: historyRecord("0003", "Planted gained with the rule"),
    [decisions + sizedName("0017", 73)]: historyRecord("0017", "Planted name with the rule"),
    [`${decisions}0018-planted-dashes-with-the-rule.md`]: dashedRecord("0018", "Planted dashes with the rule"),
    [`${decisions}0015-planted-edited-with-the-rule.md`]: historyRecord("0015", "Planted edited with the rule", "Planted edited with the rule stands here, edited."),
  };
  const cited = `[Inherited 0005, Planted cited](../inherited/0005-planted-cited.md), [inherited 0006, Planted second gain](../inherited/0006-planted-2nd-gain.md) and [inherited 0007, Planted long name](../inherited/${sizedName("0007", 80)}) bound nothing here.`;
  const fourth = {
    ...Object.fromEntries(edits.map(([name, [, after]]) => [decisions + name, after])),
    [`${inherited}0004-planted-gained.md`]: historyRecord("0004", "Planted gained"),
    [`${inherited}0005-planted-cited.md`]: dashedRecord("0005", "Planted cited"),
    [`${inherited}0006-planted-2nd-gain.md`]: historyRecord("0006", "Planted second gain"),
    [inherited + sizedName("0007", 80)]: historyRecord("0007", "Planted long name"),
    [`${inherited}NOTES.md`]: "# Notes\n\nA planted file that is no record.\n",
    [`${decisions}0019-planted-re-alignment.md`]: historyRecord("0019", "Planted re-alignment", cited, "", "A planted line names inherited/0004-.md, which is no record's name."),
    [decisions + sizedName("0020", 73)]: historyRecord("0020", "Planted name past the cap"),
    [decisions + sizedName("0021", 72)]: historyRecord("0021", "Planted name at the cap"),
    [`${decisions}0022-planted-dashes.md`]: dashedRecord("0022", "Planted dashes"),
    [`${decisions}0023-planted-two-dashes.md`]: historyRecord("0023", "Planted two dashes", "Planted two dashes stands here. \u2014 \u2014"),
    [`${decisions}0024-planted-copy.md`]: historyRecord("0024", "Planted copy", "Planted adopted stands here.").replace("Status: Accepted", "Status: Superseded by 0999").replace(/\n/g, "\r\n"),
    [`docs/PLANTED-${"N".repeat(70)}.md`]: "# Planted\n",
    "planted.bin": Buffer.concat([Buffer.from([0]), Buffer.from(`${DASHED}\n`)]),
  };
  const fifth = { [`${decisions}0011-planted-two-hunks.md`]: historyRecord("0011", "Planted two hunks", `${lined[0]} Edited.`, ...lined.slice(1, 4), `${lined[4]} Edited.`) };
  const onDisk = {
    [decisions + sizedName("0025", 73)]: historyRecord("0025", "Planted untracked name"),
    [`${decisions}0026-planted-untracked-dashes.md`]: dashedRecord("0026", "Planted untracked dashes"),
    [`${inherited}0008-planted-untracked-gain.md`]: historyRecord("0008", "Planted untracked gain"),
    [`${decisions}0001-planted-first.md`]: historyRecord("0001", "Planted first", "Planted first stands here, edited."),
    [`${decisions}0028-planted-working-repair.md`]: historyRecord("0028", "Planted working repair", REPAIRED),
  };
  return [first, second, third, fourth, fifth, onDisk];
}

/**
 * The proof's five commits and, last, what stands on disk in no commit, each as the files it writes in each project's
 * folder. Beside the grown project stand one that adopted with the audit, one the audit has reached in no commit, an
 * arrow at its host's commit, a project aligned the same way that holds no record of its style, one whose folders
 * stand on disk alone, one kept in a folder named like the documents' own, one with no documents, and two that hold a
 * record of their style and no folder of their own, one of which loses the record's folder from its disk before it is
 * read. The project that adopted with the audit cites the record it adopted with, so the one it gains is the only one
 * uncited, and a file that is no record names that one.
 */
function historyCommits() {
  const audit = readFileSync(AUDIT);
  const decisions = "docs/decisions/";
  const inherited = "docs/inherited/";
  const adopted = { [`${inherited}0001-planted-adopted.md`]: historyRecord("0001", "Planted adopted"), [`${decisions}0001-planted-first.md`]: historyRecord("0001", "Planted first") };
  const edited = { [`${decisions}0001-planted-first.md`]: historyRecord("0001", "Planted first", "Planted first stands here, edited.") };
  const grown = grownCommits();
  const unruledGain = { [`${inherited}0002-planted-gain.md`]: historyRecord("0002", "Planted gain"), [decisions + sizedName("0002", 73)]: historyRecord("0002", "Planted old name"), [`${decisions}0003-planted-dashes.md`]: dashedRecord("0003", "Planted dashes") };
  const unruledDisk = {
    ...edited,
    "scripts/audit-docs.mjs": audit,
    [decisions + sizedName("0004", 73)]: historyRecord("0004", "Planted untracked name"),
    [`${decisions}0005-planted-untracked-dashes.md`]: dashedRecord("0005", "Planted untracked dashes"),
    [`${inherited}0003-planted-untracked-gain.md`]: historyRecord("0003", "Planted untracked gain"),
  };
  const kept = { "scripts/audit-docs.mjs": audit, "docs/NOTES.md": "# Notes\n\nA planted note.\n", [`${decisions}0001-planted-first.md`]: historyRecord("0001", "Planted first") };
  const atHost = historyUpstream("the host's own commit");
  const carried = { "scripts/audit-docs.mjs": audit, [`${inherited}0001-planted-adopted.md`]: historyRecord("0001", "Planted adopted") };
  const citing = "See [inherited 0001, Planted adopted](../inherited/0001-planted-adopted.md) for the rule.";
  return [
    { grown: grown[0], unruled: adopted, arrow: { ...adopted, "docs/UPSTREAM.md": atHost } },
    { grown: grown[1], unruled: unruledGain, arrow: { [`${inherited}0002-planted-gain.md`]: historyRecord("0002", "Planted gain") } },
    { grown: grown[2], fresh: { ...adopted, "scripts/audit-docs.mjs": audit, "README.md": "# Planted\n\nRequires Node 18+ here.\n" }, arrow: { "scripts/audit-docs.mjs": audit }, "kept-docs": kept, hostless: { "scripts/audit-docs.mjs": audit, "docs/UPSTREAM.md": atHost }, docless: { "scripts/audit-docs.mjs": audit, "README.md": "# Planted\n" }, lost: carried, undecided: carried },
    { grown: grown[3], fresh: { [`${inherited}0002-planted-gained.md`]: historyRecord("0002", "Planted gained"), [`${decisions}0002-planted-citing.md`]: historyRecord("0002", "Planted citing", citing), [`${decisions}NOTES.txt`]: "See inherited/0002-planted-gained.md for the rule.\n" }, arrow: { [`${inherited}0003-planted-late-gain.md`]: historyRecord("0003", "Planted late gain") }, "kept-docs": { ...edited, "docs/NOTES.md": "# Notes\n\nA planted note, changed.\n" } },
    { grown: grown[4] },
    { grown: grown[5], unruled: unruledDisk, adopting: { ...adopted, "scripts/audit-docs.mjs": audit } },
  ];
}

/** What a copy of the audit says of each planted project under the rules a commit's place in history decides, and of the grown one and the one with no documents in a clone that holds the last commit alone, with the names of the five commits. */
function historyFindings() {
  const scratch = mkdtempSync(join(tmpdir(), "planted-history-"));
  const tree = join(scratch, "repository");
  const commits = [];
  try {
    mkdirSync(tree);
    fixtureGit(tree, "init", "-q", ".");
    fixtureGit(tree, "config", "core.autocrlf", "false");
    const all = historyCommits();
    all.forEach((projects, index) => {
      for (const [project, files] of Object.entries(projects)) writeFiles(join(tree, project), files);
      if (index === all.length - 1) return;
      fixtureCommit(tree, daysAgo(0));
      commits.push(fixtureSaid(tree, "rev-parse", "HEAD"));
    });
    // A file over the dash budget is read where git tracks it, so the two that stand in no commit are entered by intent alone.
    fixtureGit(tree, "add", "-N", "--", "grown/docs/decisions/0026-planted-untracked-dashes.md", "unruled/docs/decisions/0005-planted-untracked-dashes.md");
    fixtureGit(scratch, "-c", "core.autocrlf=false", "clone", "-q", "--depth", "1", pathToFileURL(tree).href, "shallow");
    rmSync(join(tree, "lost", "docs", "inherited"), { recursive: true });
    const folders = readdirSync(tree).filter((name) => name !== ".git").sort();
    const printed = printedSideBySide(scratch, [...folders.map((folder) => `repository/${folder}`), "shallow/grown", "shallow/docless"]);
    const said = Object.fromEntries(Object.entries(printed).map(([project, text]) => [project.replace("repository/", "").replace("shallow/grown", "shallow"), text.split("\n").filter((line) => HISTORY_WORDS.some((words) => line.includes(words)))]));
    return { said, commits };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/** What is due of each planted project, each finding by the words it opens with. */
function historyWanted(commits) {
  const decisions = "docs/decisions/";
  const inherited = "docs/inherited/";
  const edit = ": edited beyond its Status line in ";
  const [third, fourth, fifth] = commits.slice(2).map((commit) => commit.slice(0, 12));
  const over = (rel) => `${rel} carries 3 em dashes; the budget is 2 per file`;
  const gained = (name) => `${inherited}${name}: gained by a re-alignment`;
  const long = (number) => `${decisions}${sizedName(number, 73)}: filename is 73 characters, the cap is 72`;
  const refused = ["0004-planted-edited-body.md", "0007-planted-link-broken.md", "0008-planted-bullet.md", "0009-planted-line-added.md", "0010-planted-line-removed.md", "0012-planted-status-replaced.md", "0013-planted-into-status.md", "0029-planted-one-line-added.md", "0030-planted-one-line-removed.md"];
  const grown = [
    ...["0017", "0020", "0025"].map(long),
    ...["0018-planted-dashes-with-the-rule.md", "0022-planted-dashes.md", "0026-planted-untracked-dashes.md"].map((name) => over(decisions + name)),
    ...["0003-planted-gained-with-the-rule.md", "0004-planted-gained.md", "0008-planted-untracked-gain.md"].map(gained),
    `${decisions}0024-planted-copy.md: is the template's record ${inherited}0001-planted-adopted.md under this project's number`,
    over("docs/PLANTED-OLD-DASHES.md"),
    over("notes/planted/old-dashes.txt"),
    ...refused.map((name) => `grown/${decisions}${name}${edit}${fourth};`),
    `grown/${decisions}0015-planted-edited-with-the-rule.md${edit}${third};`,
    `grown/${decisions}0011-planted-two-hunks.md${edit}${fifth};`,
    `grown/${decisions}0001-planted-first.md${edit}the working tree;`,
  ];
  const unruled = [long("0004"), over(`${decisions}0005-planted-untracked-dashes.md`), gained("0003-planted-untracked-gain.md"), `unruled/${decisions}0001-planted-first.md${edit}the working tree;`];
  return {
    grown,
    unruled,
    fresh: [gained("0002-planted-gained.md")],
    "kept-docs": [`kept-docs/${decisions}0001-planted-first.md${edit}${fourth};`],
    arrow: ["  the disposition check did not run: docs/UPSTREAM.md aligns this arrow at the host's own commit"],
    hostless: [],
    adopting: [],
    docless: [],
    lost: [],
    undecided: [],
    shallow: ["the clone is shallow, so record history cannot be checked; fetch the full history"],
    "shallow/docless": [],
  };
}

/**
 * Over a repository of the proof's own making, a record is held to the name cap, to the dash budget and to its own
 * first words from the commit that brought each rule and never before, a record of the style's that a project gained
 * is named until a record of the project's own cites it, the adoption and an arrow apart, where it is the one record
 * left uncited as where it is one of several, and whatever a file that is no record says of it, a copy of the style's
 * record under the project's number is named whatever its line endings, each change a record does not admit, down to
 * one line more or one line fewer, is named once with the commit that made it, in a project kept in a folder named
 * like the documents' own as in any other, where a document at the top of that project's docs folder changes freely,
 * a file that is no record is held to the dash budget whatever its age, an arrow is told that the rule for gained
 * records did not run on it, whatever it gained and when, where a project with no such records is told nothing, a
 * floor claim is held to no version where the project declares none, a project that holds its style's records and no
 * folder of its own, or has lost the folder of those records from its disk, is read to its end and told nothing, and
 * a clone that holds one commit alone is named for that and judged no further, where a project with no documents is
 * named for nothing.
 */
function proveRecordHistory() {
  const { said, commits } = historyFindings();
  for (const [project, starts] of Object.entries(historyWanted(commits))) {
    let found = said[project] ?? [];
    if (project === "shallow") found = found.filter((line) => line.includes("the clone is shallow") || line.includes("edited beyond its Status line"));
    const { strays, missed } = apart(found, starts);
    if (strays.length + missed.length > 0) wrong(`of the planted project ${project} the audit said ${JSON.stringify(strays.slice(0, 3))} beyond what was due under the rules history decides and left unsaid ${JSON.stringify(missed.slice(0, 3))}`);
  }
}

/**
 * What a copy of the audit says of each made-up project of a batch, each a folder of one tree of the proof's own
 * making that holds its files and the copy, the copies run side by side: its findings and its advice.
 */
function batchSaid(projects) {
  const tree = mkdtempSync(join(tmpdir(), "planted-batch-"));
  try {
    const audit = readFileSync(AUDIT);
    for (const [name, files] of Object.entries(projects)) writeFiles(join(tree, name), { ...files, "scripts/audit-docs.mjs": audit });
    const printed = printedSideBySide(tree, Object.keys(projects));
    return Object.fromEntries(Object.entries(printed).map(([name, text]) => [name, saidOf(text.split("\n").filter(Boolean))]));
  } finally {
    rmSync(tree, { recursive: true, force: true });
  }
}

/**
 * What fails among the points of a table read in a batch of made-up projects, one project a point, each failure in
 * words: a point is its name, the files of its project and the lines due of it, and the lines read of a project are
 * its findings and its advice that open with the words given, each without them.
 */
function pointFailures(what, opening, points) {
  const folder = (index) => `point-${String(index + 1).padStart(3, "0")}`;
  const said = batchSaid(Object.fromEntries(points.map(([, files], index) => [folder(index), files])));
  return points.flatMap(([name, , due], index) => {
    const { findings = [], advice = [] } = said[folder(index)] ?? {};
    const found = [...findings, ...advice].filter((line) => line.startsWith(opening)).map((line) => line.slice(opening.length));
    const { strays, missed } = apart(found, due);
    return strays.length + missed.length > 0 ? [`the ${what} point ${JSON.stringify(name)} raised ${JSON.stringify(found)}, where ${JSON.stringify(due)} was due`] : [];
  });
}

/** Each point of the STATE schema as its name, a state file cut from a legal one and the findings due of it, each without the file's name. */
function statePoints() {
  const stamp = `(${daysAgo(0)})`;
  const five = Array.from({ length: 5 }, (_, n) => `- Planted in-flight work ${n} ${stamp}\n`).join("");
  const sections = (...names) => `: sections are [${names.join(", ")}], not the four the schema fixes`;
  const above = (line) => `:${line}: stands above the sections, where the schema holds the title alone`;
  const undated = (line) => `:${line}: entry does not end with its last-verified date`;
  const aged = (line, days, horizon, section) => `:${line}: entry last verified ${daysAgo(days)}, ${days} days ago against the ${horizon}-day horizon of ${section}`;
  const capped = ": Now holds 6 entries against the cap of 5";
  const now = (lines) => STATE_CANON.replace("- Nothing in flight.\n", lines);
  const next = (lines) => STATE_CANON.replace("- Nothing queued.\n", lines);
  const deferred = (lines) => STATE_CANON.replace("- Nothing deferred.\n", lines);
  return [
    ["a legal file", STATE_CANON, []],
    ["a legal file with carriage returns", next(`- Planted queued work ${stamp}\n`).replace(/\n/g, "\r\n"), []],
    ["a fifth section", `${STATE_CANON}\n## Done\n\n- Planted finished work ${stamp}\n`, [sections("Now", "Next", "Deferred", "Blocked", "Done")]],
    ["a fifth section with an entry a day past ninety", `${STATE_CANON}\n## Done\n\n- Planted finished work (${daysAgo(91)})\n`, [sections("Now", "Next", "Deferred", "Blocked", "Done"), aged(21, 91, 90, "Done")]],
    ["a file with no Now section", STATE_CANON.replace("## Now\n\n- Nothing in flight.\n\n", ""), [sections("Next", "Deferred", "Blocked")]],
    ["two sections swapped, each holding the other's empty line", STATE_CANON.replace("## Next", "## Swapped").replace("## Deferred", "## Next").replace("## Swapped", "## Deferred"), [sections("Now", "Deferred", "Next", "Blocked"), undated(9), undated(13)]],
    ["a paragraph above the sections", STATE_CANON.replace("## Now\n", "Planted narration of finished work.\n\n## Now\n"), [above(3)]],
    ["a paragraph where the title stands", STATE_CANON.replace("# Project State\n", "Planted narration where the title stands.\n"), [above(1)]],
    ["a second title", STATE_CANON.replace("## Now\n", "# A planted second title\n\n## Now\n"), [above(3)]],
    ["a heading with no name", `${STATE_CANON}\n## \n\n- Planted work under no name\n`, [sections("Now", "Next", "Deferred", "Blocked", "")]],
    ["a section's name inside an entry", next(`- Planted work that waits on the ## Next section ${stamp}\n`), []],
    ["five in Now", now(five), []],
    ["six in Now", now(`${five}- Planted in-flight work 5 ${stamp}\n`), [capped]],
    ["six in Now, one naming Nothing", now(`${five}- Nothing else starts before the planted source arrives ${stamp}\n`), [capped]],
    ["an entry in Now on its horizon's day and one in Next on its own", now(`- Planted work at the edge of its horizon (${daysAgo(30)})\n`).replace("- Nothing queued.\n", `- Planted queued work at the edge of its horizon (${daysAgo(90)})\n`), []],
    ["an entry in Now a day past thirty", now(`- Planted work a day past its horizon (${daysAgo(31)})\n`), [aged(5, 31, 30, "Now")]],
    ["an entry in Next a day past ninety", next(`- Planted queued work a day past its horizon (${daysAgo(91)})\n`), [aged(9, 91, 90, "Next")]],
    ["a paragraph inside a section", now("A planted paragraph inside a section.\n"), [":5: is not an entry; a section holds one-line entries or its empty line alone"]],
    ["an entry indented under another", next(`- Planted queued work ${stamp}\n  - Planted work under it ${stamp}\n`), [":10: is not an entry; a section holds one-line entries or its empty line alone"]],
    ["an undated entry", next("- Planted undated work\n"), [undated(9)]],
    ["a date before more words", next(`- Planted work ${stamp} with words after its date\n`), [undated(9)]],
    ["an undated entry opening with Nothing", next("- Nothing from the planted source counts yet\n"), [undated(9)]],
    ["another section's empty line", deferred("- Nothing queued.\n"), [undated(13)]],
    ["an empty line beside an entry", deferred(`- Nothing deferred.\n- Planted deferred work ${stamp}\n`), [":13: says - Nothing deferred. beside other lines in Deferred"]],
    ["a section with no line", deferred(""), [": Deferred holds neither an entry nor its empty line, - Nothing deferred."]],
    ["an older date inside an entry", next(`- Planted work first seen (2025-01-01), verified again ${stamp}\n`), []],
    ["a date pressed against the entry's words", next(`- Planted work${stamp}\n`), []],
    ["a date with spaces after it", next(`- Planted work ${stamp}  \n`), []],
  ].map(([name, text, due]) => [name, { "STATE.md": text }, due]);
}

/**
 * Each point of the STATE schema fires on a file cut from a legal one, at its own line and alone, and the legal
 * cuts raise nothing, each file the one document of a project of the proof's own making: the four sections and
 * their order, a heading with no name, what may stand above the sections, the shapes a line of a section takes,
 * the cap on Now from both sides, and each horizon on its own day and the day after it.
 */
function proveStateSchema() {
  const day = daysAgo(0);
  const failed = pointFailures("STATE", "STATE.md", statePoints());
  // The horizons are planted at their edges, so the proof starts over where the day turned while it ran.
  if (daysAgo(0) !== day) proveStateSchema();
  else for (const message of failed) wrong(message);
}

// Each shape of address the rule for an upstream entry reads, as the words an entry holds and what the finding
// quotes of them, or nothing where the words hold no address: a scheme of each kind of character and of one
// letter, a web host, an email whose name, host and last label hold each kind of character, a drive path under
// either slash and either case, and a path under each root the rule names; and beside them a package written with
// its version, a package under a scope that holds a dot, the same shapes with one character too few or a letter
// joined on, and a path that is no root's.
const ADDRESS_ROOTS = ["home", "Users", "root", "mnt", "media", "Volumes", "private", "run", "srv", "opt", "var", "tmp", "etc"];
const ADDRESSES = [
  ["as https://example.invalid/private shows", "https://"],
  ["as ftp://example.invalid shows", "ftp://"],
  ["as h2://example.invalid shows", "h2://"],
  ["as svn+ssh://example.invalid shows", "svn+ssh://"],
  ["as a.b://example.invalid shows", "a.b://"],
  ["as ms-word://example.invalid shows", "ms-word://"],
  ["as x://example.invalid shows", "x://"],
  ["as www.example.invalid shows", "www."],
  ["while the word xwww.planted stays", null],
  ["write to someone@example.invalid for the rest", "someone@example.invalid"],
  ["write to A.b_c%d+e-9z@example.invalid for the rest", "A.b_c%d+e-9z@example.invalid"],
  ["write to someone@Ex-4mple.invalid for the rest", "someone@Ex-4mple.invalid"],
  ["write to someone@mail.Ex-4mple.invalid for the rest", "someone@mail.Ex-4mple.invalid"],
  ["write to someone@example.INVALID for the rest", "someone@example.INVALID"],
  ["write to someone@163.invalid for the rest", "someone@163.invalid"],
  ["write to someone@example.zz for the rest", "someone@example.zz"],
  ["write to someone@.invalid for the rest", null],
  ["write to someone@example..invalid for the rest", null],
  ["as esbuild@0.28.1 and @tanstack/react-query@5.105.3 in the manifest show", null],
  ["as some-tool@1.4.b in the lock shows", null],
  ["as some-tool@1.4.beta2 in the lock shows", null],
  ["as some-tool@1.4.beTA2 in the lock shows", null],
  ["as some-tool@1.4.rc-1 in the lock shows", null],
  ["as the package @planted.tools/kit in the manifest shows", null],
  ["in C:\\Users\\someone\\project", "C:\\"],
  ["in c:/work/project", "c:/"],
  ["kept under doc:/planted", null],
  ["kept under DOC:/planted", null],
  ["kept under 1c:/planted", null],
  ...ADDRESS_ROOTS.map((root) => [`in /${root}/someone/project`, `/${root}/`]),
  ["in a/home/someone", null],
  ["in ./home/someone", null],
  ["in x//home/someone", null],
  ["in -/home/someone", null],
  ["in /house/someone", null],
];

/** The upstream file that holds an entry for each shape of address, and the findings due of it. */
function addressedUpstream() {
  const today = daysAgo(0);
  const title = (index) => `Planted shape ${String(index + 1).padStart(2, "0")}`;
  const entries = ADDRESSES.map(([words], index) => `### ${today} ${title(index)}\n\nKind: defect\nPin: 0123456789ab\n\n${UPSTREAM_PARTS.replace("**What it is.** x.", `**What it is.** x, ${words}.`)}\n`);
  const due = ADDRESSES.flatMap(([, hit], index) => (hit === null ? [] : [`: entry ${today} ${title(index)}: carries ${JSON.stringify(hit)}, an address, a URL, an email or an absolute path`]));
  return [UPSTREAM_HEAD + entries.join(""), due];
}

// How a tool signs, each with the words the finding quotes, and texts that only read like it: the words inside a
// sentence, on a line a paragraph wraps onto and at the head of a list's item, and words that open as they do.
const SIGNATURES = [
  ["_Generated by Planted Tool_", "Generated by"],
  ["---\n_Generated with Planted Tool_", "Generated with"],
  ["\u{1F916} Created using Planted Tool", "Created using"],
  ["> Written by an assistant", "Written by"],
  ["**Drafted from a planted phone**", "Drafted from"],
  ["Made via Planted Tool", "Made via"],
  ["sent by Planted Tool", "sent by"],
  ["POSTED BY PLANTED TOOL", "POSTED BY"],
  ["Authored with a model", "Authored with"],
  ["Powered by a model", "Powered by"],
  ["Co-Authored-By: Planted Tool", "Co-Authored-By:"],
  ["Signed-off-by: Planted Tool", "Signed-off-by:"],
  ["Assisted-by: Planted Tool", "Assisted-by:"],
  ["A paragraph.\n \t \nGenerated by Planted Tool", "Generated by"],
  ["The file is generated by the planted tool.", null],
  ["The file is a list that is\ngenerated by the planted tool.", null],
  ["- written by hand\n- generated by the planted tool", null],
  ["  - written by hand", null],
  ["\t- written by hand", null],
  ["* written by hand", null],
  ["+ written by hand", null],
  ["Generated files stand there.", null],
  ["Written bylaws stand there.", null],
];

/** The upstream file that holds an entry for each way a tool signs and each text that only reads like one, and the findings due of it. */
function signedUpstream() {
  const today = daysAgo(0);
  const title = (index) => `Planted signature ${String(index + 1).padStart(2, "0")}`;
  const entries = SIGNATURES.map(([words], index) => `### ${today} ${title(index)}\n\nKind: defect\nPin: 0123456789ab\n\n${UPSTREAM_PARTS}\n${words}\n\n`);
  const due = SIGNATURES.flatMap(([, hit], index) => (hit === null ? [] : [`: entry ${today} ${title(index)}: opens a paragraph with ${JSON.stringify(hit)}, which says what wrote it`]));
  return [UPSTREAM_HEAD + entries.join(""), due];
}

/** Each point of the upstream file's schema as its name, the file's text and the findings due of it, each without the file's name. */
function upstreamPoints() {
  const today = daysAgo(0);
  const entry = `### ${today} Planted entry\n\nKind: defect\nPin: 0123456789ab\n\n`;
  const label = `: entry ${today} Planted entry: `;
  const pinned = (pin) => entry.replace("Pin: 0123456789ab", `Pin: ${pin}`);
  const aligned = (at) => UPSTREAM_HEAD.replace("at 0123456789ab.", at);
  const ticked = aligned("at `0123456789ab`.");
  const whole = `0123456789ab${"0".repeat(28)}`;
  const kindless = `\n\nPin: 0123456789ab\n\n${UPSTREAM_PARTS}`;
  const unaligned = ": no Aligned line naming the template and the commit the project is aligned to";
  const unkind = `${label}no Kind line reading improvement or defect`;
  const unpinned = `${label}no Pin line naming the template commit`;
  const moved = (at) => `${label}pinned at ${at} while the file is aligned at 0123456789ab`;
  const empty = ": Open holds entries or the words Nothing open.";
  const [addressed, addresses] = addressedUpstream();
  const [signed, signatures] = signedUpstream();
  return [
    ["a file with nothing open", `${UPSTREAM_HEAD}Nothing open.\n`, []],
    ["a legal entry", UPSTREAM_HEAD + entry + UPSTREAM_PARTS, []],
    ["a file with no Aligned line", "# Upstream\n\nEvery entry is a lead, not a verdict.\n\n## Open\n\nNothing open.\n", [unaligned]],
    ["a file with no Open section", "# Upstream\n\nAligned to Planted at 0123456789ab.\n\nNo section.\n", [": no ## Open section"]],
    ["an Open section that holds neither entries nor the words", `${UPSTREAM_HEAD}Nothing here.\n`, [empty]],
    ["the words beside an entry", `${UPSTREAM_HEAD}Nothing open.\n\n${entry}${UPSTREAM_PARTS}`, [": says Nothing open. beside open entries"]],
    ["an entry with no Kind line", `${UPSTREAM_HEAD}### ${today} Planted entry\n\nPin: 0123456789ab\n\n${UPSTREAM_PARTS}`, [unkind]],
    ["an entry with no Pin line", `${UPSTREAM_HEAD}### ${today} Planted entry\n\nKind: defect\n\n${UPSTREAM_PARTS}`, [unpinned]],
    ["an entry pinned at another commit", UPSTREAM_HEAD + pinned("ba9876543210") + UPSTREAM_PARTS, [moved("ba9876543210")]],
    ["an entry pinned at a commit that opens as the file's does", UPSTREAM_HEAD + pinned("0123456f") + UPSTREAM_PARTS, [moved("0123456f")]],
    ["an entry pinned at another commit under an aligned line that quotes its own", ticked + pinned("ba9876543210") + UPSTREAM_PARTS, [moved("ba9876543210")]],
    ["an entry pinned by a shorter spelling of the file's commit", UPSTREAM_HEAD + pinned("0123456") + UPSTREAM_PARTS, []],
    ["an entry pinned by a longer spelling of the file's commit", UPSTREAM_HEAD + pinned("0123456789abcdef") + UPSTREAM_PARTS, []],
    ["an entry pinned by a commit's whole name", UPSTREAM_HEAD + pinned(whole) + UPSTREAM_PARTS, []],
    ["an entry under an aligned line that quotes its commit", ticked + entry + UPSTREAM_PARTS, []],
    ["an entry of an arrow aligned at its host's own commit", aligned("at the host's own commit.") + entry + UPSTREAM_PARTS, []],
    ["an entry with no part that says how the work surfaced it", `${UPSTREAM_HEAD}${entry}**What it is.** x.\n\n**Why it is believed better.** x.\n\n**Records checked.** None.\n`, [`${label}part **How the work surfaced it** missing`]],
    ["an entry with no part that says what it is", UPSTREAM_HEAD + entry + UPSTREAM_PARTS.replace("**What it is.** x.\n\n", ""), [`${label}part **What it is** missing`]],
    ["an entry with no part that names the records checked", UPSTREAM_HEAD + entry + UPSTREAM_PARTS.replace("**Records checked.** None.\n", ""), [`${label}part **Records checked** missing`]],
    ["an entry whose title holds the words of a part it lacks", `${UPSTREAM_HEAD}${entry.replace("Planted entry", "Planted **What it is")}${UPSTREAM_PARTS.replace("**What it is.** x.\n\n", "")}`, [`: entry ${today} Planted **What it is: part **What it is** missing`]],
    ["an entry whose title carries an address", UPSTREAM_HEAD + entry.replace("Planted entry", "Planted at https://example.invalid") + UPSTREAM_PARTS, [`: entry ${today} Planted at https://example.invalid: carries "https://", an address, a URL, an email or an absolute path`]],
    ["an entry with neither reason", `${UPSTREAM_HEAD}${entry}**What it is.** x.\n\n**How the work surfaced it.** x.\n\n**Records checked.** None.\n`, [`${label}neither Why it is believed better nor What was worked around`]],
    ["an entry with the second of the two reasons", UPSTREAM_HEAD + entry + UPSTREAM_PARTS.replace("**Why it is believed better.**", "**What was worked around.**"), []],
    ["an entry dated on the horizon's day", UPSTREAM_HEAD + entry.replace(today, daysAgo(90)) + UPSTREAM_PARTS, []],
    ["an entry dated a day past the horizon", UPSTREAM_HEAD + entry.replace(today, daysAgo(91)) + UPSTREAM_PARTS, [`: entry ${daysAgo(91)} Planted entry: past the 90-day horizon`]],
    // The Kind line, the Pin line and the Aligned line at the edges of their shapes.
    ["an entry of the other kind", UPSTREAM_HEAD + entry.replace("Kind: defect", "Kind: improvement") + UPSTREAM_PARTS, []],
    ["a kind with letters after it", UPSTREAM_HEAD + entry.replace("Kind: defect", "Kind: defective") + UPSTREAM_PARTS, [unkind]],
    ["a Kind line with words before it", UPSTREAM_HEAD + entry.replace("Kind: defect", "Its Kind: defect") + UPSTREAM_PARTS, [unkind]],
    ["a pin of six characters", UPSTREAM_HEAD + pinned("012345") + UPSTREAM_PARTS, [unpinned]],
    ["a pin of forty-one characters", UPSTREAM_HEAD + pinned(`${whole}0`) + UPSTREAM_PARTS, [unpinned]],
    ["a pin in capitals", UPSTREAM_HEAD + pinned("0123456789AB") + UPSTREAM_PARTS, [unpinned]],
    ["a pin with words after it", UPSTREAM_HEAD + pinned("0123456789ab or near it") + UPSTREAM_PARTS, [unpinned]],
    ["a Pin line with words before it", UPSTREAM_HEAD + entry.replace("Pin: 0123456789ab", "Its Pin: 0123456789ab") + UPSTREAM_PARTS, [unpinned]],
    ["a file aligned at seven characters", aligned("at 0123456.") + entry + UPSTREAM_PARTS, []],
    ["a file aligned at a commit's whole name", aligned(`at ${whole}.`) + entry + UPSTREAM_PARTS, []],
    ["an Aligned line with no full stop", aligned("at 0123456789ab") + entry + UPSTREAM_PARTS, []],
    ["a file aligned at six characters", `${aligned("at 012345.")}Nothing open.\n`, [unaligned]],
    ["a file aligned at forty-one characters", `${aligned(`at ${whole}0.`)}Nothing open.\n`, [unaligned]],
    ["an Aligned line with words after its commit", `${aligned("at 0123456789ab, or near it.")}Nothing open.\n`, [unaligned]],
    ["an Aligned line with words before it", `${UPSTREAM_HEAD.replace("Aligned to Planted at", "It was Aligned to Planted at")}Nothing open.\n`, [unaligned]],
    ["an Aligned line that names no template", `${UPSTREAM_HEAD.replace("Aligned to Planted at", "Aligned to  at")}Nothing open.\n`, [unaligned]],
    // Where an entry opens and where it ends: a heading quoted inside a line opens none, a heading with no words is
    // none, an entry ends where the next opens, and the section runs to the file's end whatever a line in it names.
    ["a heading quoted inside a line", `${UPSTREAM_HEAD}${entry}${UPSTREAM_PARTS}\nA line that quotes ### ${today} Planted quote in its middle.\n`, []],
    ["a heading with no words after its date", `${UPSTREAM_HEAD}### ${today} ${kindless.replace("\n\nPin", "\n\nKind: defect\nPin")}`, [empty]],
    ["two entries, the first with no Kind line", `${UPSTREAM_HEAD}### ${today} Planted first${kindless}\n${entry}${UPSTREAM_PARTS}`, [`: entry ${today} Planted first: no Kind line reading improvement or defect`]],
    ["two entries, the last with no Kind line, after a line that names the section", `${UPSTREAM_HEAD}${entry}${UPSTREAM_PARTS}\nThe section ## Open is named in this line.\n\n### ${today} Planted last${kindless}`, [`: entry ${today} Planted last: no Kind line reading improvement or defect`]],
    ["an entry whose title runs past forty characters", `${UPSTREAM_HEAD}### ${today} Planted entry with a title that runs on and on${kindless}`, [`: entry ${today} Planted entry with a title that runs on : no Kind line reading improvement or defect`]],
    ["an entry for each shape of address", addressed, addresses],
    ["an entry for each way a tool signs", signed, signatures],
  ].map(([name, text, due]) => [name, { "AGENTS.md": guideOf("docs/UPSTREAM.md"), "docs/UPSTREAM.md": text }, due]);
}

/**
 * Each point of the upstream file's schema fires on a file of the proof's own making, the one document of a project
 * of its own, and the legal files beside each edge raise nothing: the Aligned line, the Open section, an entry's
 * kind, its pin against the file's in every spelling, each part it carries, which its title does not stand in for,
 * the horizon on its own day and the day after it, where an entry opens and ends, and every shape of address an entry
 * may not carry, in its words or in its title, each named by the characters the finding quotes, and every way a tool
 * signs, each named by its words beside the texts that only read like one.
 */
function proveUpstreamSchema() {
  const day = daysAgo(0);
  const failed = pointFailures("upstream", "docs/UPSTREAM.md", upstreamPoints());
  // The horizon is planted at its edge, so the proof starts over where the day turned while it ran.
  if (daysAgo(0) !== day) proveUpstreamSchema();
  else for (const message of failed) wrong(message);
}

/** Each point of where the ledger's table stands as its name, the ledger's text and the lines due of it, each without the file's name. */
function ledgerPoints() {
  const header = "| Claim | Held by | Rung |";
  const rule = "| --- | --- | --- |";
  const headless = `: no table under the header ${header}`;
  const row = (claim) => `| ${claim} | review | review |`;
  const reviewed = (line, claim) => `:${line}: held by review alone, so nothing decides it; ${claim}`;
  return [
    ["a ledger with no header", "# Planted\n\nNo table stands here.\n", [headless]],
    ["a header quoted inside a line", `# Planted\n\nThe header ${header} is quoted here.\n`, [headless]],
    ["a header with nothing under it", `# Planted\n\n${header}\n`, []],
    ["a header and its rule line alone", `# Planted\n\n${header}\n${rule}\n`, []],
    ["two rows under the rule line", `# Planted\n\n${header}\n${rule}\n${row("Planted first.")}\n${row("Planted second.")}\n`, [reviewed(5, "Planted first."), reviewed(6, "Planted second.")]],
    ["a row straight under the header, where the rule line stands", `# Planted\n\n${header}\n${row("Planted in the rule's place.")}\n${row("Planted second.")}\n`, [reviewed(5, "Planted second.")]],
    ["a row below a line that ends the table", `# Planted\n\n${header}\n${rule}\n${row("Planted first.")}\n\n${row("Planted below the end.")}\n`, [reviewed(5, "Planted first.")]],
    ["a second table below the first", `# Planted\n\n${header}\n${rule}\n${row("Planted first.")}\n\n${header}\n${rule}\n${row("Planted in a second table.")}\n`, [reviewed(5, "Planted first.")]],
    ["a ledger written with carriage returns", `# Planted\n\n${header}\n${rule}\n${row("Planted first.")}\n`.replace(/\n/g, "\r\n"), [reviewed(5, "Planted first.")]],
    ["a ledger whose last row no line break closes", `# Planted\n\n${header}\n${rule}\n${row("Planted last.")}`, [reviewed(5, "Planted last.")]],
  ].map(([name, text, due]) => [name, { "AGENTS.md": guideOf("docs/INVARIANTS.md"), "docs/INVARIANTS.md": text }, due]);
}

/** The ledger's table is read from the line below its header's rule line to the first line that is no row or to the file's end, under either line ending, a ledger with no header line of its own is named, and one whose table holds no row raises nothing; each ledger is the one document of a project of the proof's own making. */
function proveLedgerTable() {
  for (const message of pointFailures("ledger", "docs/INVARIANTS.md", ledgerPoints())) wrong(message);
}

/** Each point of the colon advice as its name, a record's prose and the clauses due, each with its line. */
function splicePoints() {
  const long = [...Array.from({ length: 79 }, () => "word"), "words"].join(" ");
  const wrapped = "The clause begins on this line and ends on the next";
  const neighbors = "# A heading\nfirst splice clause: lower case follows.\n| a | b |\nsecond splice clause: lower case follows.\nStatus: Accepted\nthird splice clause: lower case follows.\nDate: 2026-01-01\nfourth splice clause: lower case follows.\n";
  const items = "- first bullet has words\n- second bullet clause: lower case follows\n* third bullet clause: lower case follows\n";
  const marked = "The reader found item #7 | the last, which is why";
  const dashed = "The clause begins on this line and ends - at last";
  return [
    ["a clause of three words", "three word clause: lower case follows.\n", [[1, "three word clause"]]],
    ["a clause of two", "two words: lower case follows.\n", []],
    ["a clause before a capital", "three word clause: Upper case follows.\n", []],
    ["a clause after a full stop", "One sentence stands here. Then a label: lower case follows.\n", [[1, "Then a label"]]],
    ["a clause after an exclamation mark", "Stop right here! Then a label: lower case follows.\n", [[1, "Then a label"]]],
    ["a clause after a question mark", "Why stop here? Then a label: lower case follows.\n", [[1, "Then a label"]]],
    ["a clause after a bold label", "- **A label.** The clause that follows: lower case follows.\n", [[1, "The clause that follows"]]],
    ["a clause after a bold word", "**Bold** three more words: lower case follows.\n", [[1, "three more words"]]],
    ["a clause behind an earlier colon", "Note: Three more words: lower case follows.\n", []],
    ["a clause of four hundred characters", `${long}: lower case follows.\n`, [[1, long.slice(-40)]]],
    ["a clause on the first line of two", "three word clause: lower case follows\nand the sentence wraps on.\n", [[1, "three word clause"]]],
    ["a clause wrapped over two lines", `${wrapped.replace(" and ends", " and\nends")}: lower case follows.\n`, [[2, wrapped.slice(-40)]]],
    ["a clause that holds a code span with a colon in it", "The call `a: b` and more words: lower case follows.\n", [[1, "The call   and more words"]]],
    ["a clause that holds a number sign and a bar", `${marked}: the dot was gone.\n`, [[1, marked.slice(-40)]]],
    ["a short clause that holds a dash between spaces", "The fix - a small one: the dot was gone.\n", [[1, "The fix - a small one"]]],
    ["a clause wrapped onto a line that holds a dash between spaces", `${dashed.replace(" and ends", " and\nends")}: lower case follows.\n`, [[2, dashed.slice(-40)]]],
    ["a clause whose last word, of one letter, opens the next line", "The record gives the value of\nx: lower case follows.\n", [[2, "The record gives the value of x"]]],
    ["a clause whose colon opens the next line", "The clause ends on this line\n: lower case follows.\n", [[2, "The clause ends on this line"]]],
    ["a clause inside a fence", "```text\nthree word clause: lower case follows.\n```\n", []],
    ["clauses under a heading, a table's row and the two lines a record opens with", neighbors, [[2, "first splice clause"], [4, "second splice clause"], [6, "third splice clause"], [8, "fourth splice clause"]]],
    ["clauses in list items", items, [[2, "second bullet clause"], [3, "third bullet clause"]]],
  ];
}

/**
 * Each point of the colon advice gives its clauses at their lines and no other: where a clause may open, what it may
 * hold, a number sign, a bar or a dash between spaces among it, how long it may run and how much of it is quoted, the
 * line its colon stands on, down to a colon that opens its line or follows one letter there, and the lines that are
 * no prose or that open a block of their own. Each point is a record of its own that main does not hold, in a
 * repository of the proof's own making whose one commit brings the audit, read in one run of a copy of the audit.
 */
function proveSplicePoints() {
  const points = splicePoints();
  const record = (index) => `docs/decisions/${String(index + 1).padStart(4, "0")}-planted-point.md`;
  const ready = (tree) => {
    fixtureGit(tree, "init", "-q", "-b", "main", ".");
    fixtureGit(tree, "config", "core.autocrlf", "false");
    fixtureCommit(tree, daysAgo(0));
    writeFiles(tree, Object.fromEntries(points.map(([, text], index) => [record(index), text])));
  };
  const advice = saidOf(madeUp({}, { ready }).lines).advice.filter((line) => line.includes("opens a lowercase clause"));
  points.forEach(([name, , due], index) => {
    const found = advice.filter((line) => line.startsWith(`${record(index)}:`)).map((line) => line.slice(record(index).length));
    const wanted = due.map(([line, clause]) => `:${line}: the colon after '${clause}' opens a lowercase clause; `);
    if (!readAs(found, wanted)) wrong(`the splice point ${JSON.stringify(name)} gave ${JSON.stringify(found)}, where ${JSON.stringify(wanted)} was due`);
  });
}

// The proof of the records the colon advice reads keeps its project in a folder of a repository of its own making.
// Main holds two records, the branch brings two more and a record of another project, and on disk one of main's is
// changed, one of the branch's is gone, and a record, an inherited record and a flat document stand in no commit.
const SPLICED = "three word clause: lower case follows.";

/** The records a copy of the audit, run in one planted project, advises of a colon, each by its path and line. */
function unlandedSaid(project) {
  const done = spawnSync(process.execPath, [join(project, "scripts", "audit-docs.mjs")], { cwd: project, encoding: "utf-8", env: quietEnv() });
  heldToItsEnd("the project of the records main does not hold", done.stdout, done.stderr);
  return `${done.stdout}`.split("\n").filter((line) => line.includes("opens a lowercase clause")).map((line) => line.trim().split(": the colon after")[0]).sort();
}

/** What is advised in a repository whose main is a local branch: the record the branch brings, the one in no commit and the one of main's that the working tree changed. */
function unlandedFirst(root) {
  const decisions = "seat/docs/decisions/";
  const landed = { "seat/scripts/audit-docs.mjs": readFileSync(AUDIT), [`${decisions}0001-planted-landed.md`]: historyRecord("0001", "Planted landed", SPLICED), [`${decisions}0004-planted-quiet.md`]: historyRecord("0004", "Planted quiet", SPLICED) };
  const brought = { [`${decisions}0002-planted-on-branch.md`]: historyRecord("0002", "Planted on branch", SPLICED), [`${decisions}0005-planted-gone.md`]: historyRecord("0005", "Planted gone", SPLICED), "other/docs/decisions/0009-planted-elsewhere.md": historyRecord("0009", "Planted elsewhere", SPLICED) };
  const onDisk = {
    [`${decisions}0001-planted-landed.md`]: historyRecord("0001", "Planted landed", SPLICED, "A line more."),
    [`${decisions}0003-planted-untracked.md`]: historyRecord("0003", "Planted untracked", SPLICED),
    "seat/docs/inherited/0001-planted-inherited.md": historyRecord("0001", "Planted inherited", SPLICED),
    "seat/docs/PLANTED-FLAT.md": `# Planted\n\n${SPLICED}\n`,
    "seat/notes/planted/spliced.md": `${SPLICED}\n`,
  };
  mkdirSync(root);
  fixtureGit(root, "init", "-q", "-b", "main", ".");
  fixtureGit(root, "config", "core.autocrlf", "false");
  writeFiles(root, landed);
  fixtureCommit(root, daysAgo(0));
  fixtureGit(root, "checkout", "-q", "-b", "work");
  writeFiles(root, brought);
  fixtureCommit(root, daysAgo(0));
  writeFiles(root, onDisk);
  unlinkSync(join(root, decisions, "0005-planted-gone.md"));
  return unlandedSaid(join(root, "seat"));
}

/** What is advised in a clone that holds main as the remote's branch alone: the record its own branch brings. */
function unlandedSecond(origin, clone) {
  const decisions = "seat/docs/decisions/";
  mkdirSync(origin);
  fixtureGit(origin, "init", "-q", "-b", "main", ".");
  fixtureGit(origin, "config", "core.autocrlf", "false");
  writeFiles(origin, { "seat/scripts/audit-docs.mjs": readFileSync(AUDIT), [`${decisions}0001-planted-landed.md`]: historyRecord("0001", "Planted landed", SPLICED) });
  fixtureCommit(origin, daysAgo(0));
  fixtureGit(origin, "-c", "core.autocrlf=false", "clone", "-q", pathToFileURL(origin).href, clone);
  fixtureGit(clone, "checkout", "-q", "-b", "work");
  fixtureGit(clone, "branch", "-q", "-D", "main");
  writeFiles(clone, { [`${decisions}0002-planted-on-branch.md`]: historyRecord("0002", "Planted on branch", SPLICED) });
  fixtureCommit(clone, daysAgo(0));
  return unlandedSaid(join(clone, "seat"));
}

/**
 * A copy of the audit, in a repository of the proof's own making, advises of a colon in the records main does not
 * hold yet, one a branch brings, one in no commit and one the working tree changed, and in no record main holds
 * unchanged, no inherited record, no flat document, no file outside docs/, no record of another project and no
 * record the tree has lost; where main is the remote's branch alone, it is read from there.
 */
function proveUnlandedAdvice() {
  const scratch = mkdtempSync(join(tmpdir(), "planted-unlanded-"));
  try {
    const said = [unlandedFirst(join(scratch, "first")), unlandedSecond(join(scratch, "origin"), join(scratch, "clone"))];
    const due = [["0001-planted-landed.md", "0002-planted-on-branch.md", "0003-planted-untracked.md"].map((name) => `docs/decisions/${name}:8`), ["docs/decisions/0002-planted-on-branch.md:8"]];
    if (JSON.stringify(said) !== JSON.stringify(due)) wrong(`of the records main does not hold yet, the audit advised ${JSON.stringify(said[0])} where main is a local branch and ${JSON.stringify(said[1])} where it is the remote's alone, and ${JSON.stringify(due[0])} and ${JSON.stringify(due[1])} were due`);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/** In a repository of the proof's own making, a copy of the audit names the one branch main already holds that no working tree has checked out, and leaves alone main itself, a branch ahead of main and a merged branch that a second working tree holds. */
function proveBranchEdges() {
  const scratch = mkdtempSync(join(tmpdir(), "planted-branches-"));
  const tree = join(scratch, "repository");
  try {
    writeFiles(tree, { "scripts/audit-docs.mjs": readFileSync(AUDIT) });
    fixtureGit(tree, "init", "-q", "-b", "main", ".");
    fixtureGit(tree, "config", "core.autocrlf", "false");
    fixtureCommit(tree, daysAgo(0));
    for (const name of ["landed", "held"]) fixtureGit(tree, "branch", name, "main");
    fixtureGit(tree, "checkout", "-q", "-b", "work");
    writeFiles(tree, { "note.txt": "ahead of main\n" });
    fixtureCommit(tree, daysAgo(0));
    fixtureGit(tree, "branch", "ahead", "work");
    fixtureGit(tree, "worktree", "add", "-q", join(scratch, "second"), "held");
    const done = spawnSync(process.execPath, [join(tree, "scripts", "audit-docs.mjs")], { cwd: tree, encoding: "utf-8", env: quietEnv() });
    heldToItsEnd("a repository of the proof's own making", done.stdout, done.stderr);
    const merged = " is already merged into main";
    const named = `${done.stdout}`.split("\n").filter((line) => line.includes(merged)).map((line) => line.split(merged)[0]).sort();
    if (JSON.stringify(named) !== JSON.stringify(["branch landed"])) wrong(`of a merged branch, a merged one a second working tree holds, one ahead of main and main itself, the audit named ${JSON.stringify(named.length > 0 ? named : `${done.stderr || done.stdout}`.trim().slice(-160))} as landed and left behind, where the merged one alone is`);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

// A made-up project every check passes and every check runs on: a guide with its index, a readme with a floor
// claim, a banned word and two misspellings, the state file, a manifest that declares its floor and approves one
// install script the lock installs, the ignore file, a map and a baseline that give every folder and root file a
// room, the ledger with one row a file holds, the upstream file with nothing open, a record of the project's own
// that names the commit it is aligned to, a record of its style's, a component and a suite, a workflow whose action
// names its commit and its version and which names the project kept inside, and that project, all in one commit on
// a branch named main of a repository that names a remote. Five things in it would be findings and are none. The
// guide names a path the ignore file holds, under a folder the proof makes on disk, the baseline gives a folder its
// room by a path that climbs out of another, and two files over the dash budget, each with a character no reader
// sees, a banned word and a record cited by its number alone, are declared generated, one in each way the attribute
// is written. The readme's second misspelling is a term of the project's own list, and a file git does not track
// holds the first one again.
function cleanProject() {
  const drawn = ["\u251c\u2500\u2500 .github/", "\u251c\u2500\u2500 docs/", "\u251c\u2500\u2500 kept/", "\u251c\u2500\u2500 scripts/", "\u251c\u2500\u2500 src/", "\u2502   \u2514\u2500\u2500 app/", "\u251c\u2500\u2500 tests/", "\u251c\u2500\u2500 PLANTED-DECLARED.md", "\u251c\u2500\u2500 PLANTED-DECLARED-TRUE.md", "\u2514\u2500\u2500 package.json"];
  const declared = `\u2014 \u2014 \u2014 \u200b\nWe delve into it here.\nSee decision 0001 in passing.\n`;
  const record = (title, body) => `# 0001. ${title}\n\nStatus: Accepted\nDate: 2026-01-01\n\n## Decision\n\n${body}\n`;
  return {
    "AGENTS.md": `${guideOf("docs/ARCHITECTURE.md", "docs/BASELINE.md", "docs/INVARIANTS.md", "docs/UPSTREAM.md", "docs/decisions/", "docs/inherited/")}\nNames \`.claude/worktrees/\` in passing.\n`,
    "README.md": "# Planted\n\nRequires Node 24+ here.\n\nWe delve into it here.\n\nThe reciever waits here.\n\nIt occured here.\n", // codespell:ignore reciever,occured
    ".codespellignore": "occured\n", // codespell:ignore occured
    "STATE.md": STATE_CANON,
    "package.json": `${JSON.stringify({ engines: { node: ">=24" }, allowScripts: { "planted-held": true } }, null, 2)}\n`,
    "package-lock.json": `${JSON.stringify({ packages: { "": { name: "planted" }, "node_modules/planted-held": { version: "0.1.0" } } }, null, 2)}\n`,
    ".gitignore": ".worktrees/\n.claude/worktrees/\n",
    ".gitattributes": "PLANTED-DECLARED.md linguist-generated\nPLANTED-DECLARED-TRUE.md linguist-generated=true\n",
    "PLANTED-DECLARED.md": declared,
    "PLANTED-DECLARED-TRUE.md": declared,
    "docs/ARCHITECTURE.md": `# Map\n\n\`\`\`text\nplanted/\n${drawn.join("\n")}\n\`\`\`\n`,
    "docs/BASELINE.md": "# Planted baseline\n\nThe root keeps `.gitignore`, `.gitattributes`, `.codespellignore` and `package-lock.json`, and `docs/../climbed/notes.md` stands behind a climb.\n",
    "docs/INVARIANTS.md": '# Planted ledger\n\n| Claim | Held by | Rung |\n| --- | --- | --- |\n| Planted claim. | `AGENTS.md` "Documentation index" | listed cases |\n',
    "docs/UPSTREAM.md": `${UPSTREAM_HEAD}Nothing open.\n`,
    "docs/decisions/0001-planted-adoption.md": record("Planted adoption", "The project is aligned to its style at 0123456789ab."),
    "docs/inherited/0001-planted-inherited.md": record("Planted inherited", "Planted inherited stands here."),
    "climbed/notes.md": "Planted.\n",
    "src/app/main.ts": "export const main = 1;\n",
    "tests/main.test.ts": "export const tested = 1;\n",
    ".github/workflows/ci.yml": `${WORKFLOW_HEAD}      - uses: actions/checkout@${PIN} # v7\n      - run: cd kept && make\n`,
    "kept/AGENTS.md": "# A kept project\n",
    "kept/scripts/audit-docs.mjs": "// Its own audit.\n",
  };
}

// What a run is told of the spelling pass where no speller is on the path.
const UNSPELLED = "the spelling advisory did not run: codespell is not on PATH; the workflow installs it with pipx, or install it yourself";

/** What a run over the clean project is to print, line for line: its advice, with the spelling pass's where the speller is on the path and the pass named as the one check not run where it is not, and the closing words with the project left to its own audit. */
function cleanSaid(spelled) {
  const advice = ["README.md:5: inflated vocabulary or weasel attribution, 'delve'; the verdict is review's"];
  if (spelled) advice.push("README.md:7: reciever ==> receiver; correct it, or name a real term of the domain in .codespellignore, one word per line"); // codespell:ignore reciever
  return [
    ...(spelled ? [] : ["1 check(s) did not run on this tree, each named with what it needs:", `  ${UNSPELLED}`]),
    `advisory, ${advice.length} item(s), decides nothing and gates nothing:`,
    ...advice.map((line) => `  ${line}`),
    "The tree agrees with its own conventions (kept/ not read, a project of its own under its own audit).",
  ];
}

/**
 * A copy of the audit over a made-up project that every check passes ends clean and prints, line for line, its
 * advice and the closing words with the project it left to that project's own audit, and names no check as not
 * run, since each has what it needs, so a path the ignore file holds raises nothing where a living document names
 * it, a folder is housed by a path that climbs to it, and a file declared generated, in either way the attribute
 * is written, raises nothing and is advised nothing whatever it carries; of three misspellings it advises of the
 * one a tracked file holds, and of neither the one the project's own list of terms names nor the one in a file git
 * does not track; run again where the path holds no speller, it names the spelling pass alone as not run and
 * advises of no spelling.
 */
function proveCleanProject() {
  const ready = (tree) => {
    fixtureGit(tree, "init", "-q", "-b", "main", ".");
    fixtureGit(tree, "config", "core.autocrlf", "false");
    fixtureGit(tree, "remote", "add", "origin", "planted-origin");
    // The folder the guide's ignored path stands under is on this disk, as it is on a desk that uses it.
    mkdirSync(join(tree, ".claude"));
    fixtureCommit(tree, daysAgo(0));
    writeFiles(tree, { "scripts/PLANTED-UNTRACKED.txt": "The reciever waits here.\n" }); // codespell:ignore reciever
  };
  // The second run's path holds git's own folder alone, where on most machines no speller stands.
  for (const path of [process.env.PATH ?? "", GIT_FOLDER]) {
    const spelled = spelledIn(fixtureEnv({ PATH: path }));
    const { status, lines, tail } = madeUp(cleanProject(), { ready, env: { PATH: path } });
    const due = cleanSaid(spelled);
    if (status !== 0 || JSON.stringify(lines) !== JSON.stringify(due)) {
      const strays = lines.filter((line) => !due.includes(line));
      wrong(`over a made-up project that every check passes, the run ended with status ${status} and said ${JSON.stringify(strays.length > 0 ? strays.slice(0, 3) : tail)} beyond what was due, and left unsaid ${JSON.stringify(due.filter((line) => !lines.includes(line)).slice(0, 3))}`);
    }
  }
}

// What a folder that holds nothing but the audit and a guide is told did not run, each line written out, so a need
// dropped from the audit's own list is missed here; where no speller is on the path the spelling pass's own line
// stands twelfth among them.
const BARE_UNRUN = [
  "the STATE check did not run: STATE.md is absent from this tree",
  "the upstream check did not run: docs/UPSTREAM.md is absent from this tree",
  "the invariants check did not run: docs/INVARIANTS.md is absent from this tree",
  "the disposition check did not run: docs/inherited is absent from this tree",
  "the template-copy check did not run: docs/inherited is absent from this tree",
  "the rooms check did not run: docs/ARCHITECTURE.md is absent from this tree",
  "the docs-zone checks did not run: docs is absent from this tree",
  "the record-link check did not run: docs is absent from this tree",
  "the action pin check did not run: .github/workflows is absent from this tree",
  "the approval check did not run: package-lock.json is absent from this tree",
  "the seams check did not run: tests is absent from this tree",
  "the stale-branch check did not run: no local branch named main",
  "the workflow did not run: this repository names no remote, so its landed-branches step, the one check beyond the gate's commands it carries, ran nowhere",
  "the version-story check did not run: package.json declares no engines.node floor",
];

/**
 * A copy of the audit over a folder that holds nothing else but a guide, in no repository, prints line for line
 * each check that had nothing to run on with what it needs, then the path the guide names, which git is not there
 * to call ignored, and the ignore file the folder lacks, with no word of advice and nothing on its error stream,
 * and ends with a failing status, which is all a workflow reads of a run. That run takes the path as it stands,
 * so the spelling pass meets a tree that tracks nothing. The same folder with its ignore file, run on git's folder
 * alone, ends the same way on the one finding left.
 */
function proveRedExit() {
  const guide = { "AGENTS.md": "# Planted\n\nNames `scripts/GHOST-PLANTED.md` in passing.\n" };
  const ghost = "AGENTS.md:3: names `scripts/GHOST-PLANTED.md`, which does not exist";
  const unkept = ".gitignore: a second working tree's directory is ignored before it is created; the Working trees section names .worktrees/ and .claude/worktrees/, missing .worktrees/, .claude/worktrees/";
  const folders = [
    [guide, { PATH: process.env.PATH ?? "" }, [ghost, unkept]],
    [{ ...guide, ".gitignore": ".worktrees/\n.claude/worktrees/\n" }, {}, [ghost]],
  ];
  for (const [files, env, findings] of folders) {
    const unrun = spelledIn(quietEnv(env)) ? BARE_UNRUN : [...BARE_UNRUN.slice(0, 11), UNSPELLED, ...BARE_UNRUN.slice(11)];
    const due = [`${unrun.length} check(s) did not run on this tree, each named with what it needs:`, ...unrun.map((line) => `  ${line}`), ...findings, `${findings.length} problem(s). The tree disagrees with its own conventions.`];
    const { status, lines, tail, stray } = madeUp(files, { env });
    if (status !== 1 || stray !== "" || JSON.stringify(lines) !== JSON.stringify(due)) {
      const strays = lines.filter((line) => !due.includes(line));
      wrong(`over a folder that holds nothing but the audit, a guide and ${findings.length === 1 ? "its ignore file" : "no ignore file"}, the run ended with status ${status} and said ${JSON.stringify(strays.length > 0 ? strays.slice(0, 3) : stray || tail)} beyond what was due, and left unsaid ${JSON.stringify(due.filter((line) => !lines.includes(line)).slice(0, 3))}`);
    }
  }
}

/**
 * What a manifest declares as its floor decides what a floor claim is held to: a floor written with a space after its
 * sign, with a minor version, with a letter where a minor version stands, or as the first of two bounds is read, and
 * a claim that is not it is named; a range that names no floor, a manifest with no engines and a project with no
 * manifest declare none, so no claim is judged there and the version story is named as a check not run. A lock that
 * lists no package is read without a fault beside a manifest that approves nothing and beside none.
 */
function proveDeclaredFloor() {
  const unread = "the version-story check did not run: package.json declares no engines.node floor";
  const manifest = (node) => ({ "package.json": `${JSON.stringify(node === null ? {} : { engines: { node } })}\n` });
  const claimed = (version) => ({ "README.md": `# Planted\n\nRequires Node ${version}+ here.\n` });
  const named = (version, floor) => `README.md: claims Node ${version}+ while engines declares ${floor}; the version story is one number`;
  const projects = {
    spaced: [{ ...manifest(">= 24"), ...claimed("20") }, [named("20", "24")]],
    minor: [{ ...manifest(">=24.1.0"), ...claimed("24") }, [named("24", "24.1.0")]],
    bounded: [{ ...manifest(">=24 <26"), ...claimed("26") }, [named("26", "24")]],
    met: [{ ...manifest(">=24"), ...claimed("24"), "package-lock.json": "{}\n" }, []],
    ranged: [{ ...manifest(">=24.x"), ...claimed("24") }, []],
    "lock-alone": [{ ...claimed("20"), "package-lock.json": "{}\n" }, [unread]],
    caret: [{ ...manifest("^24"), ...claimed("20") }, [unread]],
    floorless: [{ ...manifest(null), ...claimed("20") }, [unread]],
    manifestless: [claimed("20"), [unread]],
  };
  const said = batchSaid(Object.fromEntries(Object.entries(projects).map(([name, [files]]) => [name, files])));
  for (const [name, [, due]] of Object.entries(projects)) {
    const { findings = [], unrun = [] } = said[name] ?? {};
    const found = [...findings.filter((line) => line.startsWith("README.md")), ...unrun.filter((line) => line.includes("version-story"))];
    if (JSON.stringify(found) !== JSON.stringify(due)) wrong(`of the planted project ${name} the audit said ${JSON.stringify(found)} of its floor, where ${JSON.stringify(due)} was due`);
  }
}

/**
 * A living document naming a path beyond a symbolic link is judged by the link, in a repository of the proof's own
 * making: reported where the ignore file leaves the link out and passed where it covers it, the path absent behind
 * either link.
 */
function proveLinkedPath() {
  const elsewhere = mkdtempSync(join(tmpdir(), "planted-linked-"));
  let linked = true;
  const ready = (tree) => {
    fixtureGit(tree, "init", "-q", ".");
    try {
      for (const name of ["planted-covered-link", "planted-open-link"]) symlinkSync(elsewhere, join(tree, name), "dir");
    } catch {
      linked = false;
    }
  };
  try {
    const guide = "# Planted\n\nNames `planted-covered-link/absent.json` and `planted-open-link/absent.json` in passing.\n";
    const { lines } = madeUp({ "AGENTS.md": guide, ".gitignore": ".worktrees/\n.claude/worktrees/\nplanted-covered-link\n" }, { ready });
    if (!linked) {
      console.log("linked path proof skipped: this machine cannot create a symbolic link");
      return;
    }
    const named = saidOf(lines).findings.filter((line) => line.includes("-link/absent.json"));
    if (JSON.stringify(named) !== JSON.stringify(["AGENTS.md:3: names `planted-open-link/absent.json`, which does not exist"])) wrong(`of a path beyond a link the ignore file covers and one beyond a link it leaves out, the audit named ${JSON.stringify(named)}, where the second alone is due`);
  } finally {
    rmSync(elsewhere, { recursive: true, force: true });
  }
}

const baseline = findings();
if (baseline.length > 0) {
  console.log("the unplanted tree is not clean, so nothing can be proven until the audit passes:");
  for (const p of baseline.slice(0, 5)) console.log(`  ${p}`);
  process.exit(1);
}
// The proofs that cost least stand first, so a run asked for the first that fails finds it soon.
const unproven = runProofs([proveRefusalWords, proveKeptRefusal, proveProofCount, proveUnrunProofs, proveLandedChoice, proveRefusedBranch, proveNoRemoteReport, proveRefusedIndex, provePlantRoundTrip, proveSpellingRuns, proveAnchors, proveDocumentPoints, proveCapitals, proveSplicePoints, proveBranchEdges, proveLinkedPath, proveWorkflowNames, proveUnlandedAdvice, proveQueueAge, proveRedExit, provePlantedProject, proveCleanProject, proveTreePlants, proveDeclaredFloor, proveLedgerTable, proveRecordHistory, proveStateSchema, proveUpstreamSchema, proveAlignment], process.argv.includes("--first"));
// A proof this file defines and nothing runs proves nothing and says nothing, so each one is named here and
// counted with the rules that did not fire.
for (const name of unrunProofs(readFileSync(fileURLToPath(import.meta.url), "utf-8"))) wrong(`${name} is defined and nothing runs it; a proof stands on the selftest's list or is called by a proof that stands on it`);
process.exit(close(failures, unproven));
