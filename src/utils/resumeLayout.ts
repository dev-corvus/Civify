import type {
  CertificationItem,
  DensityPreset,
  EducationItem,
  ExperienceItem,
  PaperSize,
} from "../types";

export interface ResumeMetrics {
  marginX: number;
  marginY: number;
  nameSize: number;
  subtitleSize: number;
  metaSize: number;
  sectionSize: number;
  bodySize: number;
  lineHeight: number;
  headerMetaGap: number;
  sectionTopGap: number;
  ruleGap: number;
  sectionBodyGap: number;
  itemGap: number;
  itemSubGap: number;
  bulletGap: number;
  bulletIndent: number;
}

export function getPageDimensionsPt(paperSize: PaperSize): {
  width: number;
  height: number;
} {
  return paperSize === "a4"
    ? { width: 595.28, height: 841.89 }
    : { width: 612, height: 792 };
}

export function getBaseMetrics(density: DensityPreset): ResumeMetrics {
  if (density === "compact") {
    return {
      marginX: 34,
      marginY: 26,
      nameSize: 16,
      subtitleSize: 9.5,
      metaSize: 8.2,
      sectionSize: 8.6,
      bodySize: 8.5,
      lineHeight: 1.28,
      headerMetaGap: 3,
      sectionTopGap: 7.5,
      ruleGap: 2,
      sectionBodyGap: 4.5,
      itemGap: 4.5,
      itemSubGap: 1.5,
      bulletGap: 1.5,
      bulletIndent: 11,
    };
  }
  if (density === "comfortable") {
    return {
      marginX: 40,
      marginY: 34,
      nameSize: 18,
      subtitleSize: 10.5,
      metaSize: 8.8,
      sectionSize: 9.5,
      bodySize: 9.4,
      lineHeight: 1.38,
      headerMetaGap: 4.5,
      sectionTopGap: 11,
      ruleGap: 3,
      sectionBodyGap: 6,
      itemGap: 7,
      itemSubGap: 2,
      bulletGap: 2.5,
      bulletIndent: 12,
    };
  }
  return {
    marginX: 36,
    marginY: 30,
    nameSize: 17,
    subtitleSize: 10,
    metaSize: 8.5,
    sectionSize: 9,
    bodySize: 9,
    lineHeight: 1.33,
    headerMetaGap: 3.5,
    sectionTopGap: 9,
    ruleGap: 2.5,
    sectionBodyGap: 5,
    itemGap: 5.5,
    itemSubGap: 1.5,
    bulletGap: 2,
    bulletIndent: 11.5,
  };
}

export function scaleMetrics(base: ResumeMetrics, factor: number): ResumeMetrics {
  if (factor >= 0.999) return base;
  return {
    marginX: Math.max(26, base.marginX * (0.75 + 0.25 * factor)),
    marginY: Math.max(22, base.marginY * (0.7 + 0.3 * factor)),
    nameSize: Math.max(13.5, base.nameSize * factor),
    subtitleSize: Math.max(8.2, base.subtitleSize * factor),
    metaSize: Math.max(7.4, base.metaSize * factor),
    sectionSize: Math.max(7.8, base.sectionSize * factor),
    bodySize: Math.max(7.6, base.bodySize * factor),
    lineHeight: Math.max(1.18, base.lineHeight - (1 - factor) * 0.16),
    headerMetaGap: Math.max(2, base.headerMetaGap * factor),
    sectionTopGap: Math.max(5, base.sectionTopGap * factor * factor),
    ruleGap: Math.max(1.5, base.ruleGap * factor),
    sectionBodyGap: Math.max(3, base.sectionBodyGap * factor),
    itemGap: Math.max(3, base.itemGap * factor * factor),
    itemSubGap: Math.max(1, base.itemSubGap * factor),
    bulletGap: Math.max(1, base.bulletGap * factor),
    bulletIndent: Math.max(9, base.bulletIndent * factor),
  };
}

