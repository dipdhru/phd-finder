// PhD Finder workspace: runs the source skills, merges their results into one
// record per programme or position, dedupes across runs, and tracks each one's
// status and deadline. The state lives in workspace/ (git-ignored: it is
// personal). Pure functions here; file and process I/O in workspace.ts.

export class ConfigError extends Error {}

export interface Search {
  /** A skill folder in .agents/skills/, e.g. "daad-search". */
  source: string
  /** CLI arguments for that skill, e.g. ["search", "-q", "health"]. JSON output is the CLIs' default. */
  args: string[]
}

export interface Config {
  /** Candidate profile to judge eligibility against (read by /rank and /apply). */
  profile?: string
  /** Private academic record (marks, credits), never committed. */
  privateRecord?: string
  searches: Search[]
}

export const STATUSES = ["new", "ranked", "shortlisted", "skipped", "applying", "applied", "rejected", "offer"] as const
export type Status = (typeof STATUSES)[number]

export interface Entry {
  /** `${source}:${id}`: stable across runs. */
  key: string
  source: string
  id: string
  title: string
  org: string | null
  location: string | null
  deadline: string | null
  /** DAAD only: open / past / unknown. */
  deadlineStatus: string | null
  url: string
  /** A programme to enrol in (DAAD) or a position to apply for (EURAXESS, jobs.ac.uk). */
  kind: "programme" | "position"
  firstSeen: string
  updated: string
  status: Status
  score?: number
  note?: string
}

export type Seen = Record<string, Entry>

/** Runs one skill's CLI with the given args and returns its stdout. */
export type Runner = (source: string, args: string[]) => Promise<string>

const SOURCE = /^[a-z0-9]+(?:-[a-z0-9]+)*-search$/

export function parseConfig(text: string): Config {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new ConfigError("search config is not valid JSON")
  }
  const c = raw as Partial<Config>
  if (!c || !Array.isArray(c.searches) || c.searches.length === 0) throw new ConfigError("search config needs a non-empty `searches` list")
  for (const s of c.searches) {
    if (!s || typeof s.source !== "string" || !SOURCE.test(s.source)) {
      throw new ConfigError(`search source must be a skill name like "daad-search", got ${JSON.stringify(s?.source)}`)
    }
    if (!Array.isArray(s.args) || s.args.some((a) => typeof a !== "string")) {
      throw new ConfigError(`search args for ${s.source} must be a list of strings`)
    }
  }
  for (const k of ["profile", "privateRecord"] as const) {
    if (c[k] !== undefined && typeof c[k] !== "string") throw new ConfigError(`\`${k}\` must be a file path`)
  }
  return { profile: c.profile, privateRecord: c.privateRecord, searches: c.searches }
}

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null)

/** One source result as a workspace entry. */
export function normalize(source: string, r: Record<string, unknown>, today: string): Entry {
  const id = String(r.id ?? "")
  return {
    key: `${source}:${id}`,
    source,
    id,
    title: str(r.title) ?? "(untitled)",
    org: str(r.company),
    location: str(r.location),
    deadline: str(r.deadline),
    deadlineStatus: str(r.deadlineStatus),
    url: str(r.url) ?? "",
    kind: source === "daad-search" ? "programme" : "position",
    firstSeen: today,
    updated: today,
    status: "new",
  }
}

/** Add unseen entries as new; refresh the listing fields of seen ones but keep their status and history. */
export function merge(seen: Seen, incoming: Entry[]): { seen: Seen; added: Entry[] } {
  const next: Seen = { ...seen }
  const added: Entry[] = []
  for (const e of incoming) {
    const old = next[e.key]
    if (old) {
      next[e.key] = { ...old, title: e.title, org: e.org, location: e.location, deadline: e.deadline, deadlineStatus: e.deadlineStatus, url: e.url }
    } else {
      next[e.key] = e
      added.push(e)
    }
  }
  return { seen: next, added }
}

export function mark(seen: Seen, key: string, status: Status, opts: { score?: number; note?: string }, today: string): Seen {
  const old = seen[key]
  if (!old) throw new Error(`no entry ${key} in the workspace`)
  if (!(STATUSES as readonly string[]).includes(status)) throw new Error(`status must be one of ${STATUSES.join(", ")}`)
  const e: Entry = { ...old, status, updated: today }
  if (opts.score !== undefined) e.score = opts.score
  if (opts.note !== undefined) e.note = opts.note
  return { ...seen, [key]: e }
}

const byDeadline = (a: Entry, b: Entry) =>
  a.deadline === b.deadline ? a.key.localeCompare(b.key) : a.deadline === null ? 1 : b.deadline === null ? -1 : a.deadline.localeCompare(b.deadline)

export function list(seen: Seen, opts: { status?: Status; limit?: number }): Entry[] {
  const rows = Object.values(seen)
    .filter((e) => !opts.status || e.status === opts.status)
    .sort(byDeadline)
  return opts.limit !== undefined ? rows.slice(0, opts.limit) : rows
}

/** What still needs action: ranked, shortlisted or in-progress entries whose deadline hasn't passed. */
export function upcoming(seen: Seen, today: string): Entry[] {
  return Object.values(seen)
    .filter((e) => ["ranked", "shortlisted", "applying"].includes(e.status) && e.deadline !== null && e.deadline >= today)
    .sort(byDeadline)
}

/** A day's "added" list after another run that day: earlier entries kept, new keys appended once. */
export function appendDay<T extends { key: string }>(previous: T[] | null, added: T[]): T[] {
  const out = [...(previous ?? [])]
  const keys = new Set(out.map((e) => e.key))
  for (const e of added) {
    if (keys.has(e.key)) continue
    keys.add(e.key)
    out.push(e)
  }
  return out
}

export async function scrape(
  config: Config,
  runner: Runner,
  seen: Seen,
  today: string,
): Promise<{ seen: Seen; added: Entry[]; errors: { source: string; error: string }[] }> {
  const errors: { source: string; error: string }[] = []
  let state = seen
  const added: Entry[] = []
  for (const s of config.searches) {
    try {
      const out = JSON.parse(await runner(s.source, s.args)) as { results?: unknown }
      if (!Array.isArray(out.results)) throw new Error("output has no results list")
      const entries = out.results
        .filter((r): r is Record<string, unknown> => !!r && typeof r === "object" && "id" in r)
        .map((r) => normalize(s.source, r, today))
      const m = merge(state, entries)
      state = m.seen
      added.push(...m.added)
    } catch (e) {
      errors.push({ source: s.source, error: e instanceof SyntaxError ? "output was not JSON" : e instanceof Error ? e.message : String(e) })
    }
  }
  return { seen: state, added, errors }
}
