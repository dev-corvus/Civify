import { jsPDF } from "jspdf";
import { getCvLabels } from "../i18n";
import type {
  CvLanguage,
  ResumeStyleOptions,
  TailoredCVState,
  UserProfile,
} from "../types";
import {
  getBaseMetrics,
  normalizeSingleParagraph,
  scaleMetrics,
  sortCertificationsLatestFirst,
  sortEducationLatestFirst,
  sortExperiencesLatestFirst,
  type ResumeMetrics,
} from "./resumeLayout";

export function sanitizeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function formatDisplayUrl(raw: string): string {
  return raw.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
}

const PRIDE_COLORS: Array<[number, number, number]> = [
  [228, 3, 3], // Red
  [255, 140, 0], // Orange
  [255, 210, 0], // Gold/Yellow
  [0, 128, 38], // Green
  [36, 64, 142], // Blue
  [115, 41, 130], // Violet
];

function drawAsdInfinityEmblem(
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  height: number
) {
  const cx = x + width / 2;
  const cy = y + height / 2;
  const rx = width * 0.23;
  const ry = height * 0.34;
  const offset = width * 0.21;

  // Multi-tone neurodiversity infinity figure-8 ribbon
  doc.setLineWidth(1.3);
  const steps = 48;
  for (let i = 0; i < steps; i++) {
    const t1 = (i / steps) * Math.PI * 2;
    const t2 = ((i + 1) / steps) * Math.PI * 2;
    // Lemniscate-style smooth figure-8 parametric curve
    const p1x = cx + (offset + rx * Math.cos(t1)) * (Math.sin(t1) >= 0 ? 1 : 1);
    void p1x;
    const x1 = cx + Math.sin(t1) * (width * 0.44);
    const y1 = cy + Math.sin(2 * t1) * (ry * 0.88);
    const x2 = cx + Math.sin(t2) * (width * 0.44);
    const y2 = cy + Math.sin(2 * t2) * (ry * 0.88);
    const color = PRIDE_COLORS[Math.floor((i / steps) * PRIDE_COLORS.length) % PRIDE_COLORS.length];
    doc.setDrawColor(color[0], color[1], color[2]);
    doc.line(x1, y1, x2, y2);
  }
}

