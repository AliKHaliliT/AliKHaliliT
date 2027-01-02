/**
 * Audit the tree against its own documentation and token conventions.
 *
 * A living document rots when a sentence that was true at writing stops being true after
 * reality moves through a path that never touches the file. The mechanical kinds of rot are
 * checked here, along with the shapes the rulebook fixes: budgets, the index contract over the
 * whole docs zone, names, the STATE schema, the engine floor claims, the room every directory
 * and root file has in the map or the baseline, the immutability of records, and the
 * raw-palette ban the token system implies. Decision records are exempt from the freshness
 * rules because they describe the past, which does not rot; what is held about them is that
 * nobody rewrites the past.
 */

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, posix, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const LIVING = [
  "AGENTS.md",
  "README.md",
  "STATE.md",
  "docs/ARCHITECTURE.md",
  "docs/BASELINE.md",
  "docs/CONVENTIONS.md",
  "docs/INVARIANTS.md",
  "docs/LIVING.md",
  "docs/PROSE.md",
  "docs/RECORDS.md",
];

/** An entry older than this is expired and must be re-verified before anything relies on it. */
const HORIZON_DAYS = 90;
/**
 * In-flight work that has not moved in this long is either finished or stalled, and Now is
 * for neither; the shorter horizon is what makes the sweep mechanical where it can be.
 */
const NOW_HORIZON_DAYS = 30;
/** Now is for in-flight work only; past this many entries the section is accreting, not tracking. */
const NOW_CAP = 5;
/** A bounded document fails past this many words of prose, counted outside its tables and fenced blocks, because that is what a reader takes in whole; a register, the state file, the invariants ledger and a child's upstream file, grows by rows and is not measured, and README.md answers to the baseline's schema instead. */
const BUDGET_WORDS = 2000;
const UNBUDGETED = new Set(["README.md", "STATE.md", "docs/INVARIANTS.md", "docs/UPSTREAM.md"]);

/** The words of a document outside its tables and fenced blocks, the measure its budget is held to. */
function proseWords(text) {
  let words = 0;
  let fenced = false;
  for (const line of text.split("\n")) {
    if (line.startsWith("```")) {
      fenced = !fenced;
      continue;
    }
    if (fenced || line.startsWith("|")) continue;
    words += line.split(/\s+/).filter(Boolean).length;
  }
  return words;
}

const BACKTICK = /`([^`\n]+)`/g;
const LINK = /\[[^\]]*\]\(([^)\s]+)\)/g;
/**
 * An entry closes with its last-verified date, the one date the horizon reads and the one the age check strips to find
 * the entry's text in history, so an entry dated anywhere else would read a stale date or look new at every re-dating.
 */
const STATE_TEXT = /\s*\((\d{4}-\d{2}-\d{2})\)\s*$/;
/** The schema's four sections in their order, each with the one line it holds alone when it holds no entry. */
const STATE_SECTIONS = { Now: "- Nothing in flight.", Next: "- Nothing queued.", Deferred: "- Nothing deferred.", Blocked: "- Nothing blocked." };
const RECORD_NAME = /^\d{4}-[a-z0-9-]+\.md$/;
const DATED_RECORD_NAME = /^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.md$/;
// The numbered record folders: decisions/, this project's own, and inherited/, the template's own
// carried whole in a project built from it, keeping the template's numbers so the two sequences
// never meet. A template has no inherited folder.
const NUMBERED_RECORD_FOLDERS = ["decisions", "inherited"];
// The upstream file a project built from the template carries: one Open section, entries dated by
// heading with a kind, a pin, and four labeled parts, expiring on the same horizon as STATE.
const UPSTREAM_ENTRY = /^### (\d{4}-\d{2}-\d{2}) (.+)$/gm;
const UPSTREAM_KIND = /^Kind: (improvement|defect)$/m;
const UPSTREAM_PIN = /^Pin: ([0-9a-f]{7,40})$/m;
const UPSTREAM_PARTS = ["**What it is", "**How the work surfaced it", "**Records checked"];
const UPSTREAM_WHY = ["**Why it is believed better", "**What was worked around"];
const UPSTREAM_ALIGNED = /^Aligned to .+ at (?:`?(?<pin>[0-9a-f]{7,40})`?|the host's own commit)\.?$/m;
// The leaks a tool can decide in an entry written to leave the repository: a URL, a web host, an email,
// a drive path and an absolute path under the usual roots. A name is review's. An email's host ends in a
// label of letters, as every top-level domain does, so a package written with its version, a name joined
// to dotted numbers by an at sign, is not read as one.
const UPSTREAM_ADDRESS = /[a-z][a-z0-9+.-]*:\/\/|\bwww\.|[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}(?![A-Za-z0-9-])|(?<![A-Za-z0-9])[A-Za-z]:[\\/]|(?<![\w./-])\/(?:home|Users|root|mnt|media|Volumes|private|run|srv|opt|var|tmp|etc)\//;
// What wrote an entry is its writer's own affair, and a tool that signs for its user gives it away. A paragraph
// that opens as a signature does is one, whatever mark, rule or picture stands before the words. The same words
// inside a sentence, on a line a paragraph wraps onto or at the head of a list's item are the entry's own.
const UPSTREAM_SIGNATURE = /\n[ \t]*\n(?![ \t]*[-*+] )[\W_]*((?:generated|created|written|drafted|made|sent|posted|authored|powered) (?:by|with|using|from|via)\b|(?:co-authored|signed-off|assisted)-by:)/i;
const RAW_PALETTE =
  /\b(?:bg|text|border|ring|fill|stroke|from|via|to)-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-\d{2,3}\b/;
const FENCE = /```[^\n]*\n([\s\S]*?)```/g;
const TREE_FILE = /^[A-Za-z0-9_\-]+(?:\.[A-Za-z0-9_\-]+)+$/;
const SKIP_DIRS = new Set([".git", "node_modules", "__pycache__", "dist", "build", ".venv"]);
/**
 * Only a claim with the trailing plus is a floor claim; a bare version mention could be
 * talking about anything, and a check may never imply more than it decides.
 */
const FLOOR_CLAIM = /Node(?:\.js)? (\d+(?:\.\d+)?)\+/g;
/**
 * A record's changed lines are read from the diff by hunk: after a hunk header every line that
 * opens with a minus or a plus is a removed or an added line, whatever its content begins with,
 * so a bullet edited inside a record counts like any other line; the +++ and --- file headers
 * arrive before the first hunk and are never read as lines.
 */
// A record's changed lines are judged in pairs: a Status line may move, and a link target may
// move to one that resolves, because a path points at the present while the record's words
// describe the past.
const LINK_TARGET = /\]\(([^)\s]+)\)/g;
/**
 * This sentence dates the immutability rule's arrival in the tree's own history, so it is what
 * the check searches for, never a function's name, which a child's past may already carry.
 * Changing what the check covers changes this sentence, and the anchor moves forward with it.
 */
const IMMUTABILITY_SCOPE = "records held immutable on every line beyond their Status line and a link target repaired to resolve: every file below a subfolder of docs/";
// A queued, deferred, or blocked entry that stands unchanged for two horizons is a decision record
// trying to be born, and the file cannot show it, because a date is the entry's last-verified stamp
// rather than its birthday; so the age is read from history, from the first commit that carried the
// entry's text, and like every history-reading check this one binds from the arrival of its own
// scope sentence, counting no entry's age from before it.
const STATE_AGE_SCOPE = "entries of Next, Deferred, and Blocked held to two horizons of unchanged text";
// A record's filename stays within this many characters, because the folders it lives under are deep
// and a Windows clone has a path limit; like every history-reading check, the cap binds from the
// arrival of its own scope sentence, so a record added in a commit before that arrival is never
// judged. Before means an earlier commit, never an earlier date, because two commits on one day
// are ordered by the history and not by the calendar.
const RECORD_NAME_SCOPE = "record filenames held to seventy-two characters";
const NAME_CAP = 72;
// A link into a numbered record folder is a citation, and a citation carries the record's title
// in its paragraph, so the sentence stands without the click and cannot drift from what it cites.
const RECORD_LINK = /(?:decisions|inherited|claims)\/(\d{4})-[a-z0-9-]+\.md$/;
// A record the inherited folder gains at a re-alignment is cited by a record of the project's
// own, the re-alignment's, which says what the rule did to the tree; reading a record is not
// applying it, and a rule with no check reaches the tree only through the hand that says what it
// did with it. The check decides the citation and review decides its honesty. Like every
// history-reading check it binds from the arrival of its own scope sentence, and the folder's
// first arrival, the adoption, is exempt, because the adoption record stands for it whole.
const DISPOSITION_SCOPE = "records the inherited folder gained held to a citing record of the project's own";
const INHERITED_CITATION = /inherited\/(\d{4})-[a-z0-9-]+\.md/g;
// An arrow carried inside its style's repository is aligned at the host's own commit, its
// inherited folder moving with every landing under the family audit, so no re-alignment gains it
// a record and the disposition check does not apply there.
const HOST_OWN_COMMIT = "at the host's own commit";
// A tracked file carries at most this many em dashes, because the plague arrives as clusters and a
// cluster is countable; the count runs here rather than in the workflow alone, so a tree with no
// remote is held to it. A file holding a NUL byte is binary and is not read for it.
const EM_DASH_BUDGET = 2;
const EM_DASH = Buffer.from("\u2014", "utf-8");
// A record over the budget admits no edit that could bring it under, so the count over records binds
// from the arrival of its own scope sentence like every history-reading check, and a record born
// before that arrival is never judged; every other tracked file can be edited and is held whatever
// its age. The inherited folder is counted where it was written.
const EM_DASH_SCOPE = "records held to the em dash budget of two per file";
// The vocabulary the prose law bans, advised and never gated, because an honest domain term
// reads the same as a tell; the workflow's list, moved here so a tree with no remote hears it.
const VOCABULARY = /paradigm shift|game.changer|ever-evolving|cutting.edge|\bdelve|\btapestry\b|\bsupercharge|\btransformative\b|\bmultifaceted\b|\bmeticulous\b|\bparamount\b|\bembark\b|it.s worth noting|at the end of the day|in today.s world|let.s dive|going forward|a testament to|marks a pivotal|plays a vital role|experts agree|studies show|widely regarded as|\bTODO\b|\bFIXME\b|\bTBD\b|as an ai\b|as a language model|i hope this helps|certainly!/i;
// What the two advisories skip: the workflows, the prose law that lists the tells, and this
// script, which carries the list; a record is skipped by its depth under docs/.
const VOCABULARY_SKIP = [".github/", "docs/PROSE.md", "scripts/audit-docs.mjs", "scripts/audit-docs-selftest.mjs", "eslint.config.js"];
// A record cited by its number alone says nothing about whose sequence it belongs to, and in a project built from the style the same number names an inherited record and one of the project's own. A citation names its owner, the style's or this project's own, or stands inside a titled link, which the citation check holds; the files the vocabulary advisory skips are quoting ground here too.
const BARE_CITATION = /(?<!\[)(?<!'s )(?<!inherited )(?<!own )\b(?:decision|record)s? (0\d{3})\b/g;
// A line that names the same record with its owner clears a bare mention on that line, so a form kept byte for byte, a serialized string compared as written, keeps its bytes and the comment beside it answers.
const OWNED_CITATION = /(?:'s |inherited |own )(?:decision|record)s? (0\d{3})\b/g;
// The audits are skipped as quoting ground, because they carry the banned-word list the vocabulary advisory reads,
// and so is the lint configuration, which names the markers it refuses.
const CODESPELL_SKIP = ".git,node_modules,.hypothesis,__pycache__,dist,package-lock.json,*.svg,*.png,*.ico,*.woff,*.woff2,*.map,decisions,claims,reviews,inherited,mockServiceWorker.js,audit_docs.py,audit-docs.mjs,audit_inquiry.py";
// The spelling pass hands the tool the files git tracks by name, because a walk of the folder also reads
// whatever lies beside the tree, a saved log or a retained output, however large. One call takes paths up to
// this many characters, which stays under the shortest command line a system the family runs on allows.
const SPELLING_BATCH = 7000;
// The project's own terms, one word per line, beside the check and never recopied at re-alignment.
const IGNORE_FILE = ".codespellignore";
// The dictionaries codespell reads: its two defaults and the British spellings read as misspellings of the
// American ones, because one variety holds across a tree.
const CODESPELL_BUILTIN = "clear,rare,en-GB_to_en-US";
// A prose paragraph that names this many references or more is an enumeration wearing prose, a
// list or a table with its rows run together; measured over the family and over a project built
// from it, everything at this count was a schema stated as prose or a set of bindings, and
// everything argued sat well below it. Whether a given paragraph is one of those stays with
// review, so the count advises and never gates.
const DENSE_PARAGRAPH = 8;
const REFERENCE = /`[^`\n]+`|\[[^\]]*\]\([^)\s]+\)/g;
const NOT_PROSE = ["#", "- ", "* ", "|", ">"];

