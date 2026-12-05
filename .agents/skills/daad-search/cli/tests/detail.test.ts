import { describe, expect, test } from "bun:test";
import { normalizeId } from "../src/commands/detail";
import { parseDetail, requirementSignals } from "../src/parse-detail";
import { err, fixture, html, runCLI, runWithServer } from "./helpers";

const DETAIL_PATH = "/deutschland/studienangebote/international-programmes/en/detail/5252/";

describe("parseDetail", () => {
  test("parseDetail reads the Digital Health fixture", async () => {
    const d = parseDetail(await fixture("detail-5252.html"), "5252")!;
    expect(d.title).toBe("Digital Health");
    expect(d.company).toBe("University of Potsdam");
    expect(d.location).toBe("Potsdam");
    expect(d.country).toBe("Germany");
    expect(d.url).toBe(`https://www2.daad.de${DETAIL_PATH}`);
    expect(d.degree).toBe("Master of Science");
    expect(d.cooperation).toContain("Hasso Plattner Institute");
    expect(d.beginning).toBe("Winter semester");
    expect(d.applicationPeriods).toContain("1 April - 1 June");
    expect(d.tuitionFees).toBe("None");
    expect(d.semesterContribution).toContain("322 EUR");
    expect(d.costsOfLiving).toContain("941 EUR");
    expect(d.admissionRequirements).toContain("Computer Science or a related subject");
    const s = d.requirementSignals;
    expect(s.bachelorSubject).toBe("Computer Science or a related subject");
    expect(s.englishLevel).toBe("C1");
    expect(s.englishCertificate).toBe(true);
    expect(s.ielts).toBe("7");
    expect(s.toefl).toBe("95");
    expect(s.germanRequired).toBe(false);
    expect(s.combinedPhd).toBe(false);
  });

  test("requirementSignals: German level and uni-assist", async () => {
    const d = parseDetail(await fixture("detail-5252.html"), "5252")!;
    const { requirementSignals: _, ...rest } = d;
    const s = requirementSignals({ ...rest, germanSkills: "German B2 required", submitVia: "Apply via uni-assist" });
    expect(s.germanRequired).toBe("B2");
    expect(s.uniAssist).toBe(true);
  });

  test("a page without <dt>/<dd> pairs gives null", () => {
    expect(parseDetail("<html><title>Something</title><body>changed</body></html>", "5252")).toBeNull();
  });
});

describe("detail command", () => {
  test("detail CLI: 404 → NOT_FOUND; 200 without pairs → PARSE_FAILED; both with empty stdout", async () => {
    const missing = await runWithServer(["detail", "5252"], () => html("gone", 404));
    expect(missing.result.exitCode).toBe(1);
    expect(missing.result.stdout).toBe("");
    expect(err(missing.result.stderr).code).toBe("NOT_FOUND");
    const changed = await runWithServer(["detail", "5252"], () => html("<html><body>changed</body></html>"));
    expect(changed.result.exitCode).toBe(1);
    expect(changed.result.stdout).toBe("");
    expect(err(changed.result.stderr).code).toBe("PARSE_FAILED");
  });

  test("detail CLI requests /en/detail/<id>/ and plain output shows the requirement warnings", async () => {
    const page = await fixture("detail-5252.html");
    const { result, requests } = await runWithServer(["detail", "5252", "--format", "plain"], () => html(page));
    expect(result.exitCode).toBe(0);
    expect(requests[0].url.pathname).toBe(DETAIL_PATH);
    expect(result.stdout).toContain("C1");
    expect(result.stdout).toContain("Computer Science or a related subject");
  });

  test("normalizeId", () => {
    const base = "https://www2.daad.de/deutschland/studienangebote/international-programmes";
    expect(normalizeId("5252")).toBe("5252");
    expect(normalizeId(`${base}/en/detail/5252/`)).toBe("5252");
    expect(normalizeId(`${base}/de/detail/5252/`)).toBe("5252");
    expect(normalizeId("https://www2.daad.de.evil.io/deutschland/studienangebote/international-programmes/en/detail/5252/")).toBeNull();
    expect(normalizeId("abc")).toBeNull();
  });

  test("detail with a bad id exits 1 with BAD_ID", async () => {
    const r = await runCLI(["detail", "https://evil.io/en/detail/5252/"]);
    expect(r.exitCode).toBe(1);
    expect(err(r.stderr).code).toBe("BAD_ID");
  });
});

// --- Final-review fixes ---------------------------------------------------

async function base() {
  const { requirementSignals: _, ...rest } = parseDetail(await fixture("detail-5252.html"), "5252")!;
  return rest;
}