function renderCvToDoc(
  doc: jsPDF,
  profile: UserProfile,
  tailored: TailoredCVState,
  options: ResumeStyleOptions,
  metrics: ResumeMetrics,
  cvLanguage: CvLanguage,
  dryRun: boolean
): number {
  const labels = getCvLabels(cvLanguage);
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - metrics.marginX * 2;
  const fontFamily = options.fontStyle === "serif" ? "times" : "helvetica";

  const inkDark: [number, number, number] = [30, 34, 42];
  const inkSlate: [number, number, number] = [74, 79, 94];
  const accentTeal: [number, number, number] = [46, 102, 98];
  const ruleColor: [number, number, number] = [200, 213, 185];

  let y = metrics.marginY;

  const drawText = (
    text: string,
    x: number,
    baselineY: number,
    opts?: { align?: "left" | "right" | "center"; linkUrl?: string | null }
  ) => {
    if (dryRun) return;
    if (opts?.linkUrl) {
      doc.textWithLink(text, x, baselineY, { url: opts.linkUrl });
    } else if (opts?.align) {
      doc.text(text, x, baselineY, { align: opts.align });
    } else {
      doc.text(text, x, baselineY);
    }
  };

  const drawParagraphLines = (
    lines: string[],
    x: number,
    fontSize: number,
    lineHeightRatio: number,
    linkUrl?: string | null
  ) => {
    const boxHeight = fontSize * lineHeightRatio;
    const baselineOffset = (boxHeight - fontSize) / 2 + fontSize * 0.82;
    lines.forEach((line) => {
      drawText(line, x, y + baselineOffset, { linkUrl });
      y += boxHeight;
    });
  };

  // 1. Header: Name + Subtitle on Left, Contacts + ASD/TEA Logo on Right
  const headerStartY = y;

  // Contact lines right-aligned
  const contactLines: Array<{ segments: Array<{ label: string; url?: string | null }> }> = [];
  if (profile.contact.location) {
    contactLines.push({ segments: [{ label: profile.contact.location }] });
  }
  if (profile.contact.phone) {
    contactLines.push({ segments: [{ label: profile.contact.phone }] });
  }
  const linkSegments: Array<{ label: string; url?: string | null }> = [];
  if (profile.contact.email) {
    linkSegments.push({
      label: profile.contact.email,
      url: `mailto:${profile.contact.email.trim()}`,
    });
  }
  if (profile.contact.linkedinUrl) {
    linkSegments.push({
      label: formatDisplayUrl(profile.contact.linkedinUrl),
      url: sanitizeExternalUrl(profile.contact.linkedinUrl),
    });
  }
  if (profile.contact.portfolioUrl) {
    linkSegments.push({
      label: formatDisplayUrl(profile.contact.portfolioUrl),
      url: sanitizeExternalUrl(profile.contact.portfolioUrl),
    });
  }
  if (linkSegments.length > 0) {
    contactLines.push({ segments: linkSegments });
  }

  let rightBlockBottomY = headerStartY;
  const metaBox = metrics.metaSize * 1.28;
  const metaBaseline = (metaBox - metrics.metaSize) / 2 + metrics.metaSize * 0.82;

  doc.setFont(fontFamily, "normal");
  doc.setFontSize(metrics.metaSize);

  let ry = headerStartY;
  contactLines.forEach((row, rowIdx) => {
    let totalW = 0;
    const sep = " | ";
    const sepW = doc.getTextWidth(sep);
    row.segments.forEach((seg, sIdx) => {
      if (sIdx > 0) totalW += sepW;
      totalW += doc.getTextWidth(seg.label);
    });

    // Reserve space for ASD/TEA badge on row 0 if enabled
    const asdBadgeW = profile.showAsdLogo && rowIdx === 0 ? 34 : 0;
    let cx = metrics.marginX + contentWidth - totalW - asdBadgeW;

    row.segments.forEach((seg, sIdx) => {
      if (sIdx > 0) {
        doc.setTextColor(...inkSlate);
        drawText(sep, cx, ry + metaBaseline);
        cx += sepW;
      }
      if (seg.url) {
        doc.setTextColor(...accentTeal);
        drawText(seg.label, cx, ry + metaBaseline, { linkUrl: seg.url });
      } else {
        doc.setTextColor(...inkSlate);
        drawText(seg.label, cx, ry + metaBaseline);
      }
      cx += doc.getTextWidth(seg.label);
    });

    if (profile.showAsdLogo && rowIdx === 0) {
      const badgeX = metrics.marginX + contentWidth - 28;
      if (!dryRun) {
        drawAsdInfinityEmblem(doc, badgeX, ry + 1, 14, 7.5);
        doc.setFont(fontFamily, "bold");
        doc.setFontSize(Math.max(6.2, metrics.metaSize - 1.5));
        doc.setTextColor(...inkSlate);
        drawText("TEA", badgeX + 16, ry + metaBaseline - 0.3);
        doc.setFont(fontFamily, "normal");
        doc.setFontSize(metrics.metaSize);
      }
    }

    ry += metaBox;
  });
  rightBlockBottomY = ry;

  // Left block: Candidate Name + Headline
  let ly = headerStartY;
  const leftMaxW = contentWidth * 0.56;
  doc.setFont(fontFamily, "bold");
  doc.setFontSize(metrics.nameSize);
  doc.setTextColor(...inkDark);
  const nameBox = metrics.nameSize * 1.15;
  drawText(
    (profile.contact.fullName || "Alex Furukawa").toUpperCase(),
    metrics.marginX,
    ly + metrics.nameSize * 0.85
  );
  ly += nameBox;

  const subtitle = tailored.jobTitle?.trim() || profile.contact.headline?.trim();
  if (subtitle) {
    ly += 1.5;
    doc.setFont(fontFamily, "normal");
    doc.setFontSize(metrics.subtitleSize);
    doc.setTextColor(...accentTeal);
    const subLines: string[] = doc.splitTextToSize(subtitle, leftMaxW);
    const subBox = metrics.subtitleSize * 1.22;
    const subBaseline = (subBox - metrics.subtitleSize) / 2 + metrics.subtitleSize * 0.82;
    subLines.forEach((line) => {
      drawText(line, metrics.marginX, ly + subBaseline);
      ly += subBox;
    });
  }

  y = Math.max(ly, rightBlockBottomY) + metrics.headerMetaGap;

  // LGBT Rainbow Pride Line at the top
  if (profile.showPrideLine) {
    const segW = contentWidth / PRIDE_COLORS.length;
    if (!dryRun) {
      PRIDE_COLORS.forEach((rgb, i) => {
        doc.setFillColor(rgb[0], rgb[1], rgb[2]);
        doc.rect(metrics.marginX + i * segW, y, segW + 0.3, 1.8, "F");
      });
    }
    y += 5;
  }

  const drawSectionHeader = (title: string) => {
    y += metrics.sectionTopGap;
    doc.setFont(fontFamily, "bold");
    doc.setFontSize(metrics.sectionSize);
    doc.setTextColor(...accentTeal);
    const titleBox = metrics.sectionSize * 1.2;
    drawText(title.toUpperCase(), metrics.marginX, y + metrics.sectionSize * 0.85);
    y += titleBox + metrics.ruleGap;
    if (!dryRun) {
      doc.setDrawColor(...ruleColor);
      doc.setLineWidth(0.75);
      doc.line(metrics.marginX, y, metrics.marginX + contentWidth, y);
    }
    y += metrics.sectionBodyGap;
  };

  // 1. Unique Professional Summary (strictly single paragraph)
  const summaryText = normalizeSingleParagraph(tailored.uniqueSummary);
  if (summaryText) {
    drawSectionHeader(labels.summary);
    doc.setFont(fontFamily, "normal");
    doc.setFontSize(metrics.bodySize);
    doc.setTextColor(...inkDark);
    const lines: string[] = doc.splitTextToSize(summaryText, contentWidth);
    drawParagraphLines(lines, metrics.marginX, metrics.bodySize, metrics.lineHeight);
  }

  // 2. Core Competencies / Competências (separated by " | ", without "Keywords")
  const activeKeywords = tailored.keywords.filter((k) => k.included).map((k) => k.term);
  if (activeKeywords.length > 0) {
    drawSectionHeader(labels.competencies);
    doc.setFont(fontFamily, "normal");
    doc.setFontSize(metrics.bodySize);
    doc.setTextColor(...inkDark);
    const keywordLine = activeKeywords.join("  |  ");
    const lines: string[] = doc.splitTextToSize(keywordLine, contentWidth);
    drawParagraphLines(lines, metrics.marginX, metrics.bodySize, metrics.lineHeight);
  }

  // 3. Professional Experience (single paragraph per role, latest first)
  const expMap = new Map(profile.experiences.map((e) => [e.id, e]));
  const orderedExperiences = sortExperiencesLatestFirst(
    tailored.experienceOrder
      .map((id) => expMap.get(id))
      .filter((e): e is NonNullable<typeof e> => Boolean(e))
      .filter((e) => tailored.experienceOverrides[e.id]?.included ?? true)
  );

  if (orderedExperiences.length > 0) {
    drawSectionHeader(labels.experience);
    orderedExperiences.forEach((exp, idx) => {
      if (idx > 0) y += metrics.itemGap;

      const dateRange = `${exp.startDate} – ${exp.isCurrent ? labels.present : exp.endDate}`;

      const roleBox = metrics.bodySize * metrics.lineHeight;
      const roleBaseline = (roleBox - metrics.bodySize) / 2 + metrics.bodySize * 0.82;

      doc.setFont(fontFamily, "normal");
      doc.setFontSize(metrics.metaSize);
      const dateW = doc.getTextWidth(dateRange);
      doc.setTextColor(...inkSlate);
      drawText(dateRange, metrics.marginX + contentWidth, y + roleBaseline, {
        align: "right",
      });

      doc.setFont(fontFamily, "bold");
      doc.setFontSize(metrics.bodySize);
      doc.setTextColor(...inkDark);
      const expTitle = exp.fieldOfTrack?.trim()
        ? `${exp.role} — ${exp.fieldOfTrack.trim()}`
        : exp.role;
      const roleLines: string[] = doc.splitTextToSize(
        expTitle,
        Math.max(120, contentWidth - dateW - 12)
      );
      drawParagraphLines(roleLines, metrics.marginX, metrics.bodySize, metrics.lineHeight);

      doc.setFont(fontFamily, "bold");
      doc.setFontSize(metrics.metaSize);
      doc.setTextColor(...inkSlate);
      const companyLine = exp.location ? `${exp.company} — ${exp.location}` : exp.company;
      const compLines: string[] = doc.splitTextToSize(companyLine, contentWidth);
      drawParagraphLines(compLines, metrics.marginX, metrics.metaSize, 1.25);

      const expParagraph = normalizeSingleParagraph(
        (tailored.experienceOverrides[exp.id]?.bullets ?? exp.bullets)
          .filter((b) => b.trim())
          .join(" ")
      );
      if (expParagraph) {
        y += metrics.itemSubGap;
        doc.setFont(fontFamily, "normal");
        doc.setFontSize(metrics.bodySize);
        doc.setTextColor(...inkDark);
        const wrapped: string[] = doc.splitTextToSize(expParagraph, contentWidth);
        drawParagraphLines(wrapped, metrics.marginX, metrics.bodySize, metrics.lineHeight);
      }
    });
  }

  // 4A. Academic Education (Formação Acadêmica / Education, latest first)
  const eduMap = new Map(profile.education.map((e) => [e.id, e]));
  const orderedEduAll = sortEducationLatestFirst(
    tailored.educationOrder
      .map((id) => eduMap.get(id))
      .filter((e): e is NonNullable<typeof e> => Boolean(e))
      .filter((e) => tailored.educationOverrides[e.id]?.included ?? true)
  );

  const academicEdu = orderedEduAll.filter((e) => (e.category ?? "extracurricular") === "academic");
  const extracurricularEdu = orderedEduAll.filter(
    (e) => (e.category ?? "extracurricular") !== "academic"
  );

  const renderEducationItems = (items: typeof academicEdu) => {
    items.forEach((edu, idx) => {
      if (idx > 0) y += metrics.itemGap;

      const hoursText =
        edu.hours !== null && edu.hours > 0 ? `${edu.hours.toLocaleString()}${labels.hrs}` : "";
      const rightMeta = [hoursText, edu.dates].filter(Boolean).join(" · ");

      const rowBox = metrics.bodySize * metrics.lineHeight;
      const rowBaseline = (rowBox - metrics.bodySize) / 2 + metrics.bodySize * 0.82;

      let rightW = 0;
      if (rightMeta) {
        doc.setFont(fontFamily, "normal");
        doc.setFontSize(metrics.metaSize);
        rightW = doc.getTextWidth(rightMeta) + 12;
        doc.setTextColor(...inkSlate);
        drawText(rightMeta, metrics.marginX + contentWidth, y + rowBaseline, {
          align: "right",
        });
      }

      doc.setFont(fontFamily, "bold");
      doc.setFontSize(metrics.bodySize);
      doc.setTextColor(...inkDark);
      const titleLine = edu.fieldOfStudy
        ? `${edu.credential} — ${edu.fieldOfStudy}`
        : edu.credential;
      const titleLines: string[] = doc.splitTextToSize(
        titleLine,
        Math.max(120, contentWidth - rightW)
      );
      drawParagraphLines(titleLines, metrics.marginX, metrics.bodySize, metrics.lineHeight);

      doc.setFont(fontFamily, "normal");
      doc.setFontSize(metrics.metaSize);
      doc.setTextColor(...inkSlate);
      const instLine = edu.highlights
        ? `${edu.institution} — ${edu.highlights}`
        : edu.institution;
      const instLines: string[] = doc.splitTextToSize(instLine, contentWidth);
      drawParagraphLines(instLines, metrics.marginX, metrics.metaSize, 1.25);

      const override = tailored.educationOverrides[edu.id];
      const excludedIds = override?.excludedProjectIds ?? [];
      const visibleProjects = (edu.projects ?? []).filter(
        (p) => !excludedIds.includes(p.id)
      );

      if (visibleProjects.length > 0) {
        y += metrics.itemSubGap;
        const projIndent = metrics.bulletIndent * 0.65;
        const projX = metrics.marginX + projIndent;
        const projMaxW = contentWidth - projIndent;
        const projLineRatio = 1.25;
        const projBox = metrics.metaSize * projLineRatio;
        const projBaseline =
          (projBox - metrics.metaSize) / 2 + metrics.metaSize * 0.82;

        visibleProjects.forEach((proj, pIdx) => {
          if (pIdx > 0) y += metrics.bulletGap;

          const safeUrl = sanitizeExternalUrl(proj.url);
          const displayUrl = safeUrl ? formatDisplayUrl(proj.url) : "";
          const projSummary = normalizeSingleParagraph(
            override?.projectSummaries?.[proj.id] ?? proj.summary
          );
          const techSuffix =
            (proj.technologies ?? []).length > 0
              ? ` (${(proj.technologies ?? []).join(" | ")})`
              : "";

          const titlePrefix = `${labels.projectLabel}: ${proj.name}`;
          doc.setFont(fontFamily, "bold");
          doc.setFontSize(metrics.metaSize);
          const titleW = doc.getTextWidth(titlePrefix);

          doc.setFont(fontFamily, "normal");
          const urlW = displayUrl ? doc.getTextWidth(` ${displayUrl}`) : 0;

          const remainderText = `${projSummary ? ` — ${projSummary}` : ""}${techSuffix}`;

          // Draw bold project title on first line, plus inline clickable URL if it fits
          if (titleW + urlW <= projMaxW) {
            doc.setFont(fontFamily, "bold");
            doc.setTextColor(...inkDark);
            drawText(titlePrefix, projX, y + projBaseline);

            let cursorX = projX + titleW;
            if (safeUrl && displayUrl) {
              doc.setFont(fontFamily, "normal");
              doc.setTextColor(...accentTeal);
              const spaceW = doc.getTextWidth(" ");
              drawText(displayUrl, cursorX + spaceW, y + projBaseline, {
                linkUrl: safeUrl,
              });
              cursorX += urlW;
            }

            if (remainderText) {
              const remainingOnFirstLine = Math.max(0, projX + projMaxW - cursorX);
              doc.setFont(fontFamily, "normal");
              doc.setTextColor(...inkDark);

              // Split remainder carefully: place first segment on line 1 if it fits cleanly
              const words = remainderText.trimStart().split(/\s+/);
              const prefixSpace = remainderText.startsWith(" ") ? " " : "";
              let firstLine = "";
              let wordIdx = 0;
              while (wordIdx < words.length) {
                const candidate =
                  firstLine === ""
                    ? `${prefixSpace}${words[wordIdx]}`
                    : `${firstLine} ${words[wordIdx]}`;
                if (doc.getTextWidth(candidate) <= remainingOnFirstLine) {
                  firstLine = candidate;
                  wordIdx++;
                } else {
                  break;
                }
              }

              if (firstLine.trim()) {
                drawText(firstLine, cursorX, y + projBaseline);
              }
              y += projBox;

              if (wordIdx < words.length) {
                const restText = words.slice(wordIdx).join(" ");
                const wrappedRest: string[] = doc.splitTextToSize(restText, projMaxW);
                drawParagraphLines(wrappedRest, projX, metrics.metaSize, projLineRatio);
              }
            } else {
              y += projBox;
            }
          } else {
            doc.setFont(fontFamily, "bold");
            doc.setTextColor(...inkDark);
            const titleWrapped: string[] = doc.splitTextToSize(titlePrefix, projMaxW);
            drawParagraphLines(titleWrapped, projX, metrics.metaSize, projLineRatio);

            if (safeUrl && displayUrl) {
              doc.setFont(fontFamily, "normal");
              doc.setTextColor(...accentTeal);
              drawParagraphLines([displayUrl], projX, metrics.metaSize, projLineRatio, safeUrl);
            }
            if (remainderText.trim()) {
              doc.setFont(fontFamily, "normal");
              doc.setTextColor(...inkDark);
              const wrappedRest: string[] = doc.splitTextToSize(
                remainderText.replace(/^\s*—\s*/, ""),
                projMaxW
              );
              drawParagraphLines(wrappedRest, projX, metrics.metaSize, projLineRatio);
            }
          }
        });
      }
    });
  };

  if (academicEdu.length > 0) {
    drawSectionHeader(labels.academicEducation);
    renderEducationItems(academicEdu);
  }

  // 5B. Complementary / Extracurriculars (Formação Complementar / Extracurriculars)
  if (extracurricularEdu.length > 0) {
    drawSectionHeader(labels.extracurriculars);
    renderEducationItems(extracurricularEdu);
  }

  // 6. Certifications (TOEFL, OCI Associate, etc., latest first)
  const certMap = new Map((profile.certifications ?? []).map((c) => [c.id, c]));
  const orderedCerts = sortCertificationsLatestFirst(
    (tailored.certificationOrder ?? (profile.certifications ?? []).map((c) => c.id))
      .map((id) => certMap.get(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c))
      .filter((c) => tailored.certificationOverrides?.[c.id]?.included ?? true)
  );

  if (orderedCerts.length > 0) {
    drawSectionHeader(labels.certifications);
    orderedCerts.forEach((cert, idx) => {
      if (idx > 0) y += metrics.itemGap * 0.8;

      const rowBox = metrics.bodySize * metrics.lineHeight;
      const rowBaseline = (rowBox - metrics.bodySize) / 2 + metrics.bodySize * 0.82;

      let rightW = 0;
      if (cert.date) {
        doc.setFont(fontFamily, "normal");
        doc.setFontSize(metrics.metaSize);
        rightW = doc.getTextWidth(cert.date) + 12;
        doc.setTextColor(...inkSlate);
        drawText(cert.date, metrics.marginX + contentWidth, y + rowBaseline, {
          align: "right",
        });
      }

      doc.setFont(fontFamily, "bold");
      doc.setFontSize(metrics.bodySize);
      doc.setTextColor(...inkDark);
      const certTitle = cert.issuer ? `${cert.name} — ${cert.issuer}` : cert.name;
      const titleLines: string[] = doc.splitTextToSize(
        certTitle,
        Math.max(120, contentWidth - rightW)
      );
      drawParagraphLines(titleLines, metrics.marginX, metrics.bodySize, metrics.lineHeight);

      if (cert.credentialDetail) {
        doc.setFont(fontFamily, "normal");
        doc.setFontSize(metrics.metaSize);
        doc.setTextColor(...inkSlate);
        const detailLines: string[] = doc.splitTextToSize(cert.credentialDetail, contentWidth);
        drawParagraphLines(detailLines, metrics.marginX, metrics.metaSize, 1.24);
      }
    });
  }

  // 7. Languages
  const activeLanguages = (profile.languages ?? []).filter((l) => l.trim());
  if (activeLanguages.length > 0) {
    drawSectionHeader(labels.languages);
    doc.setFont(fontFamily, "normal");
    doc.setFontSize(metrics.bodySize);
    doc.setTextColor(...inkDark);
    const langLine = activeLanguages.join("  |  ");
    const lines: string[] = doc.splitTextToSize(langLine, contentWidth);
    drawParagraphLines(lines, metrics.marginX, metrics.bodySize, metrics.lineHeight);
  }

  return y + metrics.marginY;
}

