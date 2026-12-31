/**
 * Save this session's unfinished work where it outlives the machine, and bring it back.
 *
 * The machine a session works on can vanish between two messages, as a hosted sandbox does once
 * it has stood idle and is reclaimed. What was never pushed goes with it, while the conversation
 * that speaks of it comes back. A save is a snapshot of the whole tree, pushed to a branch of its
 * own under `save/`. The branch the work is on, the index and the files stay as they were, so
 * nothing of a save reaches main and a landing is what it was.
 *
 *     node scripts/save-work.mjs                    how this tree stands against its last save
 *     node scripts/save-work.mjs "NOTE"             save the work, the note saying what is done and what comes next
 *     node scripts/save-work.mjs --resume BRANCH    bring back a save of this session's own, and go on saving to it
 *     node scripts/save-work.mjs --take BRANCH      bring back another's save, which is left where it stands
 *     node scripts/save-work.mjs --list             every save the remote holds, the oldest first
 *     node scripts/save-work.mjs --drop             take this tree's own saves off the remote, once the work has landed
 *     node scripts/save-work.mjs --selftest
 *
 * A save holds what git tracks or would track. What the ignore file covers stays behind, an
 * environment and a key file among them, and so does whatever was only running. A save is a push,
 * so it is as public as the repository is.
 */

import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, truncateSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SELF = fileURLToPath(import.meta.url);
const ROOT = resolve(dirname(SELF), "..");

const USAGE = `usage: node scripts/save-work.mjs ["NOTE" | --resume BRANCH | --take BRANCH | --list | --drop]
  NOTE says what is done and what comes next, for whoever brings the work back
  with no words at all, how this tree stands against its last save`;

const SAVES = "save/";
/**
 * Where this working tree keeps the tip of each save it made or resumed. Refs under this name are
 * the working tree's own and no other tree of the repository sees them, so a save found here is
 * this session's to go on with.
 */
const OWN = "refs/worktree/saves/";
/** The last line of a save's message, which names the branch the work was on and is what makes a commit a save. */
const ORIGIN = "Saved-From: ";
const NO_BRANCH = "no branch";
/**
 * An untracked file past this size stays behind, because a host refuses a push that holds a file
 * of a hundred megabytes, and the refusal would keep everything else from being saved.
 */
const LARGE = 50_000_000;
/**
 * Names a key, a password or a private note goes by. The ignore file covers them where it is kept
 * as the baseline has it, and where it is not, a save must not be what publishes one.
 */
const PRIVATE = /(?:^|\/)(?:\.env(?:\.(?!example$|sample$|template$)[^/]*)?|LOCAL\.md|credentials\.json|id_(?:rsa|dsa|ecdsa|ed25519)[^/]*|[^/]*\.(?:pem|key|p12|pfx|kdbx))$/;
/** What bringing work back cannot bring, told every time. */
const BEHIND = "what the ignore file covers did not come back, and a gate that passed before the pause judged another tree; set up and run it again";
/**
 * A workflow's triggers, from the line that opens them to the next one at the margin, and among them
 * what stands under a push, which is where its filters are.
 */
