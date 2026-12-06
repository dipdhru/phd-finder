import { describe, expect, test } from "bun:test";
import { join } from "path";
import {
  ConfigError,
  list,
  mark,
  merge,
  normalize,
  parseConfig,
  scrape,
  upcoming,
  type Entry,
  type Runner,
} from "../src/lib";

const fixture = (name: string) => Bun.file(join(import.meta.dir, "fixtures", name)).text();
const TODAY = "2026-12-06";

describe("parseConfig", () => {
  test("accepts searches with a skill name and CLI args", () => {
    const c = parseConfig(JSON.stringify({ profile: "/p.md", searches: [{ source: "daad-search", args: ["search", "-q", "health"] }] }));
    expect(c.searches).toHaveLength(1);
    expect(c.profile).toBe("/p.md");
  });

  test("rejects a missing search list, a bad skill name and non-string args", () => {
    expect(() => parseConfig("{}")).toThrow(ConfigError);
    expect(() => parseConfig(JSON.stringify({ searches: [{ source: "../evil", args: [] }] }))).toThrow(ConfigError);
    expect(() => parseConfig(JSON.stringify({ searches: [{ source: "daad-search", args: [1] }] }))).toThrow(ConfigError);
    expect(() => parseConfig("not json")).toThrow(ConfigError);
  });
});

describe("normalize", () => {
  test("a DAAD result becomes a programme with its deadline status", async () => {
    const r = JSON.parse(await fixture("daad.json")).results[0];
    const e = normalize("daad-search", r, TODAY);
    expect(e.key).toBe(`daad-search:${r.id}`);
    expect(e.kind).toBe("programme");
    expect(e.title).toBe(r.title);
    expect(e.org).toBe(r.company);
    expect(e.deadlineStatus).toBe(r.deadlineStatus);
    expect(e.status).toBe("new");
    expect(e.firstSeen).toBe(TODAY);
  });

  test("a EURAXESS result becomes a position", async () => {
    const r = JSON.parse(await fixture("euraxess.json")).results[0];
    const e = normalize("euraxess-search", r, TODAY);
    expect(e.kind).toBe("position");
    expect(e.url).toBe(r.url);
    expect(e.deadline).toBe(r.deadline);
  });
});

const entry = (key: string, over: Partial<Entry> = {}): Entry => ({
  key, source: key.split(":")[0], id: key.split(":")[1], title: key, org: null, location: null,
  deadline: null, deadlineStatus: null, url: `https://x/${key}`, kind: "position",
  firstSeen: TODAY, updated: TODAY, status: "new", ...over,
});

describe("merge", () => {
  test("adds unseen entries as new and keeps the status of ones already seen", () => {
    const seen = { "a:1": entry("a:1", { status: "skipped", firstSeen: "2026-11-01" }) };
    const { seen: next, added } = merge(seen, [entry("a:1", { deadline: "2027-01-01" }), entry("a:2")]);
    expect(added.map((e) => e.key)).toEqual(["a:2"]);
    expect(next["a:1"].status).toBe("skipped");
    expect(next["a:1"].firstSeen).toBe("2026-11-01");
    expect(next["a:1"].deadline).toBe("2027-01-01");
    expect(next["a:2"].status).toBe("new");
  });

  test("an entry repeated in one batch is added once", () => {
    expect(merge({}, [entry("a:1"), entry("a:1")]).added).toHaveLength(1);
  });
});

describe("mark, list and upcoming", () => {
  test("mark sets status, score and note, and rejects unknown keys and statuses", () => {
    const seen = { "a:1": entry("a:1") };
    const next = mark(seen, "a:1", "shortlisted", { score: 82, note: "fits" }, "2026-12-07");
    expect(next["a:1"]).toMatchObject({ status: "shortlisted", score: 82, note: "fits", updated: "2026-12-07" });
    expect(() => mark(seen, "a:9", "skipped", {}, TODAY)).toThrow();
    expect(() => mark(seen, "a:1", "maybe" as never, {}, TODAY)).toThrow();
  });

  test("list filters by status and orders by deadline, unknown deadlines last", () => {
    const seen = {
      "a:1": entry("a:1", { deadline: "2027-05-01" }),
      "a:2": entry("a:2", { deadline: null }),
      "a:3": entry("a:3", { deadline: "2027-01-15" }),
      "a:4": entry("a:4", { status: "skipped", deadline: "2026-12-20" }),
    };
    expect(list(seen, { status: "new" }).map((e) => e.key)).toEqual(["a:3", "a:1", "a:2"]);
    expect(list(seen, { status: "new", limit: 1 }).map((e) => e.key)).toEqual(["a:3"]);
  });

  test("upcoming shows shortlisted, applying and ranked entries with a deadline still ahead", () => {
    const seen = {
      "a:1": entry("a:1", { status: "shortlisted", deadline: "2027-03-15" }),
      "a:2": entry("a:2", { status: "applying", deadline: "2026-12-07" }),
      "a:3": entry("a:3", { status: "shortlisted", deadline: "2026-12-01" }),
      "a:4": entry("a:4", { status: "skipped", deadline: "2027-01-01" }),
      "a:5": entry("a:5", { status: "ranked", deadline: null }),
    };
    expect(upcoming(seen, TODAY).map((e) => e.key)).toEqual(["a:2", "a:1"]);
  });
});

describe("scrape", () => {
  test("runs every search, merges results and records a failed source without stopping", async () => {
    const daad = await fixture("daad.json");
    const runner: Runner = async (source) => {
      if (source === "euraxess-search") throw new Error("site down");
      return daad;
    };
    const config = parseConfig(JSON.stringify({ searches: [
      { source: "daad-search", args: ["search"] },
      { source: "euraxess-search", args: ["search", "-c", "germany"] },
    ] }));
    const out = await scrape(config, runner, {}, TODAY);
    expect(out.added.length).toBe(JSON.parse(daad).results.length);
    expect(out.errors).toEqual([{ source: "euraxess-search", error: "site down" }]);
    expect(Object.keys(out.seen)).toHaveLength(out.added.length);
  });

  test("a second run over the same results adds nothing", async () => {
    const daad = await fixture("daad.json");
    const config = parseConfig(JSON.stringify({ searches: [{ source: "daad-search", args: ["search"] }] }));
    const first = await scrape(config, async () => daad, {}, TODAY);
    const second = await scrape(config, async () => daad, first.seen, TODAY);
    expect(second.added).toEqual([]);
  });

  test("output that isn't the search JSON is recorded as an error", async () => {
    const config = parseConfig(JSON.stringify({ searches: [{ source: "daad-search", args: ["search"] }] }));
    const out = await scrape(config, async () => "<html>", {}, TODAY);
    expect(out.errors[0].source).toBe("daad-search");
    expect(out.added).toEqual([]);
  });
});

describe("appendDay", () => {
  test("a later same-day run adds to the day's list instead of replacing it", async () => {
    const { appendDay } = await import("../src/lib");
    const first = [{ key: "a:1" }, { key: "a:2" }];
    expect(appendDay(first, [])).toEqual(first);
    expect(appendDay(first, [{ key: "a:3" }, { key: "a:1" }]).map((e) => e.key)).toEqual(["a:1", "a:2", "a:3"]);
    expect(appendDay(null, [{ key: "a:9" }]).map((e) => e.key)).toEqual(["a:9"]);
  });
});