// A project kept inside this one, a folder below the root that carries a guide of its own, is governed by its
// own style and read by its own audit, so the checks that walk every tracked file stop at its folder. A guide
// with no audit beside it fails, because a file this audit leaves alone must be one another audit reads. The
// style's own folders hold documents and overlays and never a project, as the edition tool reads them.
const GUIDE = "AGENTS.md";
const NESTED_AUDITS = ["scripts/audit_docs.py", "scripts/audit-docs.mjs", "scripts/audit_inquiry.py"];
const STYLE_FOLDERS = ["docs/", "edition/"];

// Every answer git gives is remembered for the life of this process, which is the life of one
// run: a run changes nothing git reads, history, index, tree or refs, and the selftest plants
// between runs, each run a process of its own. So a question is asked once, the same arguments
// are answered from memory, and the input a batched question was given is part of its key.
const ANSWERS = new Map();

/** The remembered answer to a question, asked the first time only. */
function remembered(key, ask) {
  if (!ANSWERS.has(key)) ANSWERS.set(key, ask());
  return ANSWERS.get(key);
}

/** One git call against the repository this file lives in; empty when git says no, and asked once per run. */
function git(...args) {
  return remembered(args.join("\0"), () => {
    try {
      return execFileSync("git", args, { cwd: ROOT, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] });
    } catch {
      return "";
    }
  });
}

/** Every tracked path, posix and relative to the root, so untracked local clutter never fires a check. */
function trackedFiles() {
  return git("ls-files", "-z").split("\0").filter(Boolean);
}

/** The projects kept inside this one, each a folder below the root that carries a guide of its own, the outermost alone. */
function nestedRoots() {
  const guides = trackedFiles().filter((path) => path.endsWith(`/${GUIDE}`) && !STYLE_FOLDERS.some((folder) => path.startsWith(folder)));
  const roots = guides.map((path) => path.slice(0, -`/${GUIDE}`.length)).sort();
  return roots.filter((root) => !roots.some((other) => root.startsWith(`${other}/`)));
}

/** Every tracked path the prose checks read, the tree without the projects kept inside it, each of which its own audit reads. */
function ownFiles() {
  const nests = nestedRoots().map((root) => `${root}/`);
  return trackedFiles().filter((path) => !nests.some((nest) => path.startsWith(nest)));
}

/** Every name drawn in a document's tree diagrams, directories without their trailing slash. */
function drawnEntries(text) {
  const names = new Set();
  for (const fence of text.matchAll(FENCE)) {
    const block = fence[1];
    if (!block.includes("──")) continue;
    for (const raw of block.split("\n")) {
      const entry = raw.split("#")[0].replace(/[│├└─]/g, " ").trim().replace(/\/$/, "");
      if (entry) names.add(entry);
    }
  }
  return names;
}

/** Whether a backticked token is claiming to be a repository path. */
function looksLikePath(token) {
  if (!token.includes("/") || token.includes(" ")) return false;
  if (/[<>*{}$|\\="']/.test(token)) return false;
  if (token.includes("://") || /^(http|-|@)/.test(token)) return false;
  const first = token.replace(/^\.?\//, "").split("/")[0];
  return existsSync(resolve(ROOT, first));
}

// A file no tree holds, which git is asked about in place of a folder named with its slash. A path asked with
// its slash has nothing after the slash, and git takes a blank line of an ignore file that carries carriage
// returns for a pattern that matches exactly that, so in such a checkout every folder named with its slash
// read as ignored. A file in the folder has a name after the slash, which a blank line does not match, and a
// pattern that covers the folder covers the file in it. The name carries no dot, so a pattern for an extension
// leaves it alone.
const ASKED_FILE = "asked-of-the-ignore-file-and-never-written";

/**
 * Whether git ignores the path a token names, a folder named with its slash being judged by a file in it,
 * which a pattern for the folder covers and a blank line never does. An ignored path is by declaration not
 * part of the tree, so a living document naming one claims nothing the tree can be held to, whatever happens
 * to exist on the machine the audit runs on. A path git refuses to judge, one beyond a symbolic link, is
 * judged by the nearest ancestor git answers for, because the ignore file that covers the link covers
 * everything reached through it.
 */
function ignored(token) {
  let rel = token.replace(/^\.?\//, "");
  while (rel) {
    const asked = rel.endsWith("/") ? `${rel}${ASKED_FILE}` : rel;
    const status = spawnSync("git", ["check-ignore", "-q", "--", asked], { cwd: ROOT }).status;
    if (status === 0 || status === 1) return status === 0;
    rel = rel.replace(/\/+$/, "").split("/").slice(0, -1).join("/");
  }
  return false;
}

function lineOf(text, index) {
  return text.slice(0, index).split("\n").length;
}

/** Every prose paragraph with the line it starts on; fences, headings, list items, table rows, and quotes are not prose. */
function proseParagraphs(text) {
  const paragraphs = [];
  let buffer = [];
  let start = 0;
  let inFence = false;
  text.split("\n").forEach((line, index) => {
    if (line.startsWith("```")) {
      inFence = !inFence;
      return;
    }
    const trimmed = line.trimStart();
    if (inFence || !line.trim() || NOT_PROSE.some((mark) => trimmed.startsWith(mark)) || /^\s*\d+\.\s/.test(line)) {
      if (buffer.length > 0) paragraphs.push([start, buffer.join(" ")]);
      buffer = [];
      return;
    }
    if (buffer.length === 0) start = index + 1;
    buffer.push(line.trim());
  });
  if (buffer.length > 0) paragraphs.push([start, buffer.join(" ")]);
  return paragraphs;
}

/** A prose paragraph naming eight or more references is advised to become a list or a table; the facts stay, the shape changes. */
function adviseDenseParagraphs(rel, text) {
  for (const [line, paragraph] of proseParagraphs(text)) {
    const count = [...paragraph.matchAll(REFERENCE)].length;
    if (count >= DENSE_PARAGRAPH) {
      advice.push(`${rel}:${line}: this paragraph names ${count} references; a list or a table shows them, a paragraph argues, and every fact it holds survives the move`);
    }
  }
}

/** The title a record's heading states, after its number, or null where the heading is not in the form. */
function recordTitle(record) {
  const first = readFileSync(record, "utf-8").split("\n")[0].trim();
  if (!first.startsWith("# ") || !first.includes(". ")) return null;
  return first.slice(first.indexOf(". ") + 2).trim();
}

/** Every link to a record carries the record's title in the same paragraph, so the sentence stands without the click. */
function checkRecordCitations(rel, doc, text) {
  for (const paragraph of text.split(/\n\s*\n/)) {
    for (const match of paragraph.matchAll(LINK)) {
      const target = match[1].split("#")[0];
      const record = resolve(dirname(doc), target);
      if (!RECORD_LINK.test(target) || !existsSync(record)) continue;
      const title = recordTitle(record);
      if (title === null || paragraph.includes(title)) continue;
      const number = record.split(/[\\/]/).pop().slice(0, 4);
      problems.push(`${rel}:${lineOf(text, text.indexOf(match[0]))}: cites ${number} without its title; a citation carries the number and the title, ${title}`);
    }
  }
}

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) yield* walk(full);
    else yield full;
  }
}

/** Every file basename in the tree, for verifying names drawn in tree diagrams. */
function* walkAll(dir) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) yield* walkAll(full);
    else yield full;
  }
}

const problems = [];
const advice = [];
const today = new Date();
// Whole days from a date to today, counted by the calendar and not by the clock, because a machine that keeps
// daylight saving has a day of twenty-three hours and one of twenty-five each year, and a count of elapsed
// hours turns a day an hour late or early there.
const daysSince = (date) => (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())) / 86_400_000;
const basenames = new Set();
for (const file of walkAll(ROOT)) basenames.add(file.split(/[\\/]/).pop());

// Every flat document under docs/ that the list of living documents does not name is a living document all the
// same, enumerated so that one added there is held without being listed.
const UNLISTED = existsSync(resolve(ROOT, "docs"))
  ? readdirSync(resolve(ROOT, "docs"))
      .filter((entry) => entry.endsWith(".md") && statSync(resolve(ROOT, "docs", entry)).isFile() && !LIVING.includes(`docs/${entry}`))
      .sort()
      .map((entry) => `docs/${entry}`)
  : [];

