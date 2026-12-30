export type ResultCourse = {
  code: string;
  name: string;
  grade: string;
  credits?: string;
  remarks?: string;
};

export const resultFields = [
  ["studentName", "Name on result sheet"],
  ["studentId", "Student ID on result sheet"],
  ["school", "School"],
  ["programme", "Programme"],
  ["academicSession", "Academic session on sheet"],
  ["semester", "Semester on sheet"],
  ["gpa", "GPA"],
  ["cgpa", "CGPA"],
  ["registeredUnits", "Registered units"],
  ["countedCredits", "Counted credits"],
  ["cumulativeCredits", "Cumulative credits earned"],
] as const;
type ResultField = (typeof resultFields)[number][0];
export type ExtractedResult = Partial<Record<ResultField, string>> & {
  courses: ResultCourse[];
  cgpa: string;
};

const summaryLabels = [
  [
    "registeredUnits",
    /\b(?:registered\s+(?:credit\s+)?(?:units?|credits?|hours?)|(?:units?|credits?)\s+registered)\b/gi,
  ],
  [
    "countedCredits",
    /\b(?:counted\s+(?:credit\s+)?(?:credits?|units?|hours?)|(?:credits?|units?)\s+counted)\b/gi,
  ],
  [
    "cumulativeCredits",
    /\b(?:cumulative\s+(?:credits?|units?|credit\s+hours?)(?:\s+earned)?|(?:credits?|units?)\s+earned\s+cumulatively)\b/gi,
  ],
] as const;

function creditSummary(text: string) {
  const totals: Partial<Record<(typeof summaryLabels)[number][0], string>> = {};
  const labels = summaryLabels
    .flatMap(([field, pattern]) =>
      [...text.matchAll(pattern)].map(match => ({
        field,
        start: match.index,
        end: match.index + match[0].length,
      }))
    )
    .sort((a, b) => a.start - b.start);
  for (const [index, label] of labels.entries()) {
    const value = text
      .slice(label.end, labels[index + 1]?.start)
      .match(/^\s*[:=|]?\s*(\d{1,3}(?:[.,]\d+)?)(?![\d.,])/);
    if (value) totals[label.field] ??= value[1].replace(",", ".");
  }
  // Printed totals can use a header row followed by one row of numbers.
  for (const block of text.matchAll(
    /^([^\n]+)\n[ \t|]*(\d+(?:[.,]\d+)?(?:[ \t|]+\d+(?:[.,]\d+)?)+)[ \t|]*$/gm
  )) {
    const columns = summaryLabels
      .flatMap(([field, pattern]) =>
        [...block[1].matchAll(pattern)].map(match => ({
          field,
          position: match.index,
        }))
      )
      .sort((a, b) => a.position - b.position);
    const values = block[2].match(/\d+(?:[.,]\d+)?/g) ?? [];
    if (columns.length < 2 || columns.length !== values.length) continue;
    columns.forEach(({ field }, index) => {
      totals[field] = values[index].replace(",", ".");
    });
  }
  return totals;
}

function academicLabel(text: string, label: RegExp) {
  const match = label.exec(text);
  if (!match) return "";
  return text
    .slice(match.index + match[0].length)
    .replace(/^\s*[:=|–-]?\s*/, "")
    .split(
      /\b(?:academic\s+progra(?:mme?|m)|progra(?:mme?|m)|faculty|school|student\s+id|examination|semester|academic\s+session|registered\s+units?|counted\s+credits?|cumulative\s+credits?)\s*[:=|]|\n\s*(?:academic\s+progra(?:mme?|m)|progra(?:mme?|m)|school|faculty|examination|semester|student\s+id|cgpa|gpa|registered|counted|credits?|cumulative|no\.?\s+code)\b/i
    )[0]
    .split("\n")
    .slice(0, 2)
    .join(" ")
    .replace(/\|\s*$/, "")
    .trim()
    .replace(/\s+/g, " ");
}