const TRIGGERS = /^["']?on["']?:.*(?:\n(?:[ -].*)?)*/m;
const PUSHED = /(?<depth> *)push:.*(?:\n(?:\k<depth> .*)?)*/;
const NARROWED = /(?:branches|tags|tags-ignore):|save\//;
/**
 * What says which repository a git call is about. A run started from a git hook or from a tool with
 * an index of its own carries these, and a save is always about the tree this file stands in.
 */
const LOCATING = new Set(["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY", "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_COMMON_DIR", "GIT_NAMESPACE", "GIT_PREFIX"]);

/** What git or this tool will not do, in the words the run ends with. */
class Refused extends Error {}

/**
 * What a git call of this tool is run among: what the run was given, without what names another
 * repository, in the language the tool reads and with nobody asked for a password, so a remote that
 * wants one refuses and never waits.
 */
function surroundings(given, index) {
  const kept = Object.fromEntries(Object.entries(given).filter(([name]) => !LOCATING.has(name)));
  return { ...kept, GIT_TERMINAL_PROMPT: "0", LC_ALL: "C", ...(index ? { GIT_INDEX_FILE: index } : {}) };
}

/** What git answers in one tree, in bytes; a refusal ends the run in git's own words. */
function git(top, args, { data = "", index } = {}) {
  const done = spawnSync("git", args, { cwd: top, env: surroundings(process.env, index), input: data, maxBuffer: 1024 * 1024 * 1024 });
  if (done.status !== 0) {
    const said = (done.error?.message ?? `${done.stderr}`).split(/\s+/).filter(Boolean).join(" ");
    throw new Refused(`git ${args[0]} was refused: ${said || `status ${done.status}`}`);
  }
  return done.stdout;
}

/** One answer of git's as text, without the line break that ends it. */
const ask = (top, ...args) => git(top, args).toString("utf-8").trim();

/** The lines of one answer of git's, none where it has nothing to say. */
const lines = (text) => text.split("\n").filter(Boolean);

/** One answer of git's as text, empty where git has none. */
function tried(top, ...args) {
  try {
    return ask(top, ...args);
  } catch (refused) {
    if (refused instanceof Refused) return "";
    throw refused;
  }
}

/** Why a file git does not track stays out of a save, or nothing for one a save takes. */
function reason(top, raw, name, limit) {
  if (name.endsWith("/")) return "a repository of its own";
  if (PRIVATE.test(name)) return "named as a key or a private note is";
  const { size } = lstatSync(Buffer.concat([Buffer.from(`${top}/`), raw]));
  return size > limit ? `${Math.floor(size / 1_000_000)} MB` : "";
}

/** The files git does not track and would, those a save takes and those that stay behind, each of these with the reason. */
function untracked(top, limit) {
  const taken = [];
  const left = [];
  let rest = git(top, ["ls-files", "--others", "--exclude-standard", "-z"]);
  while (rest.length > 0) {
    const raw = rest.subarray(0, rest.indexOf(0));
    const why = reason(top, raw, raw.toString("utf-8"), limit);
    if (why) left.push(`${raw.toString("utf-8")}, ${why}`);
    else taken.push(raw, Buffer.from([0]));
    rest = rest.subarray(raw.length + 1);
  }
  return { taken: Buffer.concat(taken), left };
}

/**
 * The unfinished work that lies in no file of this tree and so in no save of it: a merge half done,
 * what was put away in the stash, and commits of other branches that no remote holds.
 */
function elsewhere(top) {
  const stashed = lines(tried(top, "stash", "list")).length;
  const unpushed = Number(ask(top, "rev-list", "--count", "--branches", "--not", "--remotes", "HEAD"));
  return [
    ...(tried(top, "rev-parse", "--verify", "MERGE_HEAD") ? ["the merge under way, whose files are saved as they stand"] : []),
    ...(stashed > 0 ? [`the stash, ${stashed} deep`] : []),
    ...(unpushed > 0 ? [`${unpushed} commit(s) of other branches here that no remote holds`] : []),
  ];
}

/**
 * The tree git would make of the whole working tree, and what stays out of it. It is made through a
 * copy of the index, so the session's own index is never written.
 */
function snapshot(top, limit = LARGE) {
  const { taken, left } = untracked(top, limit);
  const scratch = mkdtempSync(join(tmpdir(), "save-"));
  try {
    const index = join(scratch, "index");
    const own = resolve(top, ask(top, "rev-parse", "--git-path", "index"));
    if (existsSync(own)) copyFileSync(own, index);
    git(top, ["-c", "core.safecrlf=false", "add", "--update"], { index });
    if (taken.length > 0) git(top, ["--literal-pathspecs", "-c", "core.safecrlf=false", "add", "--pathspec-from-file=-", "--pathspec-file-nul"], { data: taken, index });
    return { tree: git(top, ["write-tree"], { index }).toString("utf-8").trim(), left: [...left, ...elsewhere(top)] };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/** The branch a save was made from, or nothing where the commit is no save. */
function originOf(top, commit) {
  const last = tried(top, "log", "-1", "--format=%B", commit).split("\n").at(-1);
  return last.startsWith(ORIGIN) ? last.slice(ORIGIN.length) : "";
}

/** The commit the work stood on when it was saved, the last of a save's parents, the one before it being the save it follows. */
const baseOf = (top, commit) => ask(top, "log", "-1", "--format=%P", commit).split(" ").at(-1);

/** Each save this working tree made or resumed, by its branch, with the commit last pushed or to be pushed, the newest last. */
const ownSaves = (top) => lines(ask(top, "for-each-ref", "--sort=committerdate", "--format=%(refname) %(objectname)", OWN)).map((line) => line.slice(OWN.length).split(" "));

/** The save this working tree goes on with for a branch and the commit it stands at, or two empty words. */
const ownSave = (top, branch) => ownSaves(top).findLast(([, commit]) => originOf(top, commit) === branch) ?? ["", ""];

/** A text without the hyphens at its ends. */
const trimmed = (text) => text.replace(/^-+/, "").replace(/-+$/, "");

/** A save's name for a branch, ended by six characters drawn by lot, so two sessions on one task never meet on one branch. */
function freshName(branch) {
  const words = trimmed(trimmed(branch.replace(/[^A-Za-z0-9_]+/g, "-")).slice(0, 48));
  return `${SAVES}${words || "work"}-${randomBytes(3).toString("hex")}`;
}

/** The remote a save goes to, origin where there is one, or nothing in a repository that names none. */
function remoteOf(top) {
  const names = lines(ask(top, "remote"));
  return names.includes("origin") ? "origin" : (names[0] ?? "");
}

/** The commit of this save, which follows the last one and the commit the work stands on; the last one itself where nothing has changed since. */
function keep(top, note, branch, tree, last) {
  const head = ask(top, "rev-parse", "HEAD");
  const message = `${note.trim()}\n\n${ORIGIN}${branch}`;
  const same = last && ask(top, "rev-parse", `${last}^{tree}`) === tree && baseOf(top, last) === head && ask(top, "log", "-1", "--format=%B", last) === message;
  if (same) return last;
  // A machine just set up may not know whose work it does, and git makes no commit for nobody.
  const who = tried(top, "var", "GIT_COMMITTER_IDENT") ? [] : ["-c", "user.name=save", "-c", "user.email=save@invalid"];
  const follows = [last, head].filter(Boolean).flatMap((parent) => ["-p", parent]);
  return ask(top, ...who, "commit-tree", tree, ...follows, "-m", message);
}

/**
 * Whether the remote took the save. It says no where the branch holds something this save does not
 * follow, which another hand put there, and any other refusal ends the run.
 */
function push(top, remote, commit, name) {
  try {
    git(top, ["push", "--no-follow-tags", remote, `${commit}:refs/heads/${name}`]);
    return true;
  } catch (refused) {
    if (refused.message.includes("[rejected]")) return false;
    throw new Refused(`the save stands on this disk alone, since ${refused.message}`);
  }
}

/**
 * Put a save on its branch, or on a new one where another hand has moved that branch, and give the
 * name it stands under. It is kept here before it is pushed, so a push that fails loses nothing and
 * the next save follows it.
 */
function settle(say, top, remote, commit, name, branch) {
  git(top, ["update-ref", OWN + name, commit]);
  if (!remote) throw new Refused("the save stands on this disk alone, since this repository names no remote");
  if (push(top, remote, commit, name)) return name;
  say(`${name} was moved by another hand and is left as it stands; this save goes to a branch of its own`);
  git(top, ["update-ref", "-d", OWN + name]);
  return settle(say, top, remote, commit, freshName(branch), branch);
}

/**
 * Whether nothing here would be lost with the machine, the tree standing as its last commit left it
 * and a branch of the remote holding that commit. A save is no such branch, since it is dropped with
 * the work it was made for, and the remote is asked where its branches stand, since what this
 * repository remembers of them may be old.
 */
function heldByRemote(top, remote, tree) {
  if (tree !== ask(top, "rev-parse", "HEAD^{tree}")) return false;
  const known = lines(ask(top, "for-each-ref", "--contains", "HEAD", "--format=%(objectname) refs/heads/%(refname:lstrip=3)", `refs/remotes/${remote}/`));
  const stands = lines(tried(top, "ls-remote", "--heads", remote)).filter((line) => !line.includes(`refs/heads/${SAVES}`));
  return stands.some((line) => known.includes(line.replace("\t", " ")));
}

/** Whether a save sets a workflow running, read from its triggers as they are usually written. */
function wakes(path) {
  const text = readFileSync(path, "utf-8").replaceAll("\r\n", "\n").replace(/(?<=\s)#.*/g, "");
  const [triggers] = TRIGGERS.exec(text) ?? [""];
  const [push] = PUSHED.exec(triggers) ?? [""];
  return /\bpush\b/.test(triggers) && !NARROWED.test(push);
}

/**
 * The workflows a save sets running, each one that listens to a push, names no branch or tag it is
 * for and does not leave the saves out, which advises and refuses nothing.
 */
function woken(top) {
  const folder = join(top, ".github/workflows");
  const files = existsSync(folder) ? readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isFile() && /\.ya?ml$/.test(entry.name)) : [];
  const names = files.map((entry) => entry.name).sort();
  return names.filter((name) => wakes(join(folder, name))).map((name) => `.github/workflows/${name}`);
}

/** Save the work as it stands, on this session's save for the branch or on a new one, and say where. */
function save(say, top, note, limit = LARGE) {
  if (!tried(top, "rev-parse", "--verify", "HEAD")) {
    throw new Refused("this repository holds no commit yet, so there is nothing a save could stand on; make the first one");
  }
  const branch = ask(top, "branch", "--show-current") || NO_BRANCH;
  const remote = remoteOf(top);
  const { tree, left } = snapshot(top, limit);
  for (const path of left) say(`left out: ${path}`);
  const [own, last] = ownSave(top, branch);
  if (!own && heldByRemote(top, remote, tree)) {
    say("nothing to save: the tree stands as its last commit left it, and the remote holds that commit");
    return 0;
  }
  const commit = keep(top, note, branch, tree, last);
  const name = settle(say, top, remote, commit, own || freshName(branch), branch);
  const changed = lines(ask(top, "diff", "--name-only", "HEAD", commit)).length;
  say(`saved: ${name} at ${commit.slice(0, 7)}, ${changed} file(s) beyond the commit ${ask(top, "rev-parse", "--short=7", "HEAD")} on ${branch}`);
  for (const path of woken(top)) say(`advice: every save sets ${path} running, since it listens to every push; leave ${SAVES}** out of it, as the style's own workflow does`);
  return 0;
}

/** The first name beside a branch's own that no branch here has. */
function freeName(top, stem) {
  let name = `${stem}-restored`;
  for (let count = 2; tried(top, "rev-parse", "--verify", `refs/heads/${name}`); count += 1) name = `${stem}-restored-${count}`;
  return name;
}

/**
 * Put this tree on the branch the work was on, at the commit it stood on, and give the branch's
 * name. A branch that holds anything else is left alone, and the work goes to a new one beside it.
 */
function place(top, branch, base) {
  // The name comes out of a commit another hand may have made, so git is asked whether a branch can carry it.
  const wanted = tried(top, "check-ref-format", "--branch", branch);
  const here = tried(top, "rev-parse", "--verify", `refs/heads/${wanted}`);
  const fits = wanted && (!here || tried(top, "merge-base", here, base) === here);
  const name = fits ? wanted : freeName(top, wanted || "work");
  git(top, ["switch", "--force-create", name, base]);
  return name;
}

/** Bring a save's work back into this tree as changes no commit holds, on the commit it stood on, and say what did not come with it. */
function bringBack(say, top, name, mine) {
  const remote = remoteOf(top);
  if (!remote) throw new Refused("this repository names no remote, so no save can be brought from one");
  if (ask(top, "status", "--porcelain")) throw new Refused("this tree holds changes of its own, which bringing work back would write over; save them or commit them first");
  git(top, ["fetch", remote]);
  git(top, ["fetch", remote, `refs/heads/${name}`]);
  const tip = ask(top, "rev-parse", "FETCH_HEAD");
  const branch = originOf(top, tip);
  if (!branch) throw new Refused(`${name} is no save; --list names the ones the remote holds`);
  const base = baseOf(top, tip);
  const placed = place(top, branch, base);
  git(top, ["read-tree", "--reset", "-u", tip]);
  git(top, ["reset"]);
  if (mine) git(top, ["update-ref", OWN + name, tip]);
  say(`brought back: ${name} at ${tip.slice(0, 7)}, on ${placed} at ${base.slice(0, 7)}`);
  say(lines(ask(top, "log", "-1", "--format=%B", tip)).slice(0, -1).map((line) => `  ${line}`).join("\n"));
  const moved = tried(top, "rev-list", "--count", `${base}..${remote}/HEAD`);
  if (moved !== "" && moved !== "0") say(`the remote's main line holds ${moved} commit(s) this work does not stand on`);
  say(BEHIND);
  if (!mine) say(`${name} is left as it stands, and the next save goes to a branch of its own`);
  return 0;
}

/** Say how this tree stands against its last save, the first question of a session that comes back. */
function standing(say, top) {
  const branch = ask(top, "branch", "--show-current") || NO_BRANCH;
  const [name, last] = ownSave(top, branch);
  if (!name) {
    say(`no save of ${branch} was made or resumed in this working tree; --list names the ones the remote holds`);
    return 0;
  }
  const { tree, left } = snapshot(top);
  const changed = lines(ask(top, "diff", "--name-only", last, tree));
  if (ask(top, "rev-parse", "HEAD") !== baseOf(top, last)) changed.push("the commit the work stands on");
  const more = changed.length > 8 ? ` and ${changed.length - 8} more` : "";
  say(`last saved: ${name} at ${last.slice(0, 7)}, ${ask(top, "log", "-1", "--format=%cr", last)}: ${ask(top, "log", "-1", "--format=%s", last)}`);
  say(changed.length === 0 ? "the work stands as it was saved" : `changed since: ${changed.slice(0, 8).join(", ")}${more}`);
  for (const path of left) say(`left out: ${path}`);
  return 0;
}

/** Name every save the remote holds, the oldest first, with who made it and what it says. */
function listed(say, top) {
  const remote = remoteOf(top);
  if (!remote) throw new Refused("this repository names no remote, so there is no save to list");
  git(top, ["fetch", "--prune", remote, `+refs/heads/${SAVES}*:refs/remotes/${remote}/${SAVES}*`]);
  const form = "%(refname:lstrip=3), %(committerdate:relative) by %(authorname): %(contents:subject)";
  say(ask(top, "for-each-ref", "--sort=committerdate", `--format=${form}`, `refs/remotes/${remote}/${SAVES}`) || "the remote holds no save");
  return 0;
}

/** Take one save off the remote, and say how that ended. */
function dropped(top, remote, name) {
  if (!remote || !ask(top, "ls-remote", "--heads", remote, `refs/heads/${name}`)) return "dropped";
  try {
    git(top, ["push", remote, "--delete", `refs/heads/${name}`]);
    return "dropped";
  } catch (refused) {
    return `still on the remote, for the owner to delete, since ${refused.message}`;
  }
}

/**
 * Take each save this working tree made or resumed off the remote, once its work has landed, and
 * name the ones the remote will not delete, which are then the owner's to delete.
 */
function drop(say, top) {
  const remote = remoteOf(top);
  const mine = ownSaves(top);
  for (const [name] of mine) {
    const said = dropped(top, remote, name);
    git(top, ["update-ref", "-d", OWN + name]);
    say(`${name}: ${said}`);
  }
  if (mine.length === 0) say("this working tree holds no save of its own");
  return 0;
}

/** Each word the tool knows, with what it does and how many names it takes after it. */
const ACTS = new Map([
  ["--list", { does: listed, takes: 0 }],
  ["--drop", { does: drop, takes: 0 }],
  ["--resume", { does: (say, top, name) => bringBack(say, top, name, true), takes: 1 }],
  ["--take", { does: (say, top, name) => bringBack(say, top, name, false), takes: 1 }],
]);

/** Do what the words ask in one tree, or say how the tool is used. */
function act(say, top, words) {
  if (words.length === 0) return standing(say, top);
  const [first, ...names] = words;
  const known = ACTS.get(first);
  if (known && names.length === known.takes && names.every((name) => name.startsWith(SAVES))) return known.does(say, top, ...names);
  if (words.length === 1 && first.trim() && !first.startsWith("--")) return save(say, top, first);
  say(USAGE);
  return 2;
}

/** Save, bring back, list or drop, or prove the tool. */
async function main() {
  const words = process.argv.slice(2);
  if (words[0] === "--selftest") return words.length === 1 ? selftest() : proven(words[1], words[2]);
  try {
    return act(console.log, ask(ROOT, "rev-parse", "--show-toplevel"), words);
  } catch (refused) {
    if (!(refused instanceof Refused)) throw refused;
    console.log(refused.message);
    return 1;
  }
}

/** The selftest's own ground: a remote, the machine a session works on, and whatever machines and people a proof adds. */
const KEPT = { "README.md": "# Planted\n", "src/one.js": "export const ONE = 1;\n", "src/two.js": "export const TWO = 2;\n", ".gitignore": "built/\n.worktrees/\n" };

/** One workflow to a file, those a save sets running and those it leaves alone, by the triggers each is written with. */
const WOKEN = {
  "bare.yml": "on: push",
  "inline.yaml": "on: [push, pull_request]\n",
  "left-others.yml": 'on:\n  push:\n    branches-ignore: ["dependabot/**"]\n',
  "listed.yml": "on:\n- schedule\n- push\n",
  "open.yml": "name: x\r\non:\r\n # why\r\n#\r\n\r\n  push:\r\n  pull_request:\r\n    branches: [main]\r\n",
  "pathed.yml": "on:\n  push:\n    paths: [src/x]\njobs:\n  tags: {}\n",
  "quoted.yml": '"on":\n  push: # all\n',
  "single.yml": "'on':\n  push:\n",
};
const LEFT = {
  "folder.yml/kept.txt": "on: push\n",
  "flow.yml": "on: {push: {branches: [main]}}",
  "left-out.yml": 'on:\n  push:\n    branches-ignore: ["a#b", "save/**"]\n',
  "main.yml": "on:\n  push:\n   # why\n\n    branches: [main]\n",
  "named.yml": "run-name: what runs on: push\non:\n  schedule:\n",
  "notes.txt": "on: push\n",
  "old.yml.bak": "on: push\n",
  "remarked.yml": "on: # not push\n  # push:\n  schedule:\n",
  "sent.yml": "on:\n  repository_dispatch:\n    types: [pushed, unpush]\n",
  "tagged.yml": "on:\n  push:\n    tags: [v1]\n",
  "tags-left.yml": "on:\n  push:\n    tags-ignore: [v1]\n",
  "timed.yml": "on:\n  schedule:\njobs:\n  push:\n    run: git push\n",
  "untold.yml": "jobs: push\n",
};

/** Files written into a tree with the line endings given. */
function write(root, files) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
}

/** One proof's ground, a folder that holds a bare remote and the machines cloned from it. */
class World {
  constructor(home) {
    this.home = home;
    this.remote = join(home, "remote.git");
  }

  /** A machine that has just been set up from the remote, asked as a remote is, since a clone of a plain path holds the whole history whatever it is told. */
  clone(name, ...how) {
    git(this.home, ["clone", "--quiet", "--config", "core.autocrlf=false", ...how, pathToFileURL(this.remote).href, name]);
    const settings = [["user.name", name], ["user.email", `${name}@example.invalid`], ["commit.gpgsign", "false"]];
    for (const [key, value] of settings) git(join(this.home, name), ["config", key, value]);
    return join(this.home, name);
  }

  /** Each save the remote holds, with the commit it stands at. */
  saves() {
    return Object.fromEntries(lines(ask(this.remote, "for-each-ref", "--format=%(refname:lstrip=2) %(objectname)", `refs/heads/${SAVES}`)).map((line) => line.split(" ")));
  }

  /** The names of the saves the remote holds. */
  names() {
    return Object.keys(this.saves());
  }
}

/**
 * A proof's ground and the machine its session works on, with a commit of its own on a branch, a
 * file changed, one new, one gone and one the ignore file covers; the files given beside these stand
 * in the first commit.
 */
function world(home, more = {}) {
  mkdirSync(home);
  const ground = new World(home);
  git(home, ["init", "--quiet", "--bare", "--initial-branch=main", ground.remote]);
  const first = ground.clone("first");
  write(first, { ...KEPT, ...more });
  git(first, ["switch", "--quiet", "--create", "main"]);
  git(first, ["add", "--all"]);
  git(first, ["commit", "--quiet", "--message", "planted start"]);
  git(first, ["push", "--quiet", "--set-upstream", "origin", "main"]);
  git(first, ["remote", "set-head", "origin", "main"]);
  git(first, ["switch", "--quiet", "--create", "change/one"]);
  write(first, { "src/one.js": "export const ONE = 11;\n" });
  git(first, ["commit", "--quiet", "--all", "--message", "a commit of the change"]);
  write(first, { "src/two.js": "export const TWO = 22;\n", "src/three four.js": "export const NEW = 3;\n", "built/out.txt": "ignored\n" });
  unlinkSync(join(first, "README.md"));
  git(first, ["add", "src/two.js"]);
  return { ground, first };
}

/** What one act ended with and what it said, a refusal counted as the command counts it. */
function told(asked) {
  const said = [];
  const say = (line) => said.push(line);
  try {
    return [asked(say), said.join("\n")];
  } catch (refused) {
    if (!(refused instanceof Refused)) throw refused;
    return [1, [...said, refused.message].join("\n")];
  }
}

/** The work a tree holds, its commit, what git calls changed whether staged or not, and every file git tracks or would. */
function workOf(root) {
  const paths = git(root, ["ls-files", "--cached", "--others", "--exclude-standard", "-z"]).toString("utf-8").split("\0").filter((path) => path && existsSync(join(root, path)));
  const status = lines(git(root, ["--no-optional-locks", "status", "--porcelain", "--untracked-files=all"]).toString("utf-8"));
  const changed = status.map((line) => `${line.slice(0, 2).replace(" ", "").replaceAll("?", "A")} ${line.slice(3)}`).sort();
  return JSON.stringify([ask(root, "rev-parse", "HEAD"), changed, paths.map((path) => [path, readFileSync(join(root, path), "base64")])]);
}

/** One failure counted and named with what was said, or none. */
function expect(holds, what, said = "") {
  if (!holds) console.log(`WRONG: ${what}${said ? `; it said ${JSON.stringify(said.trim().slice(-300))}` : ""}`);
  return holds ? 0 : 1;
}

/** Whether this machine lets a link be made, which some systems keep from an ordinary user. */
function linked(door, to) {
  try {
    symlinkSync(to, door);
    return true;
  } catch {
    return false;
  }
}

/** One file of a tree the remote holds, as text. */
const held = (ground, commit, path) => ask(ground.remote, "show", `${commit}:${path}`);

/**
 * A proof's ground with this file in its first commit, and a run of it as a command from any folder,
 * by a session that knows no name for itself and whose run was given another repository.
 */
function commanded(home) {
  const { ground, first } = world(home, { "scripts/save-work.mjs": readFileSync(SELF, "utf-8") });
  writeFileSync(join(home, "settings"), "[user]\n  useConfigOnly = true\n");
  mkdirSync(join(home, "temporary"));
  const names = new Set([...LOCATING, "GIT_AUTHOR_NAME", "GIT_AUTHOR_EMAIL", "GIT_COMMITTER_NAME", "GIT_COMMITTER_EMAIL", "EMAIL"]);
  const env = { ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !names.has(name))), GIT_DIR: ground.remote, GIT_CONFIG_GLOBAL: join(home, "settings"), GIT_CONFIG_NOSYSTEM: "1", ...Object.fromEntries(["TMPDIR", "TEMP", "TMP"].map((name) => [name, join(home, "temporary")])) };
  const run = (tree, ...words) => {
    for (const key of ["user.name", "user.email"]) tried(tree, "config", "--unset", key);
    const done = spawnSync(process.execPath, [join(tree, "scripts/save-work.mjs"), ...words], { cwd: home, env, encoding: "utf-8" });
    return [done.status, done.stdout];
  };
  return { ground, first, run, env };
}