export function normalizeSingleParagraph(text: string): string {
  return text.replace(/[\r\n]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  janeiro: 1,
  january: 1,
  fev: 2,
  feb: 2,
  fevereiro: 2,
  february: 2,
  mar: 3,
  marco: 3,
  março: 3,
  march: 3,
  abr: 4,
  apr: 4,
  abril: 4,
  april: 4,
  mai: 5,
  may: 5,
  maio: 5,
  jun: 6,
  junho: 6,
  june: 6,
  jul: 7,
  julho: 7,
  july: 7,
  ago: 8,
  aug: 8,
  agosto: 8,
  august: 8,
  set: 9,
  sep: 9,
  sept: 9,
  setembro: 9,
  september: 9,
  out: 10,
  oct: 10,
  outubro: 10,
  october: 10,
  nov: 11,
  novembro: 11,
  november: 11,
  dez: 12,
  dec: 12,
  dezembro: 12,
  december: 12,
};

const CURRENT_PATTERN = /\b(present|presente|atual|current|ongoing|cursando|hoje|now)\b/i;

function parseSingleDatePart(
  rawPart: string,
  isEndBoundary: boolean,
  fallbackYear?: number
): { score: number; year?: number } {
  const part = rawPart.trim();
  if (!part) return { score: 0 };

  if (CURRENT_PATTERN.test(part)) {
    return { score: 99991231, year: 9999 };
  }

  // DD/MM/YYYY
  const dmyFull = part.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  if (dmyFull) {
    const day = Number(dmyFull[1]);
    const month = Number(dmyFull[2]);
    const year = Number(dmyFull[3]);
    return { score: year * 10000 + month * 100 + day, year };
  }

  // MM/YYYY
  const myFull = part.match(/\b(\d{1,2})\/(\d{4})\b/);
  if (myFull) {
    const month = Number(myFull[1]);
    const year = Number(myFull[2]);
    const day = isEndBoundary ? 31 : 1;
    return { score: year * 10000 + month * 100 + day, year };
  }

  // DD/MM (without year, inherit fallbackYear)
  const dmShort = part.match(/\b(\d{1,2})\/(\d{1,2})\b/);
  if (dmShort && fallbackYear && fallbackYear < 9999) {
    const day = Number(dmShort[1]);
    const month = Number(dmShort[2]);
    return { score: fallbackYear * 10000 + month * 100 + day, year: fallbackYear };
  }

  const yearMatch = part.match(/\b(19\d{2}|20\d{2}|21\d{2})\b/);
  const parsedYear = yearMatch ? Number(yearMatch[1]) : fallbackYear;

  const lowerTokens = part
    .toLowerCase()
    .replace(/[^a-zçãõáéíóúâêô]+/g, " ")
    .trim()
    .split(/\s+/);
  let parsedMonth: number | undefined;
  for (const tok of lowerTokens) {
    if (MONTH_MAP[tok] !== undefined) {
      parsedMonth = MONTH_MAP[tok];
      break;
    }
  }

  if (parsedYear && parsedYear < 9999) {
    const month = parsedMonth ?? (isEndBoundary ? 12 : 1);
    const day = isEndBoundary ? 31 : 1;
    return { score: parsedYear * 10000 + month * 100 + day, year: parsedYear };
  }

  return { score: 0 };
}

export function getDateRangeSortKey(
  dateRangeStr: string,
  explicitStart?: string,
  explicitEnd?: string,
  isCurrent?: boolean
): { endScore: number; startScore: number } {
  if (isCurrent) {
    const startParsed = parseSingleDatePart(explicitStart ?? "", false);
    return { endScore: 99991231, startScore: startParsed.score };
  }

  if (explicitStart !== undefined || explicitEnd !== undefined) {
    const endParsed = parseSingleDatePart(explicitEnd ?? "", true);
    const startParsed = parseSingleDatePart(
      explicitStart ?? "",
      false,
      endParsed.year
    );
    return { endScore: endParsed.score, startScore: startParsed.score };
  }

  const withoutParens = dateRangeStr.replace(/\([^)]*\)/g, " ").trim();
  const primaryText = withoutParens || dateRangeStr;

  const rangeParts = primaryText
    .split(/\s*(?:–|—|-|\b(?:to|até|ate)\b)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);

  if (rangeParts.length >= 2) {
    const endParsed = parseSingleDatePart(rangeParts[rangeParts.length - 1], true);
    const startParsed = parseSingleDatePart(
      rangeParts[0],
      false,
      endParsed.year && endParsed.year < 9999 ? endParsed.year : undefined
    );
    return { endScore: endParsed.score, startScore: startParsed.score };
  }

  const singleEnd = parseSingleDatePart(primaryText, true);
  const singleStart = parseSingleDatePart(primaryText, false, singleEnd.year);
  return { endScore: singleEnd.score, startScore: singleStart.score };
}