for (const rel of [...LIVING, ...UNLISTED]) {
  const doc = resolve(ROOT, rel);
  if (!existsSync(doc)) continue;
  const text = readFileSync(doc, "utf-8");

  if (!UNBUDGETED.has(rel)) {
    const words = proseWords(text);
    if (words > BUDGET_WORDS) {
      problems.push(`${rel}: ${words} words of prose against the ${BUDGET_WORDS}-word budget; split by fission`);
    }
  }

  for (const match of text.matchAll(BACKTICK)) {
    const token = match[1].trim();
    const target = resolve(ROOT, token.replace(/^\.?\//, "").replace(/\/$/, ""));
    if (looksLikePath(token) && !existsSync(target) && !ignored(token)) {
      problems.push(`${rel}:${lineOf(text, match.index)}: names \`${token}\`, which does not exist`);
    }
  }

  // Links inside inline code spans are schema examples, not claims; blank the spans
  // with same-length padding so reported line numbers stay true.
  const prose = text.replace(BACKTICK, (m) => " ".repeat(m.length));
  for (const match of prose.matchAll(LINK)) {
    const target = match[1];
    if (/^(https?:\/\/|#|mailto:)/.test(target)) continue;
    const resolved = resolve(dirname(doc), target.split("#")[0]);
    if (!existsSync(resolved)) {
      problems.push(`${rel}:${lineOf(prose, match.index)}: links to ${target}, which does not resolve`);
    }
  }

  for (const fence of text.matchAll(FENCE)) {
    const block = fence[1];
    if (!block.includes("──")) continue;
    const blockLine = lineOf(text, fence.index);
    block.split("\n").forEach((raw, offset) => {
      const entry = raw.split("#")[0].replace(/[│├└─]/g, " ").trim().replace(/\/$/, "");
      if (entry && TREE_FILE.test(entry) && !basenames.has(entry)) {
        problems.push(`${rel}:${blockLine + offset + 1}: the tree names ${entry}, which exists nowhere in this repository`);
      }
    });
  }

  checkRecordCitations(rel, doc, text);
  adviseDenseParagraphs(rel, text);
}

// The first commit whose diff of the path carries the needle, or null.
function firstCommit(needle, path) {
  return git("log", "--reverse", "--format=%H", "-S", needle, "--", path).split(/\s+/).filter(Boolean)[0] ?? null;
}

// The committer date of one commit.
function commitDate(commit) {
  return new Date(`${git("show", "-s", "--format=%cs", commit).trim()}T00:00:00`);
}

// Whether the first commit is a proper ancestor of the second, which is what before means in a history.
function isBefore(commit, other) {
  return Boolean(other) && commit !== other && git("rev-list", other).split("\n").includes(commit);
}

// How long a queued entry has stood unchanged, counted from the binding commit or the entry's
// own, whichever is later.
function standingDays(raw, binding) {
  const born = firstCommit(raw.replace(STATE_TEXT, "").trim(), "STATE.md");
  const start = born === null ? null : commitDate(isBefore(born, binding) ? binding : born);
  return start === null ? 0 : daysSince(start);
}

/** Each section's lines with their numbers, every line above the sections but the title reported where it stands. */
function stateSections(text) {
  const held = new Map();
  let section = null;
  let titled = false;
  text.split("\n").forEach((raw, offset) => {
    if (!raw.trim()) return;
    if (raw.startsWith("## ")) {
      section = raw.slice(3).trim();
      if (!held.has(section)) held.set(section, []);
    } else if (section !== null) {
      held.get(section).push([offset + 1, raw]);
    } else if (raw.startsWith("# ") && !titled) {
      titled = true;
    } else {
      problems.push(`STATE.md:${offset + 1}: stands above the sections, where the schema holds the title alone`);
    }
  });
  return held;
}

/** One line of a section, an entry closed by its date or the section's empty line standing alone. */
function checkStateLine(section, [lineNo, raw], alone) {
  const empty = STATE_SECTIONS[section];
  if (raw === empty) {
    if (!alone) problems.push(`STATE.md:${lineNo}: says ${empty} beside other lines in ${section}`);
  } else if (!raw.startsWith("- ")) {
    problems.push(`STATE.md:${lineNo}: is not an entry; a section holds one-line entries or its empty line alone`);
  } else if (!STATE_TEXT.test(raw)) {
    problems.push(`STATE.md:${lineNo}: entry does not end with its last-verified date`);
  }
}

/** Every section of the schema holds entries closed by their dates, or its empty line alone. */
function checkStateLines(held) {
  for (const [section, empty] of Object.entries(STATE_SECTIONS)) {
    const lines = held.get(section);
    if (lines === undefined) continue;
    if (lines.length === 0) problems.push(`STATE.md: ${section} holds neither an entry nor its empty line, ${empty}`);
    for (const line of lines) checkStateLine(section, line, lines.length === 1);
  }
}

/** Every entry is within its section's horizon, and no queued entry has stood for two of them. */
function checkStateEntries(held) {
  const binding = firstCommit(STATE_AGE_SCOPE, "scripts/audit-docs.mjs");
  for (const [section, lines] of held) {
    const horizon = section === "Now" ? NOW_HORIZON_DAYS : HORIZON_DAYS;
    for (const [lineNo, raw] of lines) {
      const stamp = raw.match(STATE_TEXT);
      if (!stamp) continue;
      const age = daysSince(new Date(`${stamp[1]}T00:00:00`));
      if (age > horizon) {
        problems.push(
          `STATE.md:${lineNo}: entry last verified ${stamp[1]}, ${age} days ago against the ` +
            `${horizon}-day horizon of ${section}; re-verify it against reality, then re-date or remove it`,
        );
      }
      if (section === "Now" || binding === null) continue;
      const standing = standingDays(raw, binding);
      if (standing > HORIZON_DAYS * 2) {
        problems.push(
          `STATE.md:${lineNo}: entry has stood unchanged in ${section} for ${standing} days, two horizons; ` +
            "promote it to Now, write it as a decision record, or drop it",
        );
      }
    }
  }
}

const statePath = resolve(ROOT, "STATE.md");
if (existsSync(statePath)) {
  const text = readFileSync(statePath, "utf-8").replace(/\r\n/g, "\n");
  // A heading with no name after its marks is a section all the same, one the schema does not hold.
  const sections = [...text.matchAll(/^## (.*)$/gm)].map((m) => m[1]);
  if (sections.join(",") !== Object.keys(STATE_SECTIONS).join(",")) {
    problems.push(`STATE.md: sections are [${sections.join(", ")}], not the four the schema fixes`);
  }
  const held = stateSections(text);
  checkStateLines(held);
  checkStateEntries(held);
  const now = held.get("Now") ?? [];
  if (now.length > NOW_CAP) {
    problems.push(`STATE.md: Now holds ${now.length} entries against the cap of ${NOW_CAP}; sweep finished work into git's memory`);
  }
}

/** The documentation index table alone, because registration means a row there. */
function indexRows(agents) {
  if (!agents.includes("## Documentation index")) return "";
  return agents.split("## Documentation index").slice(1).join("## Documentation index").split("\n## ")[0];
}

const docsDir = resolve(ROOT, "docs");
if (existsSync(docsDir)) {
  const agents = existsSync(resolve(ROOT, "AGENTS.md")) ? readFileSync(resolve(ROOT, "AGENTS.md"), "utf-8") : "";
  const rows = indexRows(agents);
  for (const entry of readdirSync(docsDir)) {
    const full = join(docsDir, entry);
    if (!statSync(full).isFile() || !entry.endsWith(".md")) continue;
    if (!rows.includes(`(docs/${entry})`)) {
      problems.push(`docs/${entry}: not registered in the AGENTS.md index`);
    }
    if (entry.replace(/-/g, "").replace(/\.md$/, "") !== entry.replace(/-/g, "").replace(/\.md$/, "").toUpperCase()) {
      problems.push(`docs/${entry}: organic documents are UPPERCASE markdown`);
    }
  }
  for (const folderName of NUMBERED_RECORD_FOLDERS) {
    const records = join(docsDir, folderName);
    if (!existsSync(records)) continue;
    // Numbers are unique within a folder and never compared across the two, which is the point
    // of the split; a duplicate in the inherited folder means the copy is no longer the
    // template's folder.
    const advice = folderName === "decisions" ? "renumber the newer record" : "recopy the folder whole from the template";
    const numbers = new Map();
    for (const entry of readdirSync(records)) {
      if (!entry.endsWith(".md")) continue;
      if (!RECORD_NAME.test(entry)) {
        problems.push(`docs/${folderName}/${entry}: records are named NNNN-short-kebab-title.md`);
        continue;
      }
      const num = entry.slice(0, 4);
      if (numbers.has(num)) {
        problems.push(`docs/${folderName}/: ${numbers.get(num)} and ${entry} share the number ${num}; ${advice}`);
      }
      numbers.set(num, entry);
    }
  }
  // Below the top level, docs/ holds record folders only: the numbered folders above, and dated
  // folders such as briefings or progress reports, each registered by its own row. A living
  // document belongs at the top as a flat UPPERCASE file, where the naming and budget rules can
  // see it, so anything else below a subfolder fails.
  for (const path of trackedFiles()) {
    if (!path.startsWith("docs/") || path.startsWith("docs/decisions/")) continue;
    if (path.split("/").length === 2) {
      if (!path.endsWith(".md")) {
        problems.push(`${path}: docs/ holds markdown documents only; assets live where the baseline sends them`);
      }
      continue;
    }
    const folder = path.split("/").slice(0, 2).join("/");
    if (!indexRows(agents).includes(`(${folder}/)`)) {
      problems.push(`${path}: ${folder}/ has no row in the AGENTS.md index; a subfolder of docs/ is a registered record folder or it does not exist`);
    }
    if (folder !== "docs/inherited" && !DATED_RECORD_NAME.test(path.split("/").pop())) {
      problems.push(
        `${path}: a file below a docs/ subfolder is a dated record named YYYY-MM-DD-short-kebab-title.md; ` +
          `a living document is a flat UPPERCASE file at the top of docs/`,
      );
    }
  }
}

// The commit an upstream file is aligned to, empty where its line names none, as an arrow aligned at its host's own commit does.
function alignedPin(text) {
  return UPSTREAM_ALIGNED.exec(text)?.groups?.pin ?? "";
}

// Whether two abbreviations can name one commit, the shorter being the start of the longer, as an empty one is of any.
function sameCommit(one, other) {
  return one.startsWith(other) || other.startsWith(one);
}

// This sentence dates the alignment rule's arrival in the tree's own history, as the scopes above date theirs, so a
// project is held from the commit that brought it the rule and never for a day before it.
const ALIGNMENT_SCOPE = "an alignment held to a record of the project's own, to the horizon and to the files the style carries verbatim";
// The entry of the state file's Deferred section that postpones a re-alignment, which names the commit and gives a reason.
const POSTPONED = /^- Re-alignment past `?(?<pin>[0-9a-f]{7,40})`? is postponed, because \w/;
// A row of the guide's index that marks its document as one the style carries verbatim, and what else a project
// carries so, the audit with its selftest, the edition tool, the save tool and the folder of the style's records.
const FROZEN_ROW = /^\| \[[^\]]+\]\((?<path>[^)]+)\) \|.*Frozen; do not edit\./gm;
const FROZEN_TOOLS = ["scripts/audit-docs.mjs", "scripts/audit-docs-selftest.mjs", "scripts/cut-edition.mjs", "scripts/save-work.mjs", "docs/inherited"];
// The words of the findings, which the proof of the rule reads back.
const UNRECORDED = "no record under docs/decisions/ names that commit; an adoption or a re-alignment is written as a record of the project's own that names the commit it aligned to";
const DRIFTED = "a file the style carries verbatim changes only when the project re-aligns";
const REALIGNING = "a re-alignment names its new template commit on the first line of docs/UPSTREAM.md in the same change, so if this change is a re-alignment, name the commit there, and if it is not,";
const CARRY = "carry it as an open entry in docs/UPSTREAM.md that names the file, until a re-alignment resolves it";
const OVERDUE = "re-align to the template, or postpone in writing with an entry under Deferred in STATE.md that opens";
const ANSWERED = "a postponement names the commit the project is aligned to, so delete the entry where a re-alignment has answered it, or name the aligned commit in it";
const UPSTREAMLESS = "missing, while this project's last commit carries the style's records under docs/inherited/; a project built from a style keeps its upstream file, whose first line names the commit it is aligned to, so put the file back with git checkout <commit> -- docs/UPSTREAM.md, where <commit> is the newest that git log --diff-filter=AM -- docs/UPSTREAM.md lists";

// The commit in which the aligned commit first stood on the upstream file's aligned line, whatever its spelling there, or null while no commit holds it.
function alignedSince(pin) {
  return git("log", "--reverse", "--format=%H", "-G", `^Aligned to .* at \`*${pin.slice(0, 7)}`, "--", "docs/UPSTREAM.md").split(/\s+/).filter(Boolean)[0] ?? null;
}

// The commit an alignment is held from, the one that brought the aligned commit or the one that brought this rule, whichever is later, or null while history holds one of them not yet.
function alignmentBase(pin) {
  const born = pin ? alignedSince(pin) : null;
  const binding = firstCommit(ALIGNMENT_SCOPE, "scripts/audit-docs.mjs");
  if (born === null || binding === null) return null;
  return isBefore(born, binding) ? binding : born;
}

// Whether a state file's Deferred section postpones the re-alignment past a commit, in the form the rule gives and with a reason.
function postpones(text, pin) {
  let section = "";
  for (const raw of text.split(/\r?\n/)) {
    if (raw.startsWith("## ")) section = raw.slice(3).trim();
    else if (section === "Deferred" && sameCommit(POSTPONED.exec(raw)?.groups.pin ?? "no commit", pin)) return true;
  }
  return false;
}

// A record of the project's own names the commit the project is aligned to, so no alignment is made or moved without one.
function checkAlignmentRecord(pin) {
  const decisions = join(ROOT, "docs", "decisions");
  const records = existsSync(decisions) ? readdirSync(decisions).filter((name) => name.endsWith(".md")) : [];
  if (!records.some((name) => readFileSync(join(decisions, name), "utf-8").includes(pin.slice(0, 7)))) problems.push(`docs/UPSTREAM.md: aligned at ${pin}, and ${UNRECORDED}`);
}

// The files the style carries verbatim stand as the alignment left them, each document the guide's index marked frozen at that commit, beside the audit, its selftest, the edition tool, the save tool and the inherited folder, but for a change an open entry of the upstream file names, which is how a project carries a repair its template has not landed.
function checkAlignmentFreeze(base) {
  const frozen = [...git("show", `${base}:./${GUIDE}`).matchAll(FROZEN_ROW)].map((row) => row.groups.path);
  const carried = readFileSync(join(ROOT, "docs", "UPSTREAM.md"), "utf-8").split("## Open").slice(1).join("## Open");
  const held = `this project's commit ${base.slice(0, 12)}, from which its alignment is held; ${DRIFTED}, and ${REALIGNING}`;
  for (const row of git("diff", "--relative", "--no-renames", "--name-status", base, "--", ...frozen, ...FROZEN_TOOLS).split("\n")) {
    const [status, path] = row.split("\t");
    if (!path || carried.includes(path)) continue;
    if (status === "A") problems.push(`${path}: was not there at ${held} remove the file, or ${CARRY}`);
    else problems.push(`${path}: differs from what it was at ${held} put the file back with git checkout ${base.slice(0, 12)} -- ${path}, or ${CARRY}`);
  }
}

// Past the horizon a project re-aligns, or its state file postpones the re-alignment in writing; the age is read from history, where no hand can re-date it.
function checkAlignmentAge(pin, base) {
  const statePath = join(ROOT, "STATE.md");
  const age = daysSince(commitDate(base));
  if (age <= HORIZON_DAYS || (existsSync(statePath) && postpones(readFileSync(statePath, "utf-8"), pin))) return;
  problems.push(`docs/UPSTREAM.md: aligned at ${pin} for ${age} days, past the ${HORIZON_DAYS}-day horizon; ${OVERDUE} "- Re-alignment past \`${pin}\` is postponed, because" and goes on to the reason, closing with the date as every entry does`);
}

// Each line of a state file that postpones a re-alignment past another commit than the aligned one, by its number and the commit it names.
function stalePostponements(text, pin) {
  return text.split(/\r?\n/).map((raw, index) => [index + 1, POSTPONED.exec(raw)?.groups.pin]).filter(([, named]) => named !== undefined && !sameCommit(named, pin));
}

// A postponement names the commit the project is aligned to, so one a re-alignment has answered does not outlive it.
function checkAlignmentPostponed(pin) {
  const statePath = join(ROOT, "STATE.md");
  if (!existsSync(statePath)) return;
  for (const [number, named] of stalePostponements(readFileSync(statePath, "utf-8"), pin)) problems.push(`STATE.md:${number}: postpones the re-alignment past ${named}, and the project is aligned at ${pin}; ${ANSWERED}`);
}

// A project whose last commit carries its style's records carries the upstream file too, so no hold on its alignment is dropped by deleting the file that states it.
function checkUpstreamKept() {
  if (!existsSync(join(ROOT, "docs", "UPSTREAM.md")) && git("ls-tree", "-r", "--name-only", "HEAD", "--", "docs/inherited").trim()) problems.push(`docs/UPSTREAM.md: ${UPSTREAMLESS}`);
}

// An aligned project is held to its alignment from the commit that made it, by a record of its own that names the commit, by the files the style carries verbatim standing as that commit left them, by the horizon, and by a postponement that names no other commit.
function checkAlignment(pin) {
  const base = alignmentBase(pin);
  if (base === null) return;
  checkAlignmentRecord(pin);
  checkAlignmentFreeze(base);
  checkAlignmentAge(pin, base);
  checkAlignmentPostponed(pin);
}

// What an upstream entry gives away that a tool can decide, an address in its title or its text and a paragraph that opens by saying what wrote it.
function entryLeaks(title, chunk) {
  const leaks = [];
  const hit = UPSTREAM_ADDRESS.exec(`${title}\n${chunk}`);
  if (hit) leaks.push(`carries ${JSON.stringify(hit[0])}, an address, a URL, an email or an absolute path; an entry names none, because it is written to leave the repository`);
  const signed = UPSTREAM_SIGNATURE.exec(chunk);
  if (signed) leaks.push(`opens a paragraph with ${JSON.stringify(signed[1])}, which says what wrote it; an entry says nothing of that, because whoever helps the style owes it no account of how they work`);
  return leaks;
}

// The upstream file's schema and horizon, where a project carries one.
function checkUpstream() {
  const path = join(ROOT, "docs", "UPSTREAM.md");
  if (!existsSync(path)) return;
  const text = readFileSync(path, "utf-8");
  if (!UPSTREAM_ALIGNED.test(text)) {
    problems.push("docs/UPSTREAM.md: no Aligned line naming the template and the commit the project is aligned to");
  }
  if (!text.includes("## Open")) {
    problems.push("docs/UPSTREAM.md: no ## Open section");
    return;
  }
  const body = text.split("## Open").slice(1).join("## Open");
  const entries = [...body.matchAll(UPSTREAM_ENTRY)];
  if (entries.length === 0 && !body.includes("Nothing open.")) {
    problems.push("docs/UPSTREAM.md: Open holds entries or the words Nothing open.");
  }
  if (entries.length > 0 && body.includes("Nothing open.")) {
    problems.push("docs/UPSTREAM.md: says Nothing open. beside open entries");
  }
  const filePin = alignedPin(text);
  checkAlignment(filePin);
  entries.forEach((entry, index) => {
    const end = index + 1 < entries.length ? entries[index + 1].index : body.length;
    const chunk = body.slice(entry.index + entry[0].length, end);
    const label = `docs/UPSTREAM.md: entry ${entry[1]} ${entry[2].slice(0, 40)}`;
    if (!UPSTREAM_KIND.test(chunk)) problems.push(`${label}: no Kind line reading improvement or defect`);
    const pinned = UPSTREAM_PIN.exec(chunk);
    if (!pinned) {
      problems.push(`${label}: no Pin line naming the template commit`);
    } else if (!sameCommit(pinned[1], filePin)) {
      problems.push(
        `${label}: pinned at ${pinned[1]} while the file is aligned at ${filePin}; delete the entry if the template now carries ` +
          `or refuses it, or re-verify it against ${filePin} and set its Pin line to that commit`,
      );
    }
    for (const part of UPSTREAM_PARTS) {
      if (!chunk.includes(part)) problems.push(`${label}: part ${part}** missing`);
    }
    if (!UPSTREAM_WHY.some((why) => chunk.includes(why))) {
      problems.push(`${label}: neither Why it is believed better nor What was worked around`);
    }
    for (const leak of entryLeaks(entry[2], chunk)) problems.push(`${label}: ${leak}`);
    const age = daysSince(new Date(`${entry[1]}T00:00:00`));
    if (age > HORIZON_DAYS) {
      problems.push(
        `${label}: past the ${HORIZON_DAYS}-day horizon; re-verify against the template and re-date, ` +
          "or make it the project's own decision and delete it",
      );
    }
  });
}

// The commit that first added each tracked file under the prefix, from one walk of history.
function addedCommits(prefix) {
  const commits = new Map();
  let current = null;
  // Names in the log are relative to the repository top, while this audit may run from a folder
  // below it, so the folder prefix is stripped before the names are compared.
  const topPrefix = git("rev-parse", "--show-prefix").trim();
  for (const line of git("log", "--reverse", "--no-renames", "--diff-filter=A", "--format=@@%H", "--name-only", "--", prefix).split("\n")) {
    if (line.startsWith("@@")) current = line.slice(2).trim();
    else if (line && current !== null) {
      const name = line.startsWith(topPrefix) ? line.slice(topPrefix.length) : line;
      if (!commits.has(name)) commits.set(name, current);
    }
  }
  return commits;
}

// Records written after the cap arrived keep their filenames within it; carried folders are exempt.
function checkRecordNames() {
  const docsRoot = join(ROOT, "docs");
  if (!existsSync(docsRoot)) return;
  const arrival = firstCommit(RECORD_NAME_SCOPE, "scripts/audit-docs.mjs");
  const added = addedCommits("docs");
  for (const full of walkAll(docsRoot)) {
    if (!full.endsWith(".md")) continue;
    const rel = relative(ROOT, full).split(/[\\/]/).join("/");
    if (rel.split("/").length < 3 || rel.startsWith("docs/inherited/")) continue;
    const name = rel.split("/").pop();
    if (name.length <= NAME_CAP) continue;
    const born = added.get(rel);
    const judged = born === undefined || (arrival !== null && !isBefore(born, arrival));
    if (judged) {
      problems.push(`${rel}: filename is ${name.length} characters, the cap is ${NAME_CAP}; a title is short, and the folders above it are not`);
    }
  }
}

checkRecordNames();
checkUpstreamKept();
checkUpstream();

// Whether the upstream file aligns this tree at the host's own commit, as an arrow carried inside
// its style's repository is.
function alignedAtHost() {
  const upstream = join(ROOT, "docs", "UPSTREAM.md");
  return existsSync(upstream) && readFileSync(upstream, "utf-8").includes(HOST_OWN_COMMIT);
}

// The numbers of every inherited record a record of the project's own cites by a link.
function citedInheritedNumbers() {
  const cited = new Set();
  const decisions = join(ROOT, "docs", "decisions");
  for (const name of existsSync(decisions) ? readdirSync(decisions) : []) {
    if (!name.endsWith(".md")) continue;
    for (const match of readFileSync(join(decisions, name), "utf-8").matchAll(INHERITED_CITATION)) cited.add(match[1]);
  }
  return cited;
}

// Whether an inherited record is judged under this rule: not part of the folder's first arrival,
// and either not committed yet or born in the commit that brought the scope sentence or after it.
function gainedUnderRule(name, added, adoption, arrival) {
  const born = added.get(`docs/inherited/${name}`);
  if (born === adoption) return false;
  if (born === undefined) return true;
  return arrival !== null && !isBefore(born, arrival);
}

// Every record the inherited folder gained after adoption is cited by a record of the project's own.
function checkDispositions() {
  const inherited = join(ROOT, "docs", "inherited");
  if (!existsSync(inherited) || alignedAtHost() || !git("ls-tree", "-r", "--name-only", "HEAD", "--", "docs/inherited").trim()) return;
  const cited = citedInheritedNumbers();
  const uncited = readdirSync(inherited).filter((name) => RECORD_NAME.test(name) && !cited.has(name.slice(0, 4))).sort();
  if (uncited.length === 0) return;
  const arrival = firstCommit(DISPOSITION_SCOPE, "scripts/audit-docs.mjs");
  const added = addedCommits("docs/inherited");
  const adoption = git("log", "--reverse", "--format=%H", "--diff-filter=A", "--", "docs/inherited").split(/\s+/).filter(Boolean)[0];
  for (const name of uncited) {
    if (!gainedUnderRule(name, added, adoption, arrival)) continue;
    problems.push(`docs/inherited/${name}: gained by a re-alignment and cited by no record of this project's own; the re-alignment's record names each record the folder gained with what it bound and what changed, or that it bound nothing and why`);
  }
}
checkDispositions();

// A record's text beyond its heading and its Status line, the two lines a copy under another number changes.
function recordBody(text) {
  const lines = text.replace(/\r\n/g, "\n").trim().split("\n");
  return lines.slice(1).filter((line) => !line.startsWith("Status: ")).join("\n").trim();
}

// No record of the project's own is an inherited record's body under another number.
function checkTemplateCopies() {
  const inherited = join(ROOT, "docs", "inherited");
  const decisions = join(ROOT, "docs", "decisions");
  if (!existsSync(inherited) || !existsSync(decisions)) return;
  const bodies = new Map();
  for (const name of readdirSync(inherited)) {
    if (name.endsWith(".md")) bodies.set(recordBody(readFileSync(join(inherited, name), "utf-8")), name);
  }
  for (const name of readdirSync(decisions).sort()) {
    if (!name.endsWith(".md")) continue;
    const twin = bodies.get(recordBody(readFileSync(join(decisions, name), "utf-8")));
    if (twin !== undefined) {
      problems.push(`docs/decisions/${name}: is the template's record docs/inherited/${twin} under this project's number; docs/decisions/ holds the project's own decisions and nothing else, so delete it, the inherited folder carries it`);
    }
  }
}
checkTemplateCopies();

// The invariants ledger's header row, the words a rung may be, and the shape of a holder: a tracked path
// in backticks with an optional quoted needle the file must contain, or the word review, which pairs only
// with the review rung. Every review row is advised on every run, so a claim nothing decides cannot hide
// behind a green; whether a row is honest stays with review.
const INVARIANTS_HEADER = "| Claim | Held by | Rung |";
const RUNGS = ["impossible", "generated cases", "listed cases", "advised", "review"];
const HOLDER = /^`([^`]+)`(?: "([^"]+)")?$/;

// Every row of the ledger's table after its header, as the line number and its cells, or null without the header.
function invariantRows(text) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const start = lines.indexOf(INVARIANTS_HEADER);
  if (start === -1) return null;
  const rows = [];
  for (let index = start + 2; index < lines.length && lines[index].startsWith("|"); index += 1) {
    rows.push([index + 1, lines[index].trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim())]);
  }
  return rows;
}

// A holder is a tracked path that contains its needle, where one is given.
function checkHolder(where, holder, tracked) {
  const match = HOLDER.exec(holder);
  if (match === null) problems.push(`${where}: a holder is a tracked path in backticks, with a quoted needle where the file holds more than one thing, or the word review`);
  else if (!tracked.has(match[1])) problems.push(`${where}: holder ${match[1]} is not a tracked file`);
  else if (match[2] !== undefined && !readFileSync(join(ROOT, match[1]), "utf-8").includes(match[2])) problems.push(`${where}: holder ${match[1]} does not contain '${match[2]}'`);
}

// One row holds three cells, a rung from the list, review paired with review, and a holder in the tree.
function checkInvariantRow(where, cells, tracked) {
  if (cells.length !== 3 || cells.some((cell) => !cell)) {
    problems.push(`${where}: a row is a claim, a holder, and a rung, three cells and none empty`);
    return;
  }
  const [claim, holder, rung] = cells;
  if (!RUNGS.includes(rung)) problems.push(`${where}: rung '${rung}' is not one of ${RUNGS.join(", ")}`);
  if (holder === "review") {
    advice.push(`${where}: held by review alone, so nothing decides it; ${claim}`);
    if (rung !== "review") problems.push(`${where}: a holder of review pairs only with the rung review`);
    return;
  }
  if (rung === "review") problems.push(`${where}: the rung review pairs only with a holder of review`);
  checkHolder(where, holder, tracked);
}

// Every row of the invariants ledger names a holder in the tree and a rung from the list, and every review row is advised.
function checkInvariants() {
  const ledger = join(ROOT, "docs", "INVARIANTS.md");
  if (!existsSync(ledger)) return;
  const rows = invariantRows(readFileSync(ledger, "utf-8"));
  if (rows === null) {
    problems.push(`docs/INVARIANTS.md: no table under the header ${INVARIANTS_HEADER}`);
    return;
  }
  const tracked = new Set(trackedFiles());
  for (const [line, cells] of rows) checkInvariantRow(`docs/INVARIANTS.md:${line}`, cells, tracked);
}
checkInvariants();

// Whether a tracked path is a record, a file below a subfolder of docs/, which immutability keeps from being edited.
function isRecord(rel) {
  return rel.startsWith("docs/") && rel.split("/").length > 2;
}

// Whether a file's count is judged, which every editable file's is and a record's only when born in
// the commit that brought the scope or after it.
function judgedForDashes(rel, born, arrival) {
  if (!isRecord(rel)) return true;
  return born === undefined || (arrival !== null && !isBefore(born, arrival));
}

// How many em dashes a file's bytes carry, or zero for a binary.
function emDashCount(bytes) {
  if (bytes.includes(0)) return 0;
  let count = 0;
  for (let at = bytes.indexOf(EM_DASH); at !== -1; at = bytes.indexOf(EM_DASH, at + EM_DASH.length)) count += 1;
  return count;
}

// Every tracked text file stays within the em dash budget, a record from the rule's arrival on, since a
// record admits no edit that could bring it under; the inherited folder is counted where it was written.
// Every tracked path the attributes file declares linguist-generated, written by a machine and kept as it was
// written, so the prose law does not read it.
function declaredGenerated() {
  const tracked = trackedFiles();
  const declared = new Set();
  if (tracked.length === 0) return declared;
  const out = remembered(`check-attr\0${tracked.join("\0")}`, () => {
    try {
      return execFileSync("git", ["check-attr", "linguist-generated", "-z", "--stdin"], { cwd: ROOT, encoding: "utf-8", input: tracked.join("\0"), stdio: ["pipe", "pipe", "ignore"] });
    } catch {
      return "";
    }
  });
  if (out === "") return declared;
  const fields = out.split("\0");
  for (let i = 0; i + 2 < fields.length; i += 3) if (fields[i + 2] === "set" || fields[i + 2] === "true") declared.add(fields[i]);
  return declared;
}

function checkEmDashes() {
  const over = [];
  const declared = declaredGenerated();
  for (const rel of ownFiles()) {
    const path = join(ROOT, rel);
    if (rel.startsWith("docs/inherited/") || declared.has(rel) || !existsSync(path) || statSync(path).isDirectory()) continue;
    const count = emDashCount(readFileSync(path));
    if (count > EM_DASH_BUDGET) over.push([rel, count]);
  }
  if (over.length === 0) return;
  const arrival = firstCommit(EM_DASH_SCOPE, "scripts/audit-docs.mjs");
  const added = addedCommits("docs");
  for (const [rel, count] of over) {
    if (judgedForDashes(rel, added.get(rel), arrival)) problems.push(`${rel} carries ${count} em dashes; the budget is ${EM_DASH_BUDGET} per file, and a file a machine wrote and the tree keeps as written is declared linguist-generated in .gitattributes`);
  }
}
checkEmDashes();

// Characters that change how text reads without being seen, the bidirectional controls, the zero-width
// spaces and joiners, the invisible operators and the byte-order mark; a tracked text file carries none,
// because what a reader cannot see still changes what a compiler, a reviewer or a model reads.
const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/;
function checkInvisible() {
  const declared = declaredGenerated();
  for (const rel of ownFiles()) {
    const path = join(ROOT, rel);
    if (rel.startsWith("docs/inherited/") || declared.has(rel) || !existsSync(path) || statSync(path).isDirectory()) continue;
    const bytes = readFileSync(path);
    if (bytes.includes(0)) continue;
    const text = bytes.toString("utf-8");
    const hit = INVISIBLE.exec(text);
    if (hit) problems.push(`${rel}:${lineOf(text, hit.index)}: carries U+${hit[0].codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}, an invisible character; a tracked file carries nothing a reader cannot see`);
  }
}
checkInvisible();

// A tracked text file is UTF-8, because every check reads a file's text as UTF-8 and a byte outside it reaches each
// reader as something its writer never wrote; a generated file is kept as written. The words are the finding's own.
const FOREIGN_BYTE = "holds a byte that is no UTF-8; a tracked text file is UTF-8, so save the file again as UTF-8, or declare it linguist-generated in .gitattributes where a machine wrote it and the tree keeps it as written";

/** The line of the first byte outside UTF-8 in a file's bytes, or zero when every byte is UTF-8. */
function foreignLine(bytes) {
  const again = Buffer.from(bytes.toString("utf-8"), "utf-8");
  if (again.equals(bytes)) return 0;
  let at = 0;
  while (at < bytes.length && bytes[at] === again[at]) at += 1;
  return bytes.subarray(0, at).filter((byte) => byte === 10).length + 1;
}

function checkEncoding() {
  const declared = declaredGenerated();
  for (const rel of ownFiles()) {
    const path = join(ROOT, rel);
    if (rel.startsWith("docs/inherited/") || declared.has(rel) || !existsSync(path) || statSync(path).isDirectory()) continue;
    const bytes = readFileSync(path);
    if (bytes.includes(0)) continue;
    const line = foreignLine(bytes);
    if (line > 0) problems.push(`${rel}:${line}: ${FOREIGN_BYTE}`);
  }
}
checkEncoding();

/** Each file or folder that meets another once capitals are put aside, by the one it meets; nothing below such a folder is named beside it. */
function capitalTwins(paths) {
  const held = new Map();
  const twins = new Map();
  for (const path of paths) {
    let name = "";
    for (const part of path.split("/")) {
      name = name === "" ? part : `${name}/${part}`;
      const first = held.get(name.toLowerCase()) ?? name;
      held.set(name.toLowerCase(), first);
      if (first !== name) {
        twins.set(name, first);
        break;
      }
    }
  }
  return twins;
}

// What an import leaves off a module's name. A folder is a module too where it holds an index, and a suite is none, since nothing imports it.
const MODULE_ENDING = /(?:\.d)?\.[cm]?[jt]sx?$/;

/** The name a tracked file is imported by, without the ending an import leaves off, a folder's where it is the folder's index, or the empty string. */
function moduleName(path) {
  const name = path.replace(MODULE_ENDING, "");
  return name === path || name.endsWith(".test") ? "" : name.replace(/\/index$/, "");
}

/** Each module that meets another once endings and capitals are put aside, as its file and the file it meets. */
function moduleTwins(paths) {
  const held = new Map();
  return paths.filter(moduleName).flatMap((path) => {
    const name = moduleName(path);
    const key = name.toLowerCase();
    const first = held.get(key) ?? { name, path };
    held.set(key, first);
    return first.name === name ? [] : [[path, first.path]];
  });
}

// No two tracked names differ in capitals alone, and no two modules of a folder do once the endings an import leaves
// off are put aside, because Linux, where the workflow runs, keeps them apart and Windows and macOS do not.
function checkCapitals() {
  const paths = ownFiles();
  const twins = capitalTwins(paths);
  for (const [twin, first] of twins) problems.push(`${twin}: ${first} differs from it in capitals alone, and Windows and macOS take the two for one; rename one of them`);
  const named = (path) => [...twins.keys()].some((twin) => path === twin || path.startsWith(`${twin}/`));
  for (const [twin, first] of moduleTwins(paths)) {
    if (!named(twin)) problems.push(`${twin}: ${first} is the same module once capitals are put aside, and Windows and macOS import one for the other; rename one of them`);
  }
}
checkCapitals();

// Every relative link in a record of the project's own resolves; the inherited folder is checked where it was written.
function checkRecordLinks() {
  const docsRoot = join(ROOT, "docs");
  if (!existsSync(docsRoot)) return;
  for (const full of walkAll(docsRoot)) {
    const rel = relative(ROOT, full).split(/[\\/]/).join("/");
    if (!rel.endsWith(".md") || rel.split("/").length < 3 || rel.startsWith("docs/inherited/")) continue;
    const prose = readFileSync(full, "utf-8").replace(BACKTICK, (m) => " ".repeat(m.length));
    for (const match of prose.matchAll(LINK)) {
      const target = match[1];
      if (/^(https?:\/\/|#|mailto:)/.test(target)) continue;
      if (!existsSync(resolve(dirname(full), target.split("#")[0]))) {
        problems.push(`${rel}:${lineOf(prose, match.index)}: links to ${target}, which does not resolve`);
      }
    }
  }
}
checkRecordLinks();

// Whether a tracked file is read for the vocabulary: not a workflow, the rulebook, this script, a record, a declared generated file, or a binary.
function readForVocabulary(rel, declared) {
  if (declared.has(rel) || VOCABULARY_SKIP.some((skip) => rel.startsWith(skip))) return false;
  if (rel.startsWith("docs/") && rel.split("/").length > 2) return false;
  const path = join(ROOT, rel);
  return existsSync(path) && !statSync(path).isDirectory();
}

// The prose law's banned vocabulary in living prose and code, advised because an honest term reads like a tell; a declared generated file is a machine's words and is left alone.
function adviseVocabulary() {
  const declared = new Set(declaredGenerated());
  for (const rel of ownFiles().filter((rel) => readForVocabulary(rel, declared))) {
    const bytes = readFileSync(join(ROOT, rel));
    if (bytes.includes(0)) continue;
    bytes.toString("utf-8").split("\n").forEach((line, index) => {
      const hit = line.match(VOCABULARY);
      if (hit) advice.push(`${rel}:${index + 1}: inflated vocabulary or weasel attribution, '${hit[0]}'; the verdict is review's`);
    });
  }
}