/** Each proof by its name, given a folder of its own that does not exist yet and giving back what it found wrong. */
const PROOFS = {
  /**
   * A save leaves the branch, every other branch, the index and each file as they stood, and the
   * remote then holds one branch more and no tag, and on it the whole work, a changed file, a new one,
   * one gone and the commit under them, without the file the ignore file covers.
   */
  proveUntouched(home) {
    const { ground, first } = world(home);
    // A tag on the work, in a repository told to push its tags along, stays where it is.
    git(first, ["tag", "--annotate", "--message", "planted", "planted-tag"]);
    git(first, ["config", "push.followTags", "true"]);
    const stood = () => JSON.stringify([ask(first, "for-each-ref", "refs/heads"), ask(first, "symbolic-ref", "HEAD"), readFileSync(join(first, ".git/index"), "base64"), workOf(first)]);
    const before = stood();
    const [code, said] = told((say) => save(say, first, "One file is changed.\n\nNext: the rest."));
    let failures = expect(code === 0 && stood() === before, "a save moved a branch, the index or a file", said);
    const [[name, tip] = ["main", ""]] = Object.entries(ground.saves());
    failures += expect(name.startsWith("save/change-one-") && ask(ground.remote, "for-each-ref", "--format=%(refname)") === `refs/heads/main\nrefs/heads/${name}`, "the save is not one branch of its own on the remote, named for the work's, and nothing beside it", said);
    failures += expect(said === `saved: ${name} at ${tip.slice(0, 7)}, 3 file(s) beyond the commit ${ask(first, "rev-parse", "HEAD").slice(0, 7)} on change/one`, "the save does not say where it stands and what it holds beyond the commit under it", said);
    const files = ask(ground.remote, "ls-tree", "-r", "--name-only", name).split("\n");
    failures += expect(files.join() === ".gitignore,src/one.js,src/three four.js,src/two.js", `the save holds ${files.join()}`);
    failures += expect(held(ground, name, "src/two.js").includes("22") && ask(ground.remote, "rev-parse", `${name}^1`) === ask(first, "rev-parse", "HEAD"), "the save does not hold the changed file, or does not stand on the work's own commit");
    return failures + expect(ask(ground.remote, "log", "-1", "--format=%B", name) === "One file is changed.\n\nNext: the rest.\n\nSaved-From: change/one", "the save's message is not the note and the branch it was made from");
  },

  /**
   * A second save follows the first on the same branch, one asked again with nothing changed makes no
   * commit, a new note alone makes one, and so does the same note over other work or over the same
   * work once it is committed, and another branch goes to a save of its own, the first being no safe
   * place for its commits.
   */
  proveFollowed(home) {
    const { ground, first } = world(home);
    // A second remote, whose name comes before the first's, is asked nothing.
    git(first, ["remote", "add", "another", join(home, "nowhere.git")]);
    told((say) => save(say, first, "first"));
    const [[name, one]] = Object.entries(ground.saves());
    write(first, { "src/two.js": "export const TWO = 222;\n" });
    told((say) => save(say, first, "second"));
    const two = ground.saves()[name];
    let failures = expect(two !== one && ask(ground.remote, "rev-parse", `${two}^1`, `${two}^2`) === `${one}\n${ask(first, "rev-parse", "HEAD")}`, "the second save does not follow the first and the work's commit");
    told((say) => save(say, first, "second"));
    failures += expect(ground.names().length === 1 && ground.saves()[name] === two, "a save of the same work under the same note made another commit");
    told((say) => save(say, first, "third"));
    const three = ground.saves()[name];
    failures += expect(ground.names().length === 1 && three !== two, "a new note was not saved");
    write(first, { "src/two.js": "export const TWO = 3;\n" });
    told((say) => save(say, first, "third"));
    failures += expect(ground.saves()[name] !== three && held(ground, name, "src/two.js").includes("= 3"), "other work under the same note was not saved");
    git(first, ["add", "--all"]);
    git(first, ["commit", "--quiet", "--message", "the work, committed"]);
    told((say) => save(say, first, "third"));
    failures += expect(baseOf(ground.remote, name) === ask(first, "rev-parse", "HEAD"), "the same work under the same note was not saved once it stood on another commit");
    git(first, ["switch", "--quiet", "--create", "change-two"]);
    told((say) => save(say, first, "elsewhere"));
    return failures + expect(ground.names().length === 2 && ground.names().includes(name), "a branch whose work the remote holds in another's save alone got no save of its own");
  },

  /**
   * A file named as a key or a private note is, one past the size a host takes and a repository inside
   * the tree stay behind, each named, and everything else is saved, an example of an environment, a
   * name that only holds such a word and a link to nothing among it.
   */
  proveLeftOut(home) {
    const { ground, first } = world(home);
    const hidden = [".env", ".env.local", ".env.examples", ".env.samples", ".env.templates", "deploy/.env", "LOCAL.md", "credentials.json", "deploy/server.pem", ".key", "a.p12", "a.pfx", "a.kdbx", "id_rsa", "deploy/id_dsa", "id_ecdsa", "id_ed25519_work"];
    // The last of these would name a key if git read it as a pattern.
    const open = [".env.example", ".env.sample", ".env.template", "my.env", ".environment", "NOT_LOCAL.md", "a.pem.txt", "keys.js", "wid_rsa", "small.bin", "id_[r]sa"];
    write(first, Object.fromEntries([...hidden.map((path) => [path, "planted\n"]), ...open.map((path) => [path, "x".repeat(64)]), ["big.bin", "x".repeat(65)]]));
    if (linked(join(first, "door"), "nowhere")) open.push("door");
    git(first, ["init", "--quiet", "inner"]);
    write(join(first, "inner"), { "kept.txt": "planted\n" });
    const [code, said] = told((say) => save(say, first, "with keys", 64));
    const files = lines(ask(ground.remote, "ls-tree", "-r", "--name-only", ground.names()[0] ?? "main"));
    const lost = open.filter((path) => !files.includes(path));
    let failures = expect(code === 0 && lost.length === 0, `${lost.join()} may be saved and was left out`, said);
    failures += expect(!files.some((path) => hidden.includes(path) || path === "big.bin" || path.startsWith("inner")), `the save holds ${files.join()}`);
    const reasons = [...hidden.map((path) => [path, "named as a key or a private note is"]), ["big.bin", "0 MB"], ["inner/", "a repository of its own"]];
    for (const [path, why] of reasons) failures += expect(said.includes(`left out: ${path}, ${why}\n`), `${path} was left out and not named for what it is`, said);
    return failures;
  },

  /**
   * No save is made of a tree the remote already holds whole, and one is made of a commit the remote
   * lacks or only used to hold, and of a tree with a save, which must never stand behind the work; a
   * remote that cannot be asked holds nothing.
   */
  proveNothingLost(home) {
    const { ground, first } = world(home);
    git(first, ["reset", "--quiet", "--hard"]);
    git(first, ["clean", "--quiet", "--force", "-d"]);
    git(first, ["switch", "--quiet", "main"]);
    let [code, said] = told((say) => save(say, first, "nothing"));
    let failures = expect(code === 0 && said.includes("nothing to save") && ground.names().length === 0, "a tree the remote holds whole was saved", said);
    git(first, ["switch", "--quiet", "change/one"]);
    git(first, ["push", "--quiet", "origin", "change/one"]);
    failures += expect(told((say) => save(say, first, "pushed"))[1].startsWith("nothing to save"), "a commit the remote holds on another branch was saved");
    git(ground.remote, ["update-ref", "-d", "refs/heads/change/one"]);
    [code, said] = told((say) => save(say, first, "gone from the remote"));
    failures += expect(said.startsWith("saved: ") && said.includes(", 0 file(s) beyond"), "a commit the remote no longer holds was not saved", said);
    const [[name, tip]] = Object.entries(ground.saves());
    git(first, ["push", "--quiet", "origin", "change/one"]);
    told((say) => save(say, first, "pushed again"));
    failures += expect(ground.saves()[name] !== tip, "a save was left behind the work once the remote held the work");
    const lone = ground.clone("lone");
    git(lone, ["commit", "--quiet", "--allow-empty", "--message", "a commit no remote holds"]);
    git(lone, ["remote", "set-url", "origin", join(home, "nowhere.git")]);
    [code, said] = told((say) => save(say, lone, "nobody to ask"));
    return failures + expect(code === 1 && !said.includes("nothing to save"), "a remote that could not be asked was taken for one that holds the work", said);
  },

  /**
   * A save names each workflow it would set running, however its triggers are written, and none that
   * names its branches or tags, leaves the saves out, listens to something else or is no workflow.
   */
  proveWoken(home) {
    const { ground, first } = world(home);
    write(first, Object.fromEntries(Object.entries({ ...WOKEN, ...LEFT }).map(([name, text]) => [`.github/workflows/${name}`, text])));
    const [code, said] = told((say) => save(say, first, "with workflows"));
    const advised = said.split("\n").slice(1).filter((line) => line.startsWith("advice: every save sets ")).map((line) => line.split(" ")[4]);
    const due = Object.keys(WOKEN).map((name) => `.github/workflows/${name}`);
    return expect(code === 0 && ground.names().length === 1 && advised.join() === due.join(), `a save named ${advised.join()} as the workflows it sets running, where ${due.join()} was due`, said);
  },

  /**
   * Work that lies in no file of the tree is named, a merge half done, whose files are saved as they
   * stand and which goes on, what the stash holds, and commits of another branch no remote holds.
   */
  proveElsewhere(home) {
    const { ground, first } = world(home);
    git(first, ["stash", "--quiet", "--include-untracked"]);
    git(first, ["switch", "--quiet", "--create", "other", "main"]);
    write(first, { "src/one.js": "export const ONE = 9;\n" });
    git(first, ["commit", "--quiet", "--all", "--message", "another way"]);
    let [code, said] = told((say) => save(say, first, "beside"));
    let failures = expect(code === 0 && said.startsWith("left out: the stash, 1 deep\nleft out: 1 commit(s) of other branches here that no remote holds\nsaved: "), "work outside the tree was not named", said);
    tried(first, "merge", "--quiet", "change/one");
    [code, said] = told((say) => save(say, first, "half merged"));
    failures += expect(code === 0 && said.includes("left out: the merge under way"), "a merge half done was not named", said);
    failures += expect(held(ground, ground.names()[0], "src/one.js").includes("<<<<<<<"), "a merge half done was not saved as it stands");
    return failures + expect(tried(first, "rev-parse", "--verify", "MERGE_HEAD") !== "", "a save ended the merge it was made in");
  },

  /**
   * Where another hand has moved the save's branch, that branch is left as it stands, the save goes to
   * a new one with nothing lost, and the next save follows it there.
   */
  proveOtherHands(home) {
    const { ground, first } = world(home);
    told((say) => save(say, first, "first"));
    const [name] = ground.names();
    const second = ground.clone("second");
    git(second, ["switch", "--quiet", name]);
    write(second, { "theirs.txt": "another hand\n" });
    git(second, ["add", "--all"]);
    git(second, ["commit", "--quiet", "--message", "not a save of the first"]);
    git(second, ["push", "--quiet", "origin", name]);
    const theirs = ground.saves()[name];
    write(first, { "src/two.js": "export const TWO = 2222;\n" });
    const [code, said] = told((say) => save(say, first, "second"));
    const other = ground.names().find((one) => one !== name) ?? "";
    let failures = expect(code === 0 && ground.saves()[name] === theirs && said.startsWith(`${name} was moved by another hand`), "a branch another hand moved was moved again or not named", said);
    failures += expect(other !== "" && held(ground, other || "main", "src/two.js").includes("2222"), "the save another hand stood in the way of was lost", said);
    failures += expect(ownSaves(first).map(([one]) => one).join() === other, "a branch another hand moved is still taken for this tree's own");
    const stood = ground.saves()[other];
    told((say) => save(say, first, "third"));
    return failures + expect(ground.names().length === 2 && ground.saves()[other] !== stood, "the save after it did not follow on the new branch");
  },

  /**
   * A machine set up anew, with the last commit of the main line alone, knows no save, and brings the
   * work back whole on its own branch and commit, as changes no commit holds, telling the note and what
   * did not come; the next save goes on with the same branch.
   */
  proveBroughtBack(home) {
    const { ground, first } = world(home);
    told((say) => save(say, first, "half done\n\nNext: the tests"));
    const [[name, tip]] = Object.entries(ground.saves());
    const rebuilt = ground.clone("rebuilt", "--depth", "1");
    let [code, said] = told((say) => standing(say, rebuilt));
    let failures = expect(code === 0 && said.startsWith("no save of main was made or resumed"), "a new machine claimed a save of its own", said);
    [code, said] = told((say) => bringBack(say, rebuilt, name, true));
    failures += expect(code === 0 && workOf(rebuilt) === workOf(first), "the work did not come back as it was saved", said);
    failures += expect(ask(rebuilt, "branch", "--show-current") === "change/one" && ask(rebuilt, "diff", "--cached", "--name-only") === "", "the work came back on another branch or half staged", said);
    const due = [`brought back: ${name} at ${tip.slice(0, 7)}, on change/one at ${ask(first, "rev-parse", "HEAD").slice(0, 7)}`, "  half done", "  Next: the tests", BEHIND].join("\n");
    failures += expect(said === due && !existsSync(join(rebuilt, "built")), `bringing work back did not say ${JSON.stringify(due)}`, said);
    write(rebuilt, { "src/two.js": "export const TWO = 20;\n" });
    told((say) => save(say, rebuilt, "further"));
    return failures + expect(ground.names().join() === name && ask(ground.remote, "rev-parse", `${name}^1`) === tip, "a session that came back did not go on with its own save");
  },

  /**
   * A tree that kept its files is known to stand as it was saved, and what changed since, a commit
   * made since and what no save holds are each named, the first eight by name, on a branch and on none.
   */
  proveStanding(home) {
    const { ground, first } = world(home);
    git(first, ["switch", "--quiet", "--detach"]);
    told((say) => save(say, first, "half done"));
    let [code, said] = told((say) => standing(say, first));
    const [[name, tip]] = Object.entries(ground.saves());
    let failures = expect(code === 0 && name.startsWith("save/no-branch-") && said.startsWith(`last saved: ${name} at ${tip.slice(0, 7)}, `) && said.endsWith(": half done\nthe work stands as it was saved"), "a tree that stands as saved was not known for it", said);
    const eight = Array.from({ length: 8 }, (_, n) => `many/${n}.txt`);
    write(first, { ...Object.fromEntries(eight.map((path) => [path, "planted\n"])), ".env": "KEY=1\n", "big.bin": "" });
    truncateSync(join(first, "big.bin"), 52_000_000);
    [code, said] = told((say) => standing(say, first));
    failures += expect(said.endsWith(`\nchanged since: ${eight.join(", ")}\nleft out: .env, named as a key or a private note is\nleft out: big.bin, 52 MB`), "a file written after the save, or one no save takes, was not named", said);
    git(first, ["commit", "--quiet", "--allow-empty", "--message", "since then"]);
    [code, said] = told((say) => standing(say, first));
    return failures + expect(said.includes(`${eight.join(", ")} and 1 more\n`), "a tree changed in more places than it names did not say how many", said);
  },

  /**
   * Another person's save is brought back like one's own and left as it stands, the next save going to
   * a new branch, and how far the main line has moved since is told.
   */
  proveTaken(home) {
    const { ground, first } = world(home);
    told((say) => save(say, first, "handed over"));
    const [[name, tip]] = Object.entries(ground.saves());
    // The third machine was set up before the main line moved, so it knows of that only once it asks.
    const [second, third] = [ground.clone("second"), ground.clone("third")];
    git(second, ["commit", "--quiet", "--allow-empty", "--message", "main moves"]);
    git(second, ["push", "--quiet", "origin", "main"]);
    const [code, said] = told((say) => bringBack(say, third, name, false));
    let failures = expect(code === 0 && workOf(third) === workOf(first) && said.includes(`${name} is left as it stands`), "a save that was taken did not come back whole", said);
    failures += expect(said.includes("holds 1 commit(s) this work does not stand on"), "how far the main line moved was not told", said);
    told((say) => save(say, third, "taken up"));
    failures += expect(ground.saves()[name] === tip && ground.names().length === 2, "the save that was taken was moved");
    const headless = ground.clone("headless");
    // A fetch of a newer git writes the name of the main line again, so it is told not to.
    git(headless, ["config", "remote.origin.followRemoteHEAD", "never"]);
    git(headless, ["remote", "set-head", "origin", "--delete"]);
    const unknown = told((say) => bringBack(say, headless, name, false))[1];
    return failures + expect(!unknown.includes("the remote's main line"), "a remote whose main line is not known was given a count", unknown);
  },

  /**
   * Work comes back onto its branch where that branch is behind it, beside the branch where it holds
   * something else, and onto a new branch where the work stood on none or on a name no branch can
   * carry, and nothing a branch held is moved.
   */
  provePlaced(home) {
    const { ground, first } = world(home);
    told((say) => save(say, first, "placed"));
    const [name] = ground.names();
    const behind = ground.clone("behind");
    git(behind, ["branch", "--quiet", "change/one", "main"]);
    let [code, said] = told((say) => bringBack(say, behind, name, true));
    let failures = expect(code === 0 && said.includes(", on change/one at ") && workOf(behind) === workOf(first) && ask(behind, "branch", "--show-current") === "change/one", "a branch behind the work was not moved up to it", said);
    const apart = ground.clone("apart");
    git(apart, ["switch", "--quiet", "--create", "change/one"]);
    git(apart, ["commit", "--quiet", "--allow-empty", "--message", "something else"]);
    const kept = ask(apart, "rev-parse", "HEAD");
    for (const wanted of ["change/one-restored", "change/one-restored-2", "change/one-restored-3"]) {
      [code, said] = told((say) => bringBack(say, apart, name, true));
      failures += expect(code === 0 && said.includes(`, on ${wanted} at `) && ask(apart, "branch", "--show-current") === wanted && ask(apart, "rev-parse", "change/one") === kept, `the work did not come back on ${wanted} beside a branch that held something else`, said);
      git(apart, ["reset", "--quiet", "--hard"]);
      git(apart, ["clean", "--quiet", "--force", "-d"]);
    }
    for (const origin of [NO_BRANCH, "--upload-pack=planted"]) {
      const crafted = ask(first, "commit-tree", "HEAD^{tree}", "-p", "HEAD", "-m", `planted\n\n${ORIGIN}${origin}`);
      git(first, ["push", "--quiet", "origin", `${crafted}:refs/heads/save/planted`]);
      const fresh = ground.clone(`fresh${origin.length}`);
      [code, said] = told((say) => bringBack(say, fresh, "save/planted", false));
      failures += expect(code === 0 && ask(fresh, "branch", "--show-current") === "work-restored", `work saved from ${origin} did not come back on a branch of its own`, said);
      git(first, ["push", "--quiet", "origin", "--delete", "save/planted"]);
    }
    return failures;
  },

  /**
   * Nothing is brought back over changes of the tree's own or from a branch that is no save, and a save
   * the remote cannot take stays on this disk, says so with a failing status and goes out with the next
   * one.
   */
  proveRefusals(home) {
    const { ground, first } = world(home);
    told((say) => save(say, first, "one"));
    const [name] = ground.names();
    let [code, said] = told((say) => bringBack(say, first, name, true));
    let failures = expect(code === 1 && said.includes("changes of its own") && readFileSync(join(first, "src/two.js"), "utf-8").includes("22"), "work was brought back over a tree's own changes", said);
    const fresh = ground.clone("fresh");
    git(fresh, ["push", "--quiet", "origin", "main:refs/heads/save/no-such"]);
    [code, said] = told((say) => bringBack(say, fresh, "save/no-such", true));
    failures += expect(code === 1 && said.includes("is no save") && ask(fresh, "branch", "--show-current") === "main", "a branch that is no save was brought back", said);
    git(first, ["remote", "set-url", "origin", join(home, "nowhere.git")]);
    write(first, { "src/two.js": "export const TWO = 0;\n" });
    [code, said] = told((say) => save(say, first, "two"));
    failures += expect(code === 1 && said.includes("the save stands on this disk alone, since git push was refused: "), "a save the remote never took was called saved", said);
    failures += expect(told((say) => drop(say, first))[0] === 1 && ownSaves(first).length === 1, "a remote that cannot be asked was taken for one that holds no save");
    git(first, ["remote", "set-url", "origin", ground.remote]);
    told((say) => save(say, first, "two"));
    return failures + expect(held(ground, name, "src/two.js").includes("= 0"), "the save that stood on this disk did not go out with the next one");
  },

  /**
   * In a repository that names no remote a save stays on this disk and says so with a failing status,
   * nothing is listed or brought back, and a save dropped is gone from the disk; and where there is no
   * commit there is nothing to save on.
   */
  proveNoRemote(home) {
    const { ground, first } = world(home);
    const fresh = ground.clone("fresh");
    for (const tree of [first, fresh]) git(tree, ["remote", "remove", "origin"]);
    let [code, said] = told((say) => save(say, first, "alone"));
    let failures = expect(code === 1 && said.includes("on this disk alone, since this repository names no remote") && ownSaves(first).length === 1, "a save with no remote to go to was called saved or lost", said);
    const [[name]] = ownSaves(first);
    failures += expect(told((say) => listed(say, first))[1].includes("names no remote"), "a repository with no remote listed its saves");
    failures += expect(told((say) => bringBack(say, fresh, name, true))[1].includes("names no remote"), "a repository with no remote brought back a save");
    [code, said] = told((say) => drop(say, first));
    failures += expect(code === 0 && said === `${name}: dropped` && ownSaves(first).length === 0, "a save that stood on this disk alone was not dropped", said);
    const empty = join(home, "empty");
    git(home, ["init", "--quiet", empty]);
    [code, said] = told((say) => save(say, empty, "nothing yet"));
    return failures + expect(code === 1 && said.includes("holds no commit yet"), "a repository with no commit was saved", said);
  },

  /**
   * The saves a tree made are taken off the remote and another's is left, the list names what stands
   * with its note and forgets what is gone, whatever the remote is called and however little of it the
   * machine was set up with, and a remote that refuses a deletion leaves the branch, named for the owner.
   */
  proveDropped(home) {
    const { ground, first } = world(home);
    const second = ground.clone("second", "--depth", "1");
    write(second, { "theirs.txt": "another's work\n" });
    told((say) => save(say, second, "the second's note"));
    const [theirs] = ground.names();
    told((say) => save(say, first, "the first's note"));
    const mine = ground.names().find((name) => name !== theirs) ?? "";
    let [code, said] = told((say) => listed(say, second));
    let failures = expect(code === 0 && [theirs, mine, "by first: the first's note", "by second: the second's note"].every((word) => said.includes(word)), "the list does not name each save with its maker and its note", said);
    git(ground.remote, ["config", "receive.denyDeletes", "true"]);
    git(second, ["remote", "rename", "origin", "elsewhere"]);
    [code, said] = told((say) => drop(say, second));
    failures += expect(code === 0 && ground.names().includes(theirs) && said.includes("for the owner to delete") && ownSaves(second).length === 0, "a save the remote would not delete was called dropped", said);
    git(ground.remote, ["config", "receive.denyDeletes", "false"]);
    [code, said] = told((say) => drop(say, first));
    failures += expect(code === 0 && ground.names().join() === theirs && said === `${mine}: dropped`, "the tree's own save was not taken off, or another's was", said);
    [code, said] = told((say) => drop(say, first));
    failures += expect(code === 0 && said === "this working tree holds no save of its own", "a tree with nothing to drop did not say so", said);
    git(ground.remote, ["update-ref", "-d", `refs/heads/${theirs}`]);
    [code, said] = told((say) => listed(say, second));
    return failures + expect(code === 0 && said === "the remote holds no save", "a save that is gone was still listed", said);
  },

  /**
   * A save's name keeps the letters, digits and underscores of the branch it is for, up to forty-eight,
   * and one with none of them has a word of its own; a git call of this tool is told nothing of
   * another repository, whatever the run was given, its answer is read whole past a megabyte, and one
   * that git refuses without a word is told by its status.
   */
  proveWords(home) {
    let failures = 0;
    for (const [branch, stem] of [["change/one", "change-one"], ["Fix_2/B.c", "Fix_2-B-c"], ["\u00e4/\u00f6", "work"], ["a".repeat(60), "a".repeat(48)], [`${"b".repeat(47)}/c`, "b".repeat(47)]]) {
      const name = freshName(branch);
      failures += expect(name.startsWith(`save/${stem}-`) && /^[0-9a-f]{6}$/.test(name.slice(`save/${stem}-`.length)), `the save of ${branch} would be named ${name}`);
    }
    const given = Object.fromEntries(["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY", "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_COMMON_DIR", "GIT_NAMESPACE", "GIT_PREFIX", "PATH", "GIT_SSH_COMMAND"].map((name) => [name, "planted"]));
    const kept = JSON.stringify({ PATH: "planted", GIT_SSH_COMMAND: "planted", GIT_TERMINAL_PROMPT: "0", LC_ALL: "C" });
    const among = [JSON.stringify(surroundings(given)), JSON.stringify(surroundings(given, "own"))];
    failures += expect(among[0] === kept && among[1] === `${kept.slice(0, -1)},"GIT_INDEX_FILE":"own"}`, `a git call would run among ${among.join()}`);
    mkdirSync(home);
    git(home, ["init", "--quiet"]);
    const long = git(home, ["hash-object", "-w", "--stdin"], { data: "x".repeat(2_000_000) }).toString("utf-8").trim();
    failures += expect(git(home, ["cat-file", "blob", long]).length === 2_000_000, "an answer past a megabyte was not read whole");
    const [code, said] = told(() => git(home, ["config", "--get", "planted.nothing"]).length);
    return failures + expect(code === 1 && said === "git config was refused: status 1", "a refusal of git's that said nothing was not told by its status", said);
  },

  /**
   * Run as a command from any folder, by a session that knows no name for itself and whose run was
   * given another repository, the tool saves, lists, stands and drops for the tree it stands in, goes
   * on with a save it resumed and not with one it took, and leaves nothing in the temporary folder.
   */
  proveCommand(home) {
    const { ground, first, run } = commanded(home);
    const [second, third] = [ground.clone("second"), ground.clone("third")];
    let [code, said] = run(first, "n\u00e4chste Schritte");
    const name = ground.names()[0] ?? "save/none";
    let failures = expect(code === 0 && said.startsWith(`saved: ${name} at `), "the command did not save the tree it stands in", said);
    [code, said] = run(first, "--list");
    failures += expect(code === 0 && said.includes("by save: n\u00e4chste Schritte"), "the list did not carry the note, or the save of a session with no name of its own", said);
    failures += expect(run(first)[1].endsWith("the work stands as it was saved\n"), "asked with no words the command did not say how the tree stands");
    [code, said] = run(second, "--resume", name);
    failures += expect(code === 0 && ownSaves(second).length === 1, "a save resumed is not this tree's own", said);
    [code, said] = run(third, "--take", name);
    failures += expect(code === 0 && ownSaves(third).length === 0, "a save taken is this tree's own", said);
    [code, said] = run(first, "--drop");
    failures += expect(code === 0 && said === `${name}: dropped\n` && ground.names().length === 0, "the command did not drop the tree's own save", said);
    return failures + expect(readdirSync(join(home, "temporary")).length === 0, "the command left something in the temporary folder");
  },

  /** The command ends with a failing status and its reason where it is refused, on a machine without git too, and tells how it is used where the words are none it knows. */
  proveUse(home) {
    const { first, run, env } = commanded(home);
    let [code, said] = run(first, "--resume", "save/none");
    let failures = expect(code === 1 && said.includes("changes of its own"), "a refusal did not end with a failing status and its reason", said);
    for (const words of [["--resume", "main"], ["--take"], ["--nothing"], ["two", "notes"], [" "], ["--list", "save/more"]]) {
      [code, said] = run(first, ...words);
      failures += expect(code === 2 && said.startsWith("usage: "), `${words.join(" ")} was not answered with how the tool is used`, said);
    }
    [code, said] = run(first, "constructor");
    failures += expect(code === 0 && said.startsWith("saved: "), "a note that is a word of the language was not saved", said);
    for (const name of Object.keys(env).filter((key) => /^path$/i.test(key))) env[name] = home;
    [code, said] = run(first, "no git");
    return failures + expect(code === 1 && said.startsWith("git rev-parse was refused: ") && said.includes("ENOENT"), "a machine without git was not told of it", said);
  },
};

