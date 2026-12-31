// Draws every page of the site with the record this repository carries,
// whoever's record it is, and once more with entries that leave out all an
// entry may leave out. The deploy runs it before it publishes, so content a
// page cannot draw stops there and not in front of a visitor.

import { text } from "node:stream/consumers";
import { prerenderToNodeStream } from "react-dom/static";
import { StaticRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { AppProviders } from "@/app/providers";
import { AppShell } from "@/app/router";
import { buildShelves, loadInitialData, type Book, type ContentType, type MediaItem } from "@/entities/record";
import { readSeedFile } from "@/entities/record/seed";
import { PORTFOLIO_CONTENT_TYPES } from "@/features/portfolio-export";
import { NAV_GROUPS } from "@/shared/config";
import { installLocalStorageMock } from "@/shared/testing/localStorageMock";

const under = (path: string, type: ContentType) => loadInitialData(type).map(({ slug }) => `${path}/${slug}`);

const SITE_MAP = NAV_GROUPS.flatMap(({ items }) => items.map(({ path }) => path));
const NO_PAGE = "404 · No record";

const PAGES = [
  ...SITE_MAP,
  ...under("/blog", "blog"),
  ...under("/garden", "posts"),
  ...under("/travel/country", "countries"),
  ...under("/travel/city", "trips"),
  ...buildShelves(loadInitialData("books") as Book[], loadInitialData("media") as MediaItem[]).map(
    ({ slug }) => `/library/${slug}`
  ),
  "/no-such-page",
];

// The page React draws at one address, once everything it loads late has arrived, and whatever stopped it on the way.
async function draw(path: string): Promise<{ html: string; errors: string[] }> {
  const errors: string[] = [];
  const site = (
    <AppProviders>
      <StaticRouter location={path}>
        <AppShell />
      </StaticRouter>
    </AppProviders>
  );
  const { prelude } = await prerenderToNodeStream(site, { onError: (error) => void errors.push(String(error)) });
  return { html: await text(prelude), errors };
}

beforeEach(() => {
  installLocalStorageMock();
});

describe("the committed record", () => {
  it.each(PAGES)("is drawn at %s", async (path) => {
    const { html, errors } = await draw(path);
    expect(errors).toEqual([]);
    expect(html, "the page stands inside the site's own frame").toContain('id="site-footer"');
  });
});

describe("an entry whose file gives nothing but a title", () => {
  // One such entry is all there is of each collection, saved in this browser in the committed record's place.
  beforeEach(() => {
    const saved = installLocalStorageMock();
    for (const type of PORTFOLIO_CONTENT_TYPES) {
      const entry = readSeedFile(type, `/src/content/${type}/bare.md`, "---\ntitle: Bare\n---\n");
      saved.set(`os_content_${type}`, JSON.stringify([entry]));
    }
  });

  it.each([
    ...SITE_MAP, "/blog/bare", "/garden/bare", "/travel/country/bare", "/travel/city/bare", "/library/books", "/library/other",
  ])("does not stop the page at %s", async (path) => {
    const { html, errors } = await draw(path);
    expect(errors).toEqual([]);
    expect(html).not.toContain(NO_PAGE);
  });
});

describe("the site map", () => {
  it("answers an address nobody gave a page with the page that says so", async () => {
    expect((await draw("/no-such-page")).html).toContain(NO_PAGE);
  });

  it.each(SITE_MAP)("leads to a page of its own at %s", async (path) => {
    expect((await draw(path)).html).not.toContain(NO_PAGE);
  });
});
