// Programme detail page: a server-rendered <dt>/<dd> list. The title is the
// page <title> minus DAAD's suffix; the university is the header subtitle.
// Anchors verified on 2026-11-26 (see url-reference.md).

import { BASE, clean, cleanMultiline } from "./helpers.js"

export interface RequirementSignals {
  /** Subject phrase after "Bachelor's degree in", e.g. "Computer Science or a related subject". */
  bachelorSubject: string | null
  englishLevel: string | null
  englishCertificate: boolean
  ielts: string | null
  toefl: string | null
  /** false when no German is needed, a CEFR level when one is named, null when unclear. */
  germanRequired: string | false | null
  uniAssist: boolean
  combinedPhd: boolean | null
}

/** One "valid for applicants from … For the … semester: from - to" entry. Dates are as DAAD writes them, without a year. */
export interface ApplicationWindow {
  applicants: "all" | "EU" | "non-EU"
  /** "any" when DAAD names no semester. */
  semester: "winter" | "summer" | "any"
  from: string | null
  to: string | null
}

// Seen on live pages (2026-11-29 / 12-01): the applicant group can list several
// groups ("EU countries non-EU countries"), the semester can be missing ("all
// countries 15 March - 15 May"), and dates can carry a year ("15 April 2027 -
// 31 May 2027").
const WINDOW =
  /valid for applicants from:\s*((?:(?:all|non-EU|EU) countries\s*)+)(?:For the (winter|summer) semester:\s*)?(.+?)(?=\s*The following is valid|$)/gi
const DATE = String.raw`\d{1,2}\s+[A-Za-z]+(?:\s+\d{4})?`
const RANGE = new RegExp(`^(?:(${DATE})\\s*[-–]\\s*)?(?:until\\s+)?(${DATE})`, "i")

/** Which applicants a "valid for applicants from: …" group covers. */
function applicantsOf(who: string): ApplicationWindow["applicants"] {
  const groups = new Set([...who.matchAll(/(all|non-EU|EU) countries/gi)].map((m) => m[1].toLowerCase()))
  if (groups.has("all") || (groups.has("eu") && groups.has("non-eu"))) return "all"
  return groups.has("non-eu") ? "non-EU" : "EU"
}

/**
 * Structured windows from the Application periods text. Free text such as
 * "Mid-April until end of May" yields none: the text itself stays in
 * `applicationPeriods` for the reader.
 */
export function applicationWindows(text: string | null): ApplicationWindow[] {
  if (!text) return []
  const out: ApplicationWindow[] = []
  for (const [, who, semester, range] of text.matchAll(WINDOW)) {
    const m = range.trim().match(RANGE)
    if (!m) continue
    out.push({
      applicants: applicantsOf(who),
      semester: (semester?.toLowerCase() ?? "any") as ApplicationWindow["semester"],
      from: m[1] ?? null,
      to: m[2],
    })
  }
  return out
}

/**
 * The closing date that applies to a non-EU applicant: per semester a non-EU
 * window, else an all-countries one; `any` holds a window that names no semester.
 */
export function nonEuDeadline(windows: ApplicationWindow[]): { winter: string | null; summer: string | null; any: string | null } {
  const pick = (semester: ApplicationWindow["semester"]) =>
    windows.find((w) => w.semester === semester && w.applicants === "non-EU")?.to ??
    windows.find((w) => w.semester === semester && w.applicants === "all")?.to ??
    null
  return { winter: pick("winter"), summer: pick("summer"), any: pick("any") }
}

export interface ProgrammeDetail {
  id: string
  title: string
  company: string | null
  location: string | null
  country: "Germany"
  url: string
  degree: string | null
  cooperation: string | null
  teachingLanguage: string | null
  duration: string | null
  beginning: string | null
  applicationPeriods: string | null
  applicationWindows: ApplicationWindow[]
  /** The deadline for a non-EU applicant: the search's headline date can be the EU one. */
  nonEuDeadline: { winter: string | null; summer: string | null; any: string | null }
  tuitionFees: string | null
  semesterContribution: string | null
  costsOfLiving: string | null
  admissionRequirements: string | null
  germanSkills: string | null
  englishSkills: string | null
  submitVia: string | null
  requirementSignals: RequirementSignals
}

const COMBINED_PHD = "Combined Master's degree / PhD programme"

