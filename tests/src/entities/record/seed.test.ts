// Pins the file door twice over. The first half holds the record this
// repository carries, whoever's it is, so nothing here names an entry, a count
// or a section's order, and a deployment runs it before it publishes. The
// second half hands the door files of its own.

import { existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { loadInitialData, loadSettings, orderingFor, readSeedFile } from "@/entities/record/seed";
import { ContentType } from "@/entities/record/model";

const ALL_TYPES: ContentType[] = [
  "projects", "posts", "books", "media", "trips", "countries", "courses", "blog", "updates", "experience",
  "education", "awards", "publications", "speaking", "volunteering", "certificates", "references", "interests",
  "organizations", "settings",
];

type Loose = Record<string, unknown>;
const load = (type: ContentType) => loadInitialData(type) as unknown as Loose[];

// Where a person finds a type's files, where that is not a folder of its own name.
const FOLDERS: Partial<Record<ContentType, string>> = { posts: "garden", trips: "travel/cities", countries: "travel/countries" };

// The field each dated type is ordered by, and how it is read.
const DATED: Partial<Record<ContentType, string>> = {
  updates: "date", blog: "date", awards: "date", speaking: "date", certificates: "date", trips: "date", posts: "date",
  courses: "date", media: "date", experience: "startDate", education: "startDate", volunteering: "startDate",
  organizations: "startDate", publications: "year", projects: "year",
};

describe("the committed record", () => {
  it.each(ALL_TYPES)("%s: every markdown file of its folder is an item", (type) => {
    const folder = resolve(import.meta.dirname, "../../../../src/content", FOLDERS[type] ?? type);
    const files = existsSync(folder) ? readdirSync(folder).filter((file) => file.endsWith(".md")) : [];
    expect(load(type)).toHaveLength(files.length);
  });

  it.each(ALL_TYPES)("%s: every item has the base fields", (type) => {
    for (const item of load(type)) {
      const at = `${type}/${String(item.slug)}`;
      expect(item.id, at).toBeTruthy();
      expect(item.slug, at).toMatch(/\S/);
      expect(typeof item.title, `${at}: a title is text, so one that looks like a number needs quotes`).toBe("string");
      expect(Array.isArray(item.tags), at).toBe(true);
      expect(typeof item.body, at).toBe("string");
      expect(item.type, at).toBe(type);
    }
  });

  it.each(ALL_TYPES)("%s: every date is text the pages can take apart", (type) => {
    for (const item of load(type)) {
      for (const field of new Set(["date", "startDate", "endDate", "years", DATED[type] ?? "date"])) {
        if (item[field] === undefined || item[field] === null) continue;
        expect(typeof item[field], `${type}/${String(item.slug)}: put quotes around ${field}`).toBe("string");
      }
    }
  });

  it("gives an update a kind the feed can show, and no other type one", () => {
    for (const type of ALL_TYPES) {
      const kinds = type === "updates" ? ["note", "link", "milestone"] : [undefined];
      for (const item of load(type)) expect(kinds, `${type}/${String(item.slug)}: updateType`).toContain(item.updateType);
    }
  });

  // The order is worked out here a second time, from the rule as the documents
  // state it, and a stable sort by it must leave the loader's list as it is.
  it.each(ALL_TYPES)("%s: pins lead in ascending order and the section's policy orders the rest", (type) => {
    const items = load(type);
    const pin = (item: Loose) => (Number.isFinite(Number(item.pin)) ? Number(item.pin) : Infinity);
    const time = (item: Loose) => {
      const value = item[DATED[type] ?? "date"];
      const read = DATED[type] === "year" ? parseInt(String(value || "0"), 10) : new Date((value as string) || 0).getTime();
      return Number.isNaN(read) ? 0 : read;
    };
    const chronological = (orderingFor(type) ?? (DATED[type] ? "chronological" : "alphabetical")) === "chronological";
    const byPolicy = (a: Loose, b: Loose) =>
      chronological ? time(b) - time(a) : String(a.title).localeCompare(String(b.title));
    const sorted = [...items].sort((a, b) =>
      pin(a) === pin(b) ? (pin(a) === Infinity ? byPolicy(a, b) : 0) : pin(a) - pin(b)
    );
    expect(items.map((i) => i.id)).toEqual(sorted.map((i) => i.id));
  });

  it("names its owner", () => {
    expect(loadSettings().name, "src/content/settings/profile.md needs a name").toBeTruthy();
  });
});

describe("orderingFor", () => {
  it("knows no order for a section nobody seeded", () => {
    expect(orderingFor("no-such-section")).toBeUndefined();
  });
});

describe("readSeedFile", () => {
  const read = (type: ContentType, frontmatter: string, name = "the-file") =>
    readSeedFile(type, `/src/content/x/${name}.md`, `---\n${frontmatter}\n---\n\nThe text.\n`) as unknown as Loose;

  it("takes the slug from the file's name, and from the frontmatter where it gives one", () => {
    expect(read("projects", "title: A").slug).toBe("the-file");
    expect(read("projects", "title: A\nslug: another").slug).toBe("another");
  });

  it("heads an item by its title, its city or its name, in that order", () => {
    expect(read("trips", "city: Erbil").title).toBe("Erbil");
    expect(read("references", "name: Wren").title).toBe("Wren");
    expect(read("projects", "role: Keeper").title).toBe("Untitled");
  });

  it("keeps a garden note's own type as its kind, and the collection as its type", () => {
    expect(read("posts", "title: A\ntype: List")).toMatchObject({ type: "posts", postType: "List" });
    expect(read("books", "title: A\ntype: List").postType).toBeUndefined();
  });

  it("takes an update that names no subtype for a note", () => {
    expect(read("updates", 'date: "2026-01-02"').updateType).toBe("note");
    expect(read("updates", "updateType: link").updateType).toBe("link");
  });

  it("reads tags that are no list as none", () => {
    expect(read("projects", "title: A\ntags: one").tags).toEqual([]);
  });

  it("names the file whose frontmatter no parser can read, and says why", () => {
    expect(() => read("blog", 'title: "The "Field" Guide"')).toThrow(/\/src\/content\/x\/the-file\.md: .*mapping/);
  });

  it("names the file whose frontmatter breaks the contract", () => {
    expect(() => read("experience", "title: A\nemploymentType: gig")).toThrow(/\/src\/content\/x\/the-file\.md: employmentType/);
  });
});
