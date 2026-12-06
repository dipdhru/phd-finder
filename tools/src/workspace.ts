#!/usr/bin/env bun
// PhD Finder workspace CLI, used by the /scrape, /rank, /apply and /status
// commands. State lives in workspace/ (git-ignored; override with
// PHD_FINDER_WORKSPACE) and searches in search-config.json (git-ignored;
// copy search-config.example.json).
//
//   bun run tools/src/workspace.ts scrape [--config path]
//   bun run tools/src/workspace.ts list [--status s] [--limit n]
//   bun run tools/src/workspace.ts mark <key> <status> [--score n] [--note text]
//   bun run tools/src/workspace.ts status

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { join, resolve } from "path"
import { ConfigError, STATUSES, appendDay, list, mark, parseConfig, scrape, upcoming, type Seen, type Status } from "./lib.js"

const ROOT = resolve(import.meta.dir, "../..")
const WORKSPACE = process.env.PHD_FINDER_WORKSPACE ?? join(ROOT, "workspace")
const SEEN = join(WORKSPACE, "seen.json")

/** Today in Berlin, where the deadlines are read. */
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" })

function fail(error: string): never {
  process.stderr.write(JSON.stringify({ error }) + "\n")
  process.exit(1)
}

function loadSeen(): Seen {
  if (!existsSync(SEEN)) return {}
  try {
    return JSON.parse(readFileSync(SEEN, "utf8")) as Seen
  } catch {
    fail(`${SEEN} is not valid JSON - fix or remove it`)
  }
}

/** Write via a temp file and rename, so an interrupted run never leaves half a file. */
function saveSeen(seen: Seen): void {
  mkdirSync(WORKSPACE, { recursive: true })
  writeFileSync(`${SEEN}.tmp`, JSON.stringify(seen, null, 2) + "\n")
  renameSync(`${SEEN}.tmp`, SEEN)
}

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(`--${name}`)
  if (i < 0) return undefined
  const v = args[i + 1]
  if (v === undefined || v.startsWith("--")) fail(`--${name} needs a value`)
  return v
}

function status(raw: string | undefined): Status | undefined {
  if (raw === undefined) return undefined
  if (!(STATUSES as readonly string[]).includes(raw)) fail(`status must be one of ${STATUSES.join(", ")}`)
  return raw as Status
}

/** Run one source skill's CLI from the repo root; its JSON goes to stdout, errors to stderr. */
async function runSkill(source: string, args: string[]): Promise<string> {
  const cli = join(ROOT, ".agents/skills", source, "cli/src/cli.ts")
  if (!existsSync(cli)) throw new Error(`no skill CLI at .agents/skills/${source}/cli/src/cli.ts`)
  const p = Bun.spawn(["bun", "run", cli, ...args], { cwd: ROOT, stdout: "pipe", stderr: "pipe" })
  const [out, err, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited])
  if (code !== 0) {
    let msg = err.trim()
    try {
      msg = (JSON.parse(msg) as { error?: string }).error ?? msg
    } catch {}
    throw new Error(msg || `exit ${code}`)
  }
  return out
}

const compact = (e: Seen[string]) => ({
  key: e.key, kind: e.kind, title: e.title, org: e.org, location: e.location,
  deadline: e.deadline, deadlineStatus: e.deadlineStatus, url: e.url, status: e.status, score: e.score, note: e.note,
})

async function main(): Promise<void> {
  const [cmd, ...args] = process.argv.slice(2)
  if (cmd === "scrape") {
    const path = flag(args, "config") ?? process.env.PHD_FINDER_CONFIG ?? join(ROOT, "search-config.json")
    if (!existsSync(path)) fail(`no search config at ${path} - copy search-config.example.json to search-config.json and edit it`)
    let config
    try {
      config = parseConfig(readFileSync(path, "utf8"))
    } catch (e) {
      fail(e instanceof ConfigError ? e.message : String(e))
    }
    const day = today()
    const out = await scrape(config, runSkill, loadSeen(), day)
    saveSeen(out.seen)
    mkdirSync(join(WORKSPACE, "scrapes"), { recursive: true })
    const dayFile = join(WORKSPACE, "scrapes", `${day}.json`)
    let previous: ReturnType<typeof compact>[] | null = null
    try {
      previous = existsSync(dayFile) ? JSON.parse(readFileSync(dayFile, "utf8")) : null
    } catch {
      previous = null // an unreadable day file is replaced, not fatal: seen.json holds the real state
    }
    writeFileSync(dayFile, JSON.stringify(appendDay(previous, out.added.map(compact)), null, 2) + "\n")
    process.stdout.write(JSON.stringify({ added: out.added.map(compact), errors: out.errors, total: Object.keys(out.seen).length }, null, 2) + "\n")
    return
  }
  if (cmd === "list") {
    const limitRaw = flag(args, "limit")
    const limit = limitRaw === undefined ? undefined : Number(limitRaw)
    if (limit !== undefined && (!Number.isInteger(limit) || limit < 1)) fail("--limit must be a whole number from 1")
    process.stdout.write(JSON.stringify(list(loadSeen(), { status: status(flag(args, "status")), limit }).map(compact), null, 2) + "\n")
    return
  }
  if (cmd === "mark") {
    const [key, st] = args
    if (!key || !st) fail("usage: mark <key> <status> [--score n] [--note text]")
    const scoreRaw = flag(args, "score")
    const score = scoreRaw === undefined ? undefined : Number(scoreRaw)
    if (score !== undefined && (!Number.isFinite(score) || score < 0 || score > 100)) fail("--score must be a number from 0 to 100")
    let next: Seen
    try {
      next = mark(loadSeen(), key, status(st)!, { score, note: flag(args, "note") }, today())
    } catch (e) {
      fail(e instanceof Error ? e.message : String(e))
    }
    saveSeen(next)
    process.stdout.write(JSON.stringify(compact(next[key])) + "\n")
    return
  }
  if (cmd === "status") {
    const seen = loadSeen()
    const counts: Record<string, number> = {}
    for (const e of Object.values(seen)) counts[e.status] = (counts[e.status] ?? 0) + 1
    process.stdout.write(JSON.stringify({ today: today(), counts, upcoming: upcoming(seen, today()).map(compact) }, null, 2) + "\n")
    return
  }
  fail(`unknown command "${cmd ?? ""}" - use scrape, list, mark or status`)
}

await main()