// "(e.g. Bachelor's degree) in X", "Bachelor's degree (BSc) in X", "Bachelor's degree
// or equivalent degree in X". The subject ends at a line break (one list item per
// line), a bracket such as "(e.g. …", or the next sentence.
const SUBJECT =
  /(\b(?:their|your)\s+)?Bachelor['’]?s degree\)?(?:\s*\([^)]*\))?(?:\s+or (?:an )?equivalent(?: degree)?)?\s+in\s+([^.;:\n(]{3,160}?)(?=\s+(?:Proof|with|and proof)\b|\s*\(|[.;:\n]|$)/gi
// Where a degree was earned, not what it was in: "applicants who have obtained
// their Bachelor's degree in India, Bangladesh or Pakistan must provide GRE results".
const COUNTRY =
  /^(?:India|Bangladesh|Pakistan|China|Nigeria|Ghana|Iran|Vietnam|Nepal|Sri Lanka|Germany|the EU|an? (?:EU|non-EU|foreign) country|another country)\b/i

/** The first stated bachelor's subject, skipping sentences about the country the degree is from. */
function bachelorSubjectOf(text: string | null): string | null {
  for (const m of (text ?? "").matchAll(SUBJECT)) {
    const subject = m[2].trim()
    if (m[1] || COUNTRY.test(subject)) continue
    return subject
  }
  return null
}

/** Hints for the applicant to check, not an admission verdict. */
export function requirementSignals(
  d: Omit<ProgrammeDetail, "requirementSignals" | "applicationWindows" | "nonEuDeadline"> & { combinedPhdText?: string | null },
): RequirementSignals {
  // "(e.g. Bachelor's degree) in X" or "Bachelor's degree (BSc) in X"; the
  // subject ends at a line break (one list item per line), a bracket such as
  // "(e.g. …", or the next sentence.
  const subject = bachelorSubjectOf(d.admissionRequirements)
  const english = d.englishSkills ?? ""
  const german = d.germanSkills ?? ""
  const combined = (d.combinedPhdText ?? "").trim().toLowerCase()
  // A named German level or test always wins: "not required for admission, but
  // B1 by the second semester" still needs German.
  const germanLevel = german.match(/\b([ABC][12])\b/)?.[1] ?? german.match(/\b(DSH(?:-\d)?|TestDaF|telc)\b/i)?.[1] ?? null
  const germanNone = /no minimum language level|not required/i.test(german) || /^\s*none\.?\s*$/i.test(german)
  return {
    bachelorSubject: subject ? subject.trim() : null,
    englishLevel: english.match(/\b(B1|B2|C1|C2)\b/)?.[1] ?? null,
    englishCertificate:
      /\bcertificate\b|\bIELTS\b|\bTOEFL\b|\bCambridge\b|\bPTE\b/i.test(english) &&
      !/\bno (?:language )?certificate\b|\bcertificate (?:is )?not required\b/i.test(english),
    // Each score is read right after its own test name, so "IELTS 6.5 or TOEFL iBT: 88" can't swap them.
    ielts: english.match(/\bIELTS(?:\s+Academic)?\s*(?:\([^)]*\))?\s*:?\s*(\d(?:\.\d)?)\b/i)?.[1] ?? null,
    toefl: english.match(/\bTOEFL(?:\s+iBT)?(?:\s+Home Edition)?\s*(?:\([^)]*\))?\s*:?\s*(\d{2,3})\b/i)?.[1] ?? null,
    germanRequired: germanLevel ?? (germanNone ? false : null),
    uniAssist: /uni-assist/i.test([d.applicationPeriods, d.submitVia, d.admissionRequirements].join(" ")),
    combinedPhd: combined === "yes" ? true : combined === "no" ? false : null,
  }
}

/** Label → raw value HTML of each <dt>/<dd> pair; the first occurrence of a label wins. */
function definitions(html: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const [, dt, dd] of html.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi)) {
    const label = clean(dt)
    if (label && !out.has(label)) out.set(label, dd)
  }
  return out
}

export function parseDetail(html: string, id: string): ProgrammeDetail | null {
  const defs = definitions(html)
  if (defs.size === 0) return null
  const get = (label: string) => clean(defs.get(label) ?? "") || null
  // Lists keep one item per line, so requirements stay readable and a subject
  // capture can't run into the next item.
  const lines = (label: string) => cleanMultiline(defs.get(label) ?? "") || null

  const pageTitle = clean(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? "").replace(/\s+-\s+International Programmes\s+-\s+DAAD$/i, "")
  const subtitle = html.match(/class="c-detail-header__subtitle[^"]*"[^>]*>([\s\S]*?)<\/h[1-6]>/i)?.[1]
  const company = subtitle ? clean(subtitle).split("•")[0].trim() || null : null

  const base = {
    id,
    title: pageTitle || `Programme ${id}`,
    company,
    location: get("Course location"),
    country: "Germany" as const,
    url: `${BASE}/deutschland/studienangebote/international-programmes/en/detail/${id}/`,
    degree: get("Degree"),
    cooperation: get("In cooperation with"),
    teachingLanguage: get("Teaching language"),
    duration: get("Programme duration"),
    beginning: get("Beginning"),
    applicationPeriods: get("Application periods"),
    tuitionFees: get("Tuition fees per semester"),
    semesterContribution: get("Semester contribution"),
    costsOfLiving: get("Costs of living"),
    admissionRequirements: lines("Academic admission requirements"),
    germanSkills: lines("German language skills"),
    englishSkills: lines("English language skills"),
    submitVia: get("Submit application via"),
  }
  const windows = applicationWindows(base.applicationPeriods)
  return {
    ...base,
    applicationWindows: windows,
    nonEuDeadline: nonEuDeadline(windows),
    requirementSignals: requirementSignals({ ...base, combinedPhdText: get(COMBINED_PHD) }),
  }
}
