import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "path";

const CLI = join(import.meta.dir, "../src/workspace.ts");
let dir = "";

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "phd-finder-ws-"));
  const e = (key: string, over: object) => ({
    key, source: key.split(":")[0], id: key.split(":")[1], title: `T ${key}`, org: "Uni", location: "Berlin",
    deadline: null, deadlineStatus: null, url: `https://x/${key}`, kind: "programme",
    firstSeen: "2026-12-01", updated: "2026-12-01", status: "new", ...over,
  });
  writeFileSync(join(dir, "seen.json"), JSON.stringify({
    "daad-search:1": e("daad-search:1", { deadline: "2099-03-15" }),
    "daad-search:2": e("daad-search:2", { deadline: "2099-01-10" }),
  }));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

async function run(args: string[]) {
  const p = Bun.spawn(["bun", "run", CLI, ...args], { env: { ...process.env, PHD_FINDER_WORKSPACE: dir }, stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
  return { out, err, code };
}

test("list --status new returns entries ordered by deadline", async () => {
  const r = await run(["list", "--status", "new"]);
  expect(r.code).toBe(0);
  expect(JSON.parse(r.out).map((e: { key: string }) => e.key)).toEqual(["daad-search:2", "daad-search:1"]);
});

test("mark updates the saved state", async () => {
  const r = await run(["mark", "daad-search:1", "shortlisted", "--score", "80", "--note", "good fit"]);
  expect(r.code).toBe(0);
  const saved = JSON.parse(readFileSync(join(dir, "seen.json"), "utf8"));
  expect(saved["daad-search:1"]).toMatchObject({ status: "shortlisted", score: 80, note: "good fit" });
});

test("status lists what is coming up and counts by status", async () => {
  await run(["mark", "daad-search:1", "shortlisted"]);
  const r = await run(["status"]);
  const s = JSON.parse(r.out);
  expect(s.upcoming.map((e: { key: string }) => e.key)).toEqual(["daad-search:1"]);
  expect(s.counts).toEqual({ new: 1, shortlisted: 1 });
});

test("bad input exits 1 with a JSON error and changes nothing", async () => {
  for (const args of [["mark", "daad-search:9", "skipped"], ["mark", "daad-search:1", "maybe"], ["list", "--status", "nope"], ["frobnicate"]]) {
    const r = await run(args);
    expect(r.code).toBe(1);
    expect(JSON.parse(r.err).error).toBeTruthy();
  }
  expect(JSON.parse(readFileSync(join(dir, "seen.json"), "utf8"))["daad-search:1"].status).toBe("new");
});

test("scrape without a config explains how to create one", async () => {
  const r = await run(["scrape", "--config", join(dir, "missing.json")]);
  expect(r.code).toBe(1);
  expect(JSON.parse(r.err).error).toContain("search-config.example.json");
});