export function parseResultText(text: string): ExtractedResult {
  const normalized = text
    .replace(/[−–]/g, "-")
    .replace(/\r/g, "")
    .replace(/\u00a0/g, " ");
  const metadata = (pattern: RegExp) =>
    normalized.match(pattern)?.[1]?.trim() ?? "";
  const score = (pattern: RegExp) => {
    const value = metadata(pattern).replace(",", ".");
    return value && Number(value) <= 4 ? value : "";
  };
  const courses = new Map<string, ResultCourse>();
  // Bound each candidate by the next course code. This also handles wrapped titles and
  // grades and credit hours that PDF extraction placed on different lines.
  const courseCode = /\b([A-Z]{2,8}[ -]?\d{3,6}[A-Z]?)\b/g;
  const creditFirst = /\b(?:credits?|credit\s+hours?|units?)\s*(?:\||\/)?\s*grades?\b/i.test(normalized);
  const matches = [...normalized.matchAll(courseCode)];
  for (const [index, match] of matches.entries()) {
    const code = match[1].replace(/[ -]/g, "");
    if (code.startsWith("AIU") || courses.has(code)) continue;
    const start = (match.index ?? 0) + match[0].length;
    const next = matches[index + 1]?.index ?? normalized.length;
    const body = normalized
      .slice(start, next)
      .split(
        /\b(?:CGPA|GPA|REGISTERED UNITS?|COUNTED CREDITS?|CUMULATIVE CREDITS?|EXAMINATION RESULTS|STUDENT ID)\b/i
      )[0]
      .trim();
    // A trailing number can belong to the title (e.g. Social Business 1).
    // Only move it to credits when the sheet explicitly uses that column order.
    const reversed = creditFirst && body.match(
      /^(.{2,160}?)\s+(\d{1,2}(?:[.,]\d+)?)\s+([A-F][+-]?|P|PASS|FAIL|F\*)(?=\s|$)([^\n]*)/is
    );
    const row = reversed ? [reversed[0],reversed[1],reversed[3],reversed[2],reversed[4]] :
      body.match(
        /^(.{2,160}?)\s+([A-F][+-]?|P|PASS|FAIL|F\*)\s+(\d{1,2}(?:[.,]\d+)?)(?=\s|$)([^\n]*)/is
      ) ??
      body.match(/^(.{2,160}?)\s+([A-F][+-]?|P|PASS|FAIL|F\*) *(?:\n|$)/is);
    if (!row) continue;
    const name = row[1].replace(/\s+/g, " ").trim();
    if (!/[a-z]{2}/i.test(name)) continue;
    courses.set(code, {
      code,
      name,
      grade: row[2].toUpperCase(),
      credits: row[3]?.replace(",", ".") ?? "",
      remarks: row[4]?.trim() ?? "",
    });
  }
  return {
    courses: [...courses.values()],
    studentName: cleanResultName(
      metadata(/(?:^|\n)\s*(?:STUDENT\s+)?NAME\s*[:=]?\s*([^\n]+)/i)
    ),
    studentId: metadata(
      /\bSTUDENT\s*ID(?:\s*NO\.?)?\s*[:=]?\s*(AIU[ -]?[A-Z0-9]{8}\b|[A-Z]{2,5}[ -]?\d{6,10})/i
    ).replace(/[ -]/g, ""),
    school: academicLabel(
      normalized,
      /(?:^|\n|[|])\s*(?:school(?:\s+name)?|faculty)\b/i
    ),
    programme: academicLabel(
      normalized,
      /\b(?:academic\s+)?progra(?:mme|m)(?:\s+(?:name|of\s+study))?\b/i
    ),
    academicSession: metadata(/\b(20\d{2}\s*\/\s*20\d{2})\b/).replace(
      /\s/g,
      ""
    ),
    semester: metadata(/\bSEMESTER\s*[:=]?\s*([1-9]\d?)\b/i),
    gpa: score(/\bGPA\s*[:=]?\s*([0-4](?:[.,]\d+)?)(?![\d.,])/i),
    cgpa: score(
      /\b(?:C\s*G\s*P\s*A|Cumulative Grade Point Average)\s*[:=]?\s*([0-4](?:[.,]\d+)?)(?![\d.,])/i
    ),
    ...creditSummary(normalized),
  };
}

async function createOcrWorker() {
  const [{ createWorker, OEM }, worker, core] = await Promise.all([
    import("tesseract.js"),
    import("tesseract.js/dist/worker.min.js?url"),
    import("tesseract.js-core/tesseract-core-lstm.wasm.js?url"),
  ]);
  let failed!: (reason: unknown) => void;
  const failure = new Promise<never>((_, reject) => {
    failed = reject;
  });
  const workerReady = createWorker("eng", OEM.LSTM_ONLY, {
    workerPath: worker.default,
    corePath: core.default,
    langPath: new URL("/ocr", window.location.origin).href,
    workerBlobURL: true,
    cacheMethod: "none",
    errorHandler: failed,
  });
  try {
    return await withScanTimeout(Promise.race([workerReady, failure]));
  } catch (error) {
    void workerReady.then(
      worker => worker.terminate(),
      () => undefined
    );
    throw error;
  }
}