describe("review fixes: requirement hints", () => {
  test("a German level wins over a 'not required' phrase or an unrelated 'none'", async () => {
    const b = await base();
    expect(requirementSignals({ ...b, germanSkills: "German is not required for admission, but B1 must be shown by the end of the second semester." }).germanRequired).toBe("B1");
    expect(requirementSignals({ ...b, germanSkills: "None of the modules are taught in German; however, DSH-2 / C1 is required for the thesis." }).germanRequired).toBe("C1");
    expect(requirementSignals({ ...b, germanSkills: "DSH-2 required" }).germanRequired).toBe("DSH-2");
    expect(requirementSignals({ ...b, germanSkills: "None" }).germanRequired).toBe(false);
    expect(requirementSignals({ ...b, germanSkills: "No minimum language level required" }).germanRequired).toBe(false);
  });

  test("IELTS and TOEFL scores are read from their own test name in either order", async () => {
    const b = await base();
    const s1 = requirementSignals({ ...b, englishSkills: "IELTS 6.5 or TOEFL iBT: 88" });
    expect(s1.ielts).toBe("6.5");
    expect(s1.toefl).toBe("88");
    const s2 = requirementSignals({ ...b, englishSkills: "TOEFL iBT 80 or IELTS: 6.5" });
    expect(s2.toefl).toBe("80");
    expect(s2.ielts).toBe("6.5");
  });

  test("certificate flag ignores 'accepted'/'September' and 'no certificate required'", async () => {
    const b = await base();
    expect(requirementSignals({ ...b, englishSkills: "Applications accepted from September." }).englishCertificate).toBe(false);
    expect(requirementSignals({ ...b, englishSkills: "No certificate required for native speakers." }).englishCertificate).toBe(false);
  });

  test("bachelorSubject handles list items, a bracket before 'in', and an e.g. bracket after", async () => {
    const b = await base();
    const subject = (admissionRequirements: string) => requirementSignals({ ...b, admissionRequirements }).bachelorSubject;
    expect(subject("Bachelor's degree in Economics\nMinimum of 180 ECTS credits\nTwo letters of recommendation.")).toBe("Economics");
    expect(subject("Bachelor's degree (BSc) in Physics")).toBe("Physics");
    expect(subject("Bachelor's degree in a relevant field (e.g. physics or chemistry).")).toBe("a relevant field");
  });

  test("admission requirements keep one line per list item", async () => {
    expect((await base()).admissionRequirements).toContain("\n");
  });
});

describe("review fixes: plain output shows the source text", () => {
  test("plain detail prints the English and German sections under the hints", async () => {
    const page = await fixture("detail-5252.html");
    const { result } = await runWithServer(["detail", "5252", "--format", "plain"], () => html(page));
    expect(result.stdout).toContain("PTE Academic: 76");
    expect(result.stdout).toContain("No minimum language level required");
  });

  test("a non-empty English section with no recognised hint says 'see text below'", async () => {
    const page = (await fixture("detail-5252.html")).replace(
      /(English language skills\s*<\/dt>\s*<dd[^>]*>)[\s\S]*?(<\/dd>)/,
      "$1Proof of English proficiency (see website)$2",
    );
    const { result } = await runWithServer(["detail", "5252", "--format", "plain"], () => html(page));
    expect(result.stdout).toMatch(/English: see text below/);
    expect(result.stdout).not.toMatch(/English: not stated/);
  });
});

// --- Non-EU deadlines -----------------------------------------------------

import { applicationWindows, nonEuDeadline } from "../src/parse-detail";

describe("application windows and the non-EU deadline", () => {
  test("BTU AI: separate EU and non-EU windows give the non-EU dates", async () => {
    const d = parseDetail(await fixture("detail-8322.html"), "8322")!;
    expect(d.applicationWindows).toContainEqual({ applicants: "non-EU", semester: "winter", from: "1 March", to: "15 July" });
    expect(d.applicationWindows).toContainEqual({ applicants: "EU", semester: "winter", from: "1 March", to: "15 August" });
    expect(d.nonEuDeadline).toEqual({ winter: "15 July", summer: "15 January", any: null });
  });

  test("an all-countries window applies to non-EU applicants", async () => {
    const d = parseDetail(await fixture("detail-5252.html"), "5252")!;
    expect(d.nonEuDeadline).toEqual({ winter: "1 June", summer: null, any: null });
  });

  test("'until 15 March' has no opening date", () => {
    const w = applicationWindows("The following is valid for applicants from: all countries For the winter semester: until 15 March");
    expect(w).toEqual([{ applicants: "all", semester: "winter", from: null, to: "15 March" }]);
    expect(nonEuDeadline(w)).toEqual({ winter: "15 March", summer: null, any: null });
  });

  test("free-text periods give no windows and no deadline", () => {
    expect(applicationWindows("Mid-April until end of May")).toEqual([]);
    expect(nonEuDeadline([])).toEqual({ winter: null, summer: null, any: null });
    expect(applicationWindows(null)).toEqual([]);
  });

  test("plain detail states the non-EU deadline up front", async () => {
    const page = await fixture("detail-8322.html");
    const { result } = await runWithServer(["detail", "8322", "--format", "plain"], () => html(page));
    expect(result.stdout).toMatch(/Deadline for non-EU applicants: winter semester 15 July · summer semester 15 January/);
  });

  test("plain detail says when the non-EU deadline isn't in a standard form", async () => {
    const page = (await fixture("detail-5252.html")).replace(
      /(Application periods\s*<\/dt>\s*<dd[^>]*>)[\s\S]*?(<\/dd>)/,
      "$1Mid-April until end of May$2",
    );
    const { result } = await runWithServer(["detail", "5252", "--format", "plain"], () => html(page));
    expect(result.stdout).toMatch(/Deadline for non-EU applicants: not in a standard form - see Application periods/);
  });
});