export function computeFittedResumeMetrics(
  profile: UserProfile,
  tailored: TailoredCVState,
  options: ResumeStyleOptions,
  cvLanguage: CvLanguage
): { metrics: ResumeMetrics; scaleApplied: number; fillPercent: number; overflows: boolean } {
  const format = options.paperSize === "a4" ? "a4" : "letter";
  const probeDoc = new jsPDF({ unit: "pt", format });
  const pageHeight = probeDoc.internal.pageSize.getHeight();
  const baseMetrics = getBaseMetrics(options.density);

  const baseNeeded = renderCvToDoc(
    probeDoc,
    profile,
    tailored,
    options,
    baseMetrics,
    cvLanguage,
    true
  );
  const fillPercent = Math.round((baseNeeded / pageHeight) * 100);

  const scaleCandidates = [1.0, 0.96, 0.92, 0.88, 0.84, 0.8, 0.76, 0.72];
  let chosenScale = scaleCandidates[scaleCandidates.length - 1];
  let chosenMetrics = scaleMetrics(baseMetrics, chosenScale);

  for (const factor of scaleCandidates) {
    const candidate = scaleMetrics(baseMetrics, factor);
    const neededHeight = renderCvToDoc(
      probeDoc,
      profile,
      tailored,
      options,
      candidate,
      cvLanguage,
      true
    );
    if (neededHeight <= pageHeight) {
      chosenScale = factor;
      chosenMetrics = candidate;
      break;
    }
  }

  return {
    metrics: chosenMetrics,
    scaleApplied: chosenScale,
    fillPercent,
    overflows: baseNeeded > pageHeight,
  };
}

export function exportTailoredResumePdf(
  profile: UserProfile,
  tailored: TailoredCVState,
  options: ResumeStyleOptions,
  cvLanguage: CvLanguage
): { filename: string; scaleApplied: number } {
  const format = options.paperSize === "a4" ? "a4" : "letter";
  const { metrics, scaleApplied } = computeFittedResumeMetrics(
    profile,
    tailored,
    options,
    cvLanguage
  );

  const finalDoc = new jsPDF({
    unit: "pt",
    format,
    compress: true,
  });

  finalDoc.setProperties({
    title: `${profile.contact.fullName} — ${tailored.jobTitle || "Resume"}`,
    subject: "Tailored ATS Resume",
    author: profile.contact.fullName,
    keywords: tailored.keywords
      .filter((k) => k.included)
      .map((k) => k.term)
      .join(", "),
  });

  renderCvToDoc(finalDoc, profile, tailored, options, metrics, cvLanguage, false);

  const cleanName = (profile.contact.fullName || "Candidate")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  const cleanRole = (tailored.company || tailored.jobTitle || "Tailored_CV")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 32);

  const filename = `${cleanName}_${cleanRole}_CV.pdf`;
  finalDoc.save(filename);

  return { filename, scaleApplied };
}