/** What one proof found wrong on ground of its own as this process's status, one it could not finish counted as wrong and named. */
function proven(name, scratch) {
  try {
    return PROOFS[name](join(scratch, name));
  } catch (refused) {
    if (!(refused instanceof Refused)) throw refused;
    return expect(false, `${name} could not be finished, since ${refused.message}`);
  }
}

/** One proof run as a process of its own, with what it printed and whether it found nothing wrong. */
function proof(name, scratch) {
  return new Promise((done) => {
    let printed = "";
    const asked = spawn(process.execPath, [SELF, "--selftest", name, scratch], { stdio: ["ignore", "pipe", "pipe"] });
    for (const stream of [asked.stdout, asked.stderr]) stream.on("data", (data) => (printed += data));
    asked.on("close", (status) => done({ printed, holds: status === 0 }));
  });
}

/**
 * Prove the tool over repositories of its own making, a remote and the machines and people around it,
 * since a save that was never brought back proves nothing. No proof shares its ground with another, so
 * they run side by side.
 */
async function selftest() {
  const scratch = mkdtempSync(join(tmpdir(), "save-selftest-"));
  try {
    const asked = await Promise.all(Object.keys(PROOFS).map((name) => proof(name, scratch)));
    const failed = asked.filter(({ holds }) => !holds);
    for (const { printed } of failed) console.log(printed.trimEnd());
    if (failed.length > 0) {
      console.log(`\n${failed.length} proof(s) failed. The tool does not keep what its opening words say.`);
      return 1;
    }
    console.log("every save holds");
    return 0;
  } finally {
    rmSync(scratch, { recursive: true, force: true, maxRetries: 5 });
  }
}

process.exitCode = await main();