// No living document or tracked configuration cites a record by its number alone; a declared generated file is left alone.
function checkBareCitations() {
  const declared = new Set(declaredGenerated());
  for (const rel of ownFiles().filter((rel) => readForVocabulary(rel, declared))) {
    const bytes = readFileSync(join(ROOT, rel));
    if (bytes.includes(0)) continue;
    bytes.toString("utf-8").split("\n").forEach((line, index) => {
      const owned = new Set([...line.matchAll(OWNED_CITATION)].map((match) => match[1]));
      for (const hit of line.matchAll(BARE_CITATION)) {
        if (!owned.has(hit[1])) problems.push(`${rel}:${index + 1}: cites record ${hit[1]} by bare number; name whose record it is, the style's or this project's own, and its title`);
      }
    });
  }
}

const SPLICE = /(?:^|(?<=[.!?] )|(?<=\*\* ))([^.!?:*]{0,400}?): (?=[a-z])/g;

// The ref a record counts as landed against: main, or the remote's main where the checkout has no local one.
function landingBase() {
  for (const ref of ["main", "origin/main"]) if (git("rev-parse", "--verify", "--quiet", ref).trim()) return ref;
  return null;
}

// Records of the project's own that main does not hold yet: new or changed in the working tree, or in commits main lacks.
function unlandedRecords() {
  const prefix = git("rev-parse", "--show-prefix").trim();
  const paths = new Set([...git("diff", "--name-only", "--relative", "HEAD").split("\n"), ...git("ls-files", "--others", "--exclude-standard").split("\n")]);
  const base = landingBase();
  if (base !== null) {
    for (const top of git("log", "--name-only", "--format=", `${base}..HEAD`).split("\n")) if (top.startsWith(prefix)) paths.add(top.slice(prefix.length));
  }
  return [...paths].filter((p) => p && isRecord(p) && !p.startsWith("docs/inherited/") && existsSync(join(ROOT, p))).sort();
}