// --- Period formats found by the live Berlin run (2026-12-01) -------------

describe("application windows: dated, semester-less and combined forms", () => {
  test("dates with years report the closing date, not the opening one", () => {
    const w = applicationWindows(
      "The following is valid for applicants from: all countries For the winter semester: 15 April 2027 - 31 May 2027 The following is valid for applicants from: all countries For the summer semester: 1 December 2026 - 15 January 2027",
    );
    expect(w).toEqual([
      { applicants: "all", semester: "winter", from: "15 April 2027", to: "31 May 2027" },
      { applicants: "all", semester: "summer", from: "1 December 2026", to: "15 January 2027" },
    ]);
    expect(nonEuDeadline(w)).toEqual({ winter: "31 May 2027", summer: "15 January 2027", any: null });
  });

  test("a window with no semester named is kept as 'any'", () => {
    const range = applicationWindows("The following is valid for applicants from: all countries 15 March - 15 May");
    expect(range).toEqual([{ applicants: "all", semester: "any", from: "15 March", to: "15 May" }]);
    expect(nonEuDeadline(range)).toEqual({ winter: null, summer: null, any: "15 May" });
    const until = applicationWindows("The following is valid for applicants from: all countries until 15 May");
    expect(until).toEqual([{ applicants: "all", semester: "any", from: null, to: "15 May" }]);
  });

  test("an entry for EU and non-EU countries together applies to everyone", () => {
    const w = applicationWindows("The following is valid for applicants from: EU countries non-EU countries For the winter semester: 15 March - 15 May");
    expect(w).toEqual([{ applicants: "all", semester: "winter", from: "15 March", to: "15 May" }]);
    expect(nonEuDeadline(w).winter).toBe("15 May");
  });

  test("a non-EU-only entry is still non-EU", () => {
    const w = applicationWindows("The following is valid for applicants from: non-EU countries For the winter semester: 1 March - 15 July");
    expect(w[0].applicants).toBe("non-EU");
  });

  test("plain detail shows a semester-less deadline as such", async () => {
    const page = (await fixture("detail-5252.html")).replace(
      /(Application periods\s*<\/dt>\s*<dd[^>]*>)[\s\S]*?(<\/dd>)/,
      "$1The following is valid for applicants from: all countries until 15 May$2",
    );
    const { result } = await runWithServer(["detail", "5252", "--format", "plain"], () => html(page));
    expect(result.stdout).toMatch(/Deadline for non-EU applicants: 15 May \(semester not stated\)/);
  });
});

// --- Bachelor's subject: country of the degree is not its subject (OVGU, 2026-12-05) ---

describe("bachelorSubject ignores where the degree was earned", () => {
  const subjectOf = async (admissionRequirements: string) => {
    const { requirementSignals: _, ...rest } = parseDetail(await fixture("detail-5252.html"), "5252")!;
    return requirementSignals({ ...rest, admissionRequirements }).bachelorSubject;
  };

  test("a GRE/GATE sentence about degrees from India is not a subject", async () => {
    expect(
      await subjectOf(
        "Relevant Bachelor's degree (at least 180 CP) and an average grade of at least 2.3\nIn addition to the general admission requirements, applicants who have obtained their Bachelor’s degree in India, Bangladesh or Pakistan must provide proof of subject-specific knowledge by submitting results from either the GRE or GATE.",
      ),
    ).toBeNull();
  });

  test("'or equivalent degree in' still finds the subject, before a later country sentence", async () => {
    expect(
      await subjectOf(
        "The applicants should have a Bachelor's degree or equivalent degree in Electrical Engineering, Information Technology, Computer Science, Medical Technology, or comparable technical courses with an average grade of at least \"good\".\nFor applicants who have earned their Bachelor’s degree in India, Bangladesh, or Pakistan, proof of academic proficiency in the form of a GRE General Test is mandatory.",
      ),
    ).toBe("Electrical Engineering, Information Technology, Computer Science, Medical Technology, or comparable technical courses");
  });
});