function withScanTimeout<T>(work: Promise<T>): Promise<T> {
  let timeout: ReturnType<typeof setTimeout>;
  const deadline = new Promise<never>((_, reject) => {
    timeout = setTimeout(
      () => reject(new Error("The PDF scan timed out.")),
      30000
    );
  });
  return Promise.race([work, deadline]).finally(() => clearTimeout(timeout));
}
export function readResultPage(items: { str: string; transform: number[] }[]) {
  const cells = items
    .filter(item => item.str.trim())
    .map(item => ({
      x: item.transform[4],
      y: item.transform[5],
      text: item.str.trim(),
    }));
  const rows: { y: number; cells: typeof cells }[] = [];
  for (const cell of cells) {
    const row = rows.find(candidate => Math.abs(candidate.y - cell.y) < 3);
    if (row) row.cells.push(cell);
    else rows.push({ y: cell.y, cells: [cell] });
  }
  const lines = rows
    .sort((a, b) => b.y - a.y)
    .map(row =>
      row.cells
        .sort((a, b) => a.x - b.x)
        .map(cell => cell.text)
        .join(" ")
    );
  const supplemental: string[] = [];
  const school = cells.find(cell => /^school$/i.test(cell.text));
  const programme = cells.find(cell =>
    /^(?:academic\s+)?programme$/i.test(cell.text)
  );
  for (const [label, anchor, upperOffset] of [
    ["School", school, 3],
    ["Programme", programme, 13],
  ] as const) {
    if (!anchor) continue;
    const values = cells
      .filter(
        cell =>
          cell.x > anchor.x + 45 &&
          cell.y <= anchor.y + upperOffset &&
          cell.y >= anchor.y - 13 &&
          !/^[:=]$/.test(cell.text)
      )
      .sort((a, b) => b.y - a.y || a.x - b.x);
    if (values.length)
      supplemental.push(label + ": " + values.map(cell => cell.text).join(" "));
  }
  const gpa = cells.find(cell => /^GPA$/i.test(cell.text));
  const numeric = cells.filter(cell => /^\d{1,3}(?:[.,]\d+)?$/.test(cell.text));
  for (const [label, heading] of [
    ["Registered units", "registered"],
    ["Counted credits", "counted"],
  ] as const) {
    const column = cells.find(cell => cell.text.toLowerCase() === heading);
    if (!column || !gpa || column.y <= gpa.y || column.y - gpa.y > 45) continue;
    const value = numeric
      .filter(
        cell => Math.abs(cell.y - gpa.y) < 4 && Math.abs(cell.x - column.x) < 35
      )
      .sort((a, b) => Math.abs(a.x - column.x) - Math.abs(b.x - column.x))[0];
    if (value) supplemental.push(label + ": " + value.text);
  }
  const cumulative = cells.find(cell =>
    /^cumulative\s+credit(?:s| earned)?$/i.test(cell.text)
  );
  if (cumulative && gpa) {
    const value = numeric.find(
      cell =>
        Math.abs(cell.y - cumulative.y) < 10 &&
        cell.x > cumulative.x &&
        cell.x < gpa.x
    );
    if (value) supplemental.push("Cumulative credits earned: " + value.text);
  }
  return [...supplemental, ...lines].join("\n");
}

export async function extractResult(
  file: File,
  forceOcr: boolean,
  progress: (message: string) => void
) {
  const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  GlobalWorkerOptions.workerSrc = worker.default;
  const task = getDocument({ data: await file.arrayBuffer() });
  let ocr: Awaited<ReturnType<typeof createOcrWorker>> | undefined;
  let usedOcr = false;
  const pages: string[] = [];
  const scans: string[] = [];
  const unscannedPages: number[] = [];
  let scanUnavailable = false;
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 20)
      throw new Error("Use a result sheet of up to 20 pages.");
    for (let index = 1; index <= pdf.numPages; index++) {
      const page = await pdf.getPage(index);
      const content = await page.getTextContent();
      const text = readResultPage(content.items.filter(item => "str" in item));
      pages.push(text);
      const parsed = parseResultText(text);
      const missingTotals = summaryLabels.some(
        ([field, pattern]) =>
          !parsed[field] && [...text.matchAll(pattern)].length > 0
      );
      const missingProgramme =
        index === 1 && (!parsed.school || !parsed.programme);
      if (
        !forceOcr &&
        parsed.courses.length &&
        !missingTotals &&
        !missingProgramme
      )
        continue;
      if (scanUnavailable) {
        unscannedPages.push(index);
        continue;
      }

      progress("Scanning page " + index + " of " + pdf.numPages + "…");
      const original = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({
        scale: Math.min(2.6, 2200 / Math.max(original.width, original.height)),
      });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      try {
        ocr ??= await createOcrWorker();
        await page.render({ canvas, viewport }).promise;
        const recognized = await withScanTimeout(ocr.recognize(canvas));
        scans.push(recognized.data.text);
        usedOcr = true;
      } catch {
        unscannedPages.push(index);
        scanUnavailable = true;
      } finally {
        canvas.width = 0;
        canvas.height = 0;
      }
    }
    const direct = parseResultText(pages.join("\n"));
    const scanned = parseResultText(scans.join("\n"));
    for (const [field] of resultFields) {
      if (scanned[field] && (forceOcr || !direct[field]))
        direct[field] = scanned[field];
    }
    const courses = new Map(
      direct.courses.map(course => [course.code, course])
    );
    for (const course of scanned.courses) {
      const original = courses.get(course.code);
      if (!original || forceOcr) courses.set(course.code, course);
      else
        courses.set(course.code, {
          ...original,
          credits: original.credits || course.credits,
          remarks: original.remarks || course.remarks,
        });
    }
    return { ...direct, courses: [...courses.values()], usedOcr, unscannedPages };
  } finally {
    await Promise.allSettled([task.destroy(), ocr?.terminate()]);
  }
}
export function cleanResultName(name?: string) {
  return name?.replace(/\s+STUDENT\s+ID\b.*$/i, "").trim();
}