// The prose of a record as blocks of numbered lines, a block ending at a blank line, a heading, a table row, a fence or a list marker.
function proseBlocks(text) {
  const blocks = [];
  let fence = false;
  text.split(/\r?\n/).forEach((line, index) => {
    if (line.startsWith("```")) fence = !fence;
    else if (fence || !line.trim() || /^(#|\||Status:|Date:)/.test(line)) blocks.push([]);
    else if (/^[-*] /.test(line) || blocks.length === 0) blocks.push([[index + 1, line]]);
    else blocks[blocks.length - 1].push([index + 1, line]);
  });
  return blocks.filter((block) => block.length > 0);
}

// Each colon in a record's prose that closes a clause of three words or more and opens a lowercase one, with the
// colon's line and its clause. A block's lines are joined before matching, because a wrapped line can carry the
// colon while the line above carries the clause, and a rule that read one line at a time passed exactly that shape.
// A list marker is not a word, so the marker the block splitter starts a block at is dropped before the clause is
// counted, and a two-word label behind it stays a label.
function spliceCandidates(text) {
  const found = [];
  for (const block of proseBlocks(text)) {
    const starts = [];
    let joined = "";
    for (const [, line] of block) {
      starts.push(joined.length);
      joined += `${(/^[-*] /.test(line) ? line.slice(2) : line).replace(BACKTICK, " ")} `;
    }
    for (const match of joined.matchAll(SPLICE)) {
      if (match[1].trim().split(/\s+/).length < 3) continue;
      const colon = match.index + match[0].length - 2;
      const at = starts.reduce((best, start, i) => (start <= colon ? i : best), 0);
      found.push([block[at][0], match[1].trim().slice(-40)]);
    }
  }
  return found;
}

// A colon opening a lowercase clause in a record main does not hold yet, advised and never gated. A list colon
// and a spliced one look alike to a machine, so the verdict is the writer's, and the advisory falls silent
// once the record has landed, because a defect found in a merged record stays.
function adviseSplices() {
  for (const rel of unlandedRecords()) {
    for (const [line, clause] of spliceCandidates(readFileSync(join(ROOT, rel), "utf-8"))) {
      advice.push(`${rel}:${line}: the colon after '${clause}' opens a lowercase clause; a list, a quote or a label keeps its colon, and a spliced clause becomes two sentences`);
    }
  }
}

// Whether codespell is on the path; the spelling advisory runs only where it is and is named as not run elsewhere.
function codespellPresent() {
  return spawnSync("codespell", ["--version"], { encoding: "utf-8" }).status === 0;
}

// Whether a name matches an entry of the skip list, a bare name or a pattern whose star stands for any run of characters.
function skipped(name) {
  return CODESPELL_SKIP.split(",").some((glob) => new RegExp(`^${glob.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`).test(name));
}

// The tracked paths the spelling pass reads, in git's order: a file that stands in the tree, no part of its path
// hidden or named in the skip list, since the tool applies both rules on a walk and neither to a file it is handed.
function spellingPaths(tracked) {
  return [...tracked].filter((rel) => statSync(join(ROOT, rel), { throwIfNoEntry: false })?.isFile() && !rel.split("/").some((part) => part.startsWith(".") || skipped(part)));
}

// The paths in their order, cut into runs whose names together stay within the limit, a path longer than the
// limit standing alone.
function spellingBatches(paths, limit) {
  const batches = [];
  let size = 0;
  for (const rel of paths) {
    if (batches.length === 0 || size + rel.length + 1 > limit) {
      batches.push([]);
      size = 0;
    }
    batches[batches.length - 1].push(rel);
    size += rel.length + 1;
  }
  return batches;
}

// Misspellings in the files git tracks and no other, advised where codespell is installed; the tool is handed
// those files by name, a bounded run at a time, so nothing beside the tree is read. The pass spawns a process for
// each run of paths, so it runs once per audit command, and the selftest proves it by the audit's own output
// and by what a stand-in for the tool is handed.
function adviseSpelling() {
  if (!codespellPresent()) return;
  const ownTerms = existsSync(join(ROOT, IGNORE_FILE)) ? ["--ignore-words", IGNORE_FILE] : [];
  const tracked = new Set(ownFiles());
  for (const rel of declaredGenerated()) tracked.delete(rel);
  for (const batch of spellingBatches(spellingPaths(tracked), SPELLING_BATCH)) {
    const done = spawnSync("codespell", ["--builtin", CODESPELL_BUILTIN, ...ownTerms, ...batch], { cwd: ROOT, encoding: "utf-8" });
    for (const line of `${done.stdout}`.split("\n")) {
      if (line.trim()) advice.push(`${line.trim()}; correct it, or name a real term of the domain in ${IGNORE_FILE}, one word per line`);
    }
  }
}
// A workflow's comment, from a number sign at the line's start or after a space to the line's end, which names
// nothing a runner reads, and the words of the finding for a folder no workflow names.
const WORKFLOW_COMMENT = /(?:^|\s)#.*$/;
const UNNAMED = "no workflow at the repository's root names this folder by its whole path outside a comment";

/** The text of every workflow in the folder at a repository's top, the one place a hosted runner reads them, in name order. */
function workflowTexts(top) {
  const folder = join(top, ".github", "workflows");
  if (!existsSync(folder) || !statSync(folder).isDirectory()) return [];
  return readdirSync(folder)
    .filter((name) => /\.ya?ml$/.test(name) && statSync(join(folder, name)).isFile())
    .sort()
    .map((name) => readFileSync(join(folder, name), "utf-8"));
}

/** Whether a workflow names a folder outside a comment, as a whole path and never as a piece of a longer name. */
function namesFolder(workflow, folder) {
  const named = new RegExp(`(?<![\\w.-])${folder.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w.-])`);
  return workflow.split(/\r?\n/).some((line) => named.test(line.replace(WORKFLOW_COMMENT, "")));
}

/** The folders no workflow at the repository's top names, each a project whose gate then runs nowhere. */
function unnamedFolders(folders) {
  const top = git("rev-parse", "--show-toplevel").trim();
  const workflows = folders.length > 0 && top ? workflowTexts(top) : [];
  return folders.filter((folder) => !workflows.some((workflow) => namesFolder(workflow, folder)));
}

// Every project kept inside this one carries a docs audit of its own and is named by a workflow of the repository, so its files are read and its gate runs somewhere.
function checkNested() {
  const tracked = new Set(trackedFiles());
  for (const root of unnamedFolders(nestedRoots())) problems.push(`${root}/: ${UNNAMED}, so the gate of the project kept in it runs nowhere; add steps to a workflow at the repository's root that run its guide's commands in this folder`);
  for (const root of nestedRoots()) {
    if (!NESTED_AUDITS.some((audit) => tracked.has(`${root}/${audit}`))) problems.push(`${root}/: carries a guide of its own and no docs audit, so no audit reads it; adopt a style in the folder, whose audit comes with it, or remove the guide, which returns the folder to this project`);
  }
}
// A suite replaces a collaborator only at a declared seam, by a hand-written fake, so nothing tracked under tests/
// mocks a module. The check stood in the workflow, which runs only where the tree is a repository's root and the
// repository names a remote, and stands here so every run of the gate's Docs command holds it.
const SEAMS = /vi\.mock\(/;
function checkSeams() {
  for (const rel of ownFiles().filter((path) => path.startsWith("tests/"))) {
    const path = join(ROOT, rel);
    if (!existsSync(path) || statSync(path).isDirectory()) continue;
    const bytes = readFileSync(path);
    if (bytes.includes(0)) continue;
    bytes.toString("utf-8").split("\n").forEach((line, index) => {
      const hit = SEAMS.exec(line);
      if (hit) problems.push(`${rel}:${index + 1}: patches a module with '${hit[0]}'; module mocking is banned, so substitute only at a declared seam`);
    });
  }
}
adviseVocabulary();
checkBareCitations();
checkNested();
checkSeams();
adviseSplices();
adviseSpelling();

// The ignore file names every directory a second working tree may occupy, because a tree created
// inside the repository is a nested checkout that a careless add records as an embedded repository.
const WORKING_TREE_DIRS = [".worktrees/", ".claude/worktrees/"];
function checkIgnoredWorkingTrees() {
  const ignore = join(ROOT, ".gitignore");
  const lines = existsSync(ignore) ? readFileSync(ignore, "utf-8").split(/\r?\n/).map((line) => line.trim()) : [];
  const missing = WORKING_TREE_DIRS.filter((directory) => !lines.includes(directory));
  if (missing.length > 0) {
    problems.push(`.gitignore: a second working tree's directory is ignored before it is created; the Working trees section names ${WORKING_TREE_DIRS.join(" and ")}, missing ${missing.join(", ")}`);
  }
}

checkIgnoredWorkingTrees();

// An action a workflow uses from another repository names the commit it runs, forty hex characters, with its
// version in the comment beside it, because a tag is a name that moves. A local action, a path beginning with ./,
// and a container image, docker://, name no ref in another repository.
const USES_LINE = /^\s*-?\s*uses:\s*['"]?([^'"\s]+)['"]?(.*)$/;
const PINNED_USES = /^[^@]+@[0-9a-f]{40}$/;
const VERSION_COMMENT = /^\s+#\s*v?\d/;

// Every workflow file in the tree's .github/workflows folder, in name order.
/** Where a tree keeps workflows: its own, and the one its editions carry to the public, which runs there under the same law. */
const WORKFLOW_FOLDERS = [".github/workflows", "edition/overlay/.github/workflows"];

function workflowFiles() {
  return WORKFLOW_FOLDERS.map((name) => join(ROOT, name))
    .filter((folder) => existsSync(folder) && statSync(folder).isDirectory())
    .flatMap((folder) => readdirSync(folder).filter((name) => /\.ya?ml$/.test(name) && statSync(join(folder, name)).isFile()).sort().map((name) => join(folder, name)));
}

// Every action a workflow uses from another repository is pinned to a commit, with its version named beside it.
function checkActionPins() {
  for (const path of workflowFiles()) {
    const rel = relative(ROOT, path).split("\\").join("/");
    readFileSync(path, "utf-8").split(/\r?\n/).forEach((line, index) => {
      const match = USES_LINE.exec(line);
      if (!match || match[1].startsWith("./") || match[1].startsWith("docker://")) return;
      const [, reference, tail] = match;
      if (!PINNED_USES.test(reference)) {
        problems.push(`${rel}:${index + 1}: ${reference} is pinned by a name that can move; an action from another repository names the commit it runs, forty hex characters, with its version in a comment beside it`);
      } else if (!VERSION_COMMENT.test(tail)) {
        problems.push(`${rel}:${index + 1}: ${reference} names its commit and not its version; the comment beside the pin says which release the commit is`);
      }
    });
  }
}

checkActionPins();

// Whether the tree has a local branch named main, which the stale-branch check reads against.
function localMain() {
  return git("rev-parse", "--verify", "--quiet", "refs/heads/main").trim() !== "";
}

// No local branch beside main and the ones checked out is already merged into main, or a landed branch outlives its landing.
function checkStaleBranches() {
  if (!localMain()) return;
  for (const line of git("for-each-ref", "--format=%(refname:short)%09%(worktreepath)", "refs/heads/").split("\n")) {
    const [name, worktree] = line.split("\t");
    if (!name || name === "main" || worktree) continue;
    if (git("rev-list", "--count", `main..${name}`).trim() === "0") {
      problems.push(`branch ${name} is already merged into main and still exists; a landed branch is deleted in the push that moves main, and a local one goes with it`);
    }
  }
}
checkStaleBranches();

// Every tracked directory at the root and one level below src/, and every root file, has a room
// in the map or the baseline; that is the depth the form draws, and deeper structure is the
// layer rule's own. A directory is housed when its name is drawn in the map's tree, or the
// baseline names it.
const archPath = resolve(ROOT, "docs/ARCHITECTURE.md");
if (existsSync(archPath)) {
  const named = drawnEntries(readFileSync(archPath, "utf-8"));
  const baselinePath = resolve(ROOT, "docs/BASELINE.md");
  if (existsSync(baselinePath)) {
    for (const match of readFileSync(baselinePath, "utf-8").matchAll(BACKTICK)) {
      for (const segment of match[1].replace(/^\.\//, "").split("/")) if (segment) named.add(segment);
    }
  }
  const directories = new Set();
  const files = new Set();
  for (const path of trackedFiles()) {
    const parts = path.split("/");
    if (parts.length === 1) {
      files.add(parts[0]);
      continue;
    }
    directories.add(parts[0]);
    if (parts[0] === "src" && parts.length > 2) directories.add(parts.slice(0, 2).join("/"));
  }
  for (const directory of [...directories].sort()) {
    if (!named.has(directory.split("/").pop())) {
      problems.push(`${directory}/: exists in the tree but has no room in docs/ARCHITECTURE.md or the baseline; draw it or fold it`);
    }
  }
  for (const name of [...files].sort()) {
    if (["AGENTS.md", "README.md", "STATE.md", "LICENSE"].includes(name) || named.has(name)) continue;
    problems.push(`${name}: sits at the root but neither the map nor the baseline names it; give it a room or remove it`);
  }
}

// A record changes only on its Status line or at a link target that resolves, in the working tree
// and in every commit since this
// scope arrived. The rule binds from the commit that brought its current scope sentence into
// the tree, found in git's own history, so an adopting project is held from its adoption
// forward, never re-litigates a past it did not write under the rule, and is never caught by
// a widened scope reaching behind its own arrival. A shallow clone cannot show that history,
// so it fails rather than quietly checking less.
// Every subfolder of docs/ is a record folder, so the diff is read over docs/ and only files
// below a subfolder count; the flat living documents at the top change freely.
// The record a diff header names, or nothing when the file is a flat living document at the top of docs/. Every
// diff read here is asked over this tree's own docs folder, so what stands after that folder's place in the
// repository is the path below it, and a folder above it whose name ends alike is never taken for it.
function recordOf(header) {
  const path = header.slice(6);
  const home = `${git("rev-parse", "--show-prefix").trim()}docs/`;
  return path.slice(home.length).includes("/") ? path : "";
}

// Every hunk that changes a record, as the record's path with its removed and its added lines, a
// list marker counting like any first character.
function recordHunks(diff) {
  const hunks = [];
  let current = "";
  let hunk = null;
  for (const line of diff.split("\n")) {
    if (line.startsWith("diff --")) hunk = null;
    else if (line.startsWith("+++ b/")) current = recordOf(line);
    else if (line.startsWith("@@")) {
      hunk = current ? { record: current, minus: [], plus: [] } : null;
      if (hunk !== null) hunks.push(hunk);
    } else if (hunk !== null) pushChanged(hunk, line);
  }
  return hunks.filter((h) => h.minus.length + h.plus.length > 0);
}

// A line inside a hunk that opens with a minus or a plus is a removed or an added line of the record.
function pushChanged(hunk, line) {
  if (line.startsWith("-")) hunk.minus.push(line.slice(1));
  else if (line.startsWith("+")) hunk.plus.push(line.slice(1));
}

// Whether a link target written in the record resolves, in the working tree or in the commit named by where.
function targetResolves(where, record, target) {
  const path = posix.normalize(posix.join(posix.dirname(record), target.split("#")[0]));
  if (where === "the working tree") return existsSync(join(git("rev-parse", "--show-toplevel").trim(), path));
  return git("ls-tree", "--full-tree", where, "--", path).trim() !== "";
}

// A changed line is legal when only its Status moved, or only its link targets moved and each new target resolves.
function legalPair(where, record, oldLine, newLine) {
  if (oldLine.startsWith("Status: ") && newLine.startsWith("Status: ")) return true;
  if (oldLine.replace(LINK_TARGET, "]()") !== newLine.replace(LINK_TARGET, "]()")) return false;
  return [...newLine.matchAll(LINK_TARGET)].every((match) => targetResolves(where, record, match[1]));
}

// Every record the diff changes beyond its Status line or a link target that resolves, reported once each.
function flagIllegalEdits(where, diff) {
  const flagged = new Set();
  for (const { record, minus, plus } of recordHunks(diff)) {
    const legal = minus.length === plus.length && minus.every((oldLine, i) => legalPair(where, record, oldLine, plus[i]));
    if (!legal && !flagged.has(record)) {
      flagged.add(record);
      problems.push(`${record}: edited beyond its Status line in ${where}; a record is immutable, so supersede it instead, or repair a link target to one that resolves`);
    }
  }
}

if (existsSync(resolve(ROOT, "docs"))) {
  if (git("rev-parse", "--is-shallow-repository").trim() === "true") {
    problems.push("the clone is shallow, so record history cannot be checked; fetch the full history");
  } else {
    const arrivals = git("log", "--reverse", "--format=%H", "-S", IMMUTABILITY_SCOPE, "--", "scripts/audit-docs.mjs").split(/\s+/).filter(Boolean);
    const diffs = [["the working tree", git("diff", "HEAD", "--unified=0", "--diff-filter=M", "--", "docs")]];
    if (arrivals.length > 0) {
      diffs.push([arrivals[0].slice(0, 12), git("show", arrivals[0], "--format=", "--unified=0", "-M", "--diff-filter=M", "--", "docs")]);
      // One walk prints every later commit's patch behind its own marker line, instead of one
      // process per commit, so the cost stays flat as the history grows; a merge shows what its
      // resolution changed, as show does.
      const log = git("log", "-p", "--cc", "--format=%x01%H", "--unified=0", "-M", "--diff-filter=M", `${arrivals[0]}..HEAD`, "--", "docs");
      for (const chunk of log.split("\x01").slice(1)) {
        const newline = chunk.indexOf("\n");
        const sha = newline === -1 ? chunk : chunk.slice(0, newline);
        diffs.push([sha.trim().slice(0, 12), newline === -1 ? "" : chunk.slice(newline + 1)]);
      }
    }
    for (const [where, diff] of diffs) {
      flagIllegalEdits(where, diff);
    }
  }
}

const srcDir = resolve(ROOT, "src");
if (existsSync(srcDir)) {
  for (const file of walk(srcDir)) {
    if (!/\.(ts|tsx)$/.test(file)) continue;
    const text = readFileSync(file, "utf-8");
    let offset = 0;
    for (const line of text.split("\n")) {
      const match = line.match(RAW_PALETTE);
      if (match) {
        const rel = file.slice(ROOT.length + 1).replace(/\\/g, "/");
        problems.push(`${rel}:${lineOf(text, offset)}: raw palette class "${match[0]}"; colors come from the token utilities`);
      }
      offset += line.length + 1;
    }
  }
}

const pkg = join(ROOT, "package.json");
if (existsSync(pkg)) {
  const floor = JSON.parse(readFileSync(pkg, "utf-8")).engines?.node?.match(/>=\s*(\d+(?:\.\d+)*)/)?.[1];
  if (floor) {
    for (const rel of [...LIVING, ...UNLISTED]) {
      const path = join(ROOT, rel);
      if (!existsSync(path)) continue;
      const text = readFileSync(path, "utf-8");
      for (const match of text.matchAll(FLOOR_CLAIM)) {
        if (match[1] !== floor) {
          problems.push(`${rel}: claims Node ${match[1]}+ while engines declares ${floor}; the version story is one number`);
        }
      }
    }
  }
}

// Every install script the manifest approves names a package the lock installs, at the version the lock installs
// where the approval names one, because an approval written for a version the lock has moved past approves nothing
// and the install script of the version that replaced it runs unapproved. A script the list never decided is npm's
// own warning to give, since which packages carry one depends on the system that installs them.
function lockedPackages(lock) {
  const names = new Set();
  const versions = new Set();
  for (const [path, entry] of Object.entries(JSON.parse(readFileSync(lock, "utf-8")).packages ?? {})) {
    const at = path.lastIndexOf("node_modules/");
    if (at === -1) continue;
    const name = path.slice(at + "node_modules/".length);
    names.add(name);
    versions.add(`${name}@${entry.version}`);
  }
  return { names, versions };
}

function checkApprovedScripts() {
  const lock = join(ROOT, "package-lock.json");
  if (!existsSync(pkg) || !existsSync(lock)) return;
  const { names, versions } = lockedPackages(lock);
  for (const approval of Object.keys(JSON.parse(readFileSync(pkg, "utf-8")).allowScripts ?? {})) {
    const split = approval.lastIndexOf("@");
    if (split <= 0 ? names.has(approval) : versions.has(approval)) continue;
    const what = split <= 0 ? approval : `${approval.slice(0, split)} at ${approval.slice(split + 1)}`;
    problems.push(`package.json: allowScripts approves ${what}, which package-lock.json does not install; approve the version the lock resolves`);
  }
}
checkApprovedScripts();

// What a check needs before it can run. A check whose need is absent is reported as not run,
// with the need named, so a clean verdict never hides a check the tree gave nothing to check.
const CHECK_NEEDS = [
  ["the STATE check", "STATE.md"],
  ["the upstream check", "docs/UPSTREAM.md"],
  ["the invariants check", "docs/INVARIANTS.md"],
  ["the disposition check", "docs/inherited"],
  ["the template-copy check", "docs/inherited"],
  ["the rooms check", "docs/ARCHITECTURE.md"],
  ["the docs-zone checks", "docs"],
  ["the record-link check", "docs"],
  ["the action pin check", ".github/workflows"],
  ["the approval check", "package-lock.json"],
  ["the seams check", "tests"],
];
const unrun = CHECK_NEEDS.filter(([, need]) => !existsSync(join(ROOT, need))).map(([name, need]) => `${name} did not run: ${need} is absent from this tree`);
if (existsSync(join(ROOT, "docs", "inherited")) && alignedAtHost()) unrun.push("the disposition check did not run: docs/UPSTREAM.md aligns this arrow at the host's own commit, so the family audit holds its inherited folder and no re-alignment gains it a record");
const declaredFloor = existsSync(pkg) ? JSON.parse(readFileSync(pkg, "utf-8")).engines?.node?.match(/>=\s*(\d+(?:\.\d+)*)/)?.[1] : undefined;
if (!codespellPresent()) unrun.push("the spelling advisory did not run: codespell is not on PATH; the workflow installs it with pipx, or install it yourself");
if (!localMain()) unrun.push("the stale-branch check did not run: no local branch named main");
if (git("remote").trim() === "") unrun.push("the workflow did not run: this repository names no remote, so its landed-branches step, the one check beyond the gate's commands it carries, ran nowhere");
if (!declaredFloor) unrun.push("the version-story check did not run: package.json declares no engines.node floor");
if (unrun.length > 0) {
  console.log(`${unrun.length} check(s) did not run on this tree, each named with what it needs:`);
  for (const item of unrun) console.log(`  ${item}`);
}

if (advice.length > 0) {
  console.log(`advisory, ${advice.length} item(s), decides nothing and gates nothing:`);
  for (const item of advice) console.log(`  ${item}`);
}
for (const problem of problems) console.log(problem);
if (problems.length > 0) {
  console.log(`\n${problems.length} problem(s). The tree disagrees with its own conventions.`);
  // The status is set and the run left to end by itself, since an exit called here cuts short whatever a pipe has
  // not yet taken of the lines above.
  process.exitCode = 1;
} else {
  const unread = nestedRoots().map((root) => `${root}/ not read, a project of its own under its own audit`).join("; ");
  console.log(unread ? `The tree agrees with its own conventions (${unread}).` : "The tree agrees with its own conventions.");
}