export function sortExperiencesLatestFirst(items: ExperienceItem[]): ExperienceItem[] {
  return [...items].sort((a, b) => {
    const ka = getDateRangeSortKey("", a.startDate, a.endDate, a.isCurrent);
    const kb = getDateRangeSortKey("", b.startDate, b.endDate, b.isCurrent);
    if (kb.endScore !== ka.endScore) return kb.endScore - ka.endScore;
    return kb.startScore - ka.startScore;
  });
}

export function sortEducationLatestFirst(items: EducationItem[]): EducationItem[] {
  return [...items].sort((a, b) => {
    const ka = getDateRangeSortKey(a.dates);
    const kb = getDateRangeSortKey(b.dates);
    if (kb.endScore !== ka.endScore) return kb.endScore - ka.endScore;
    return kb.startScore - ka.startScore;
  });
}

export function sortCertificationsLatestFirst(
  items: CertificationItem[]
): CertificationItem[] {
  return [...items].sort((a, b) => {
    const ka = getDateRangeSortKey(a.date);
    const kb = getDateRangeSortKey(b.date);
    if (kb.endScore !== ka.endScore) return kb.endScore - ka.endScore;
    return kb.startScore - ka.startScore;
  });
}

function scoreLanguageSegment(text: string): number {
  const normalized = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  // Native / bilingual
  if (
    /\b(nativ[oa]|lingua materna|mother tongue|bilingue|bilingual)\b/.test(normalized)
  ) {
    return 700;
  }

  // CEFR C2 or Fluent / Proficient / Mastery
  if (/\bc2\b/.test(normalized) || /\b(fluente|fluent|proficiente|proficient|maestria|mastery)\b/.test(normalized)) {
    return 600;
  }

  // CEFR C1 or Advanced
  if (/\bc1\b/.test(normalized) || /\b(avancad[oa]|advanced)\b/.test(normalized)) {
    return 500;
  }

  // CEFR B2 or Upper-Intermediate
  if (
    /\bb2\b/.test(normalized) ||
    /\b(upper[\s-]?intermediate|intermediario[\s-]+avancado|pos[\s-]?intermediario)\b/.test(normalized)
  ) {
    return 400;
  }

  // CEFR B1 or Intermediate
  if (/\bb1\b/.test(normalized) || /\b(intermediari[oa]|intermediate)\b/.test(normalized)) {
    return 300;
  }

  // CEFR A2 or Elementary / Pre-Intermediate
  if (
    /\ba2\b/.test(normalized) ||
    /\b(pre[\s-]?intermediari[oa]|pre[\s-]?intermediate|elementary|basico\s*(?:2|ii))\b/.test(normalized)
  ) {
    return 200;
  }

  // CEFR A1 or Basic / Beginner
  if (
    /\ba1\b/.test(normalized) ||
    /\b(basic[oa]?|iniciante|beginner|nocoes)\b/.test(normalized)
  ) {
    return 100;
  }

  return 0;
}

export function getLanguageProficiencyScore(languageEntry: string): number {
  const primary = languageEntry.replace(/\([^)]*\)/g, " ").trim();
  const primaryScore = primary ? scoreLanguageSegment(primary) : 0;
  if (primaryScore > 0) return primaryScore;
  return scoreLanguageSegment(languageEntry);
}

export function sortLanguagesByProficiency(languages: string[]): string[] {
  return [...languages].sort(
    (a, b) => getLanguageProficiencyScore(b) - getLanguageProficiencyScore(a)
  );
}

