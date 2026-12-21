import { useEffect, useMemo } from "react";
import { getCvLabels } from "../i18n";
import type {
  CvLanguage,
  ResumeStyleOptions,
  TailoredCVState,
  UserProfile,
} from "../types";
import {
  computeFittedResumeMetrics,
  formatDisplayUrl,
  sanitizeExternalUrl,
} from "../utils/pdfExport";
import {
  getPageDimensionsPt,
  normalizeSingleParagraph,
  sortCertificationsLatestFirst,
  sortEducationLatestFirst,
  sortExperiencesLatestFirst,
} from "../utils/resumeLayout";

interface ResumePreviewProps {
  profile: UserProfile;
  tailored: TailoredCVState;
  styleOptions: ResumeStyleOptions;
  cvLanguage: CvLanguage;
  onPageFitChange?: (fillPercent: number, overflows: boolean) => void;
}

function AsdInfinityBadge({ sizePx = 15 }: { sizePx?: number }) {
  return (
    <span
      className="inline-flex items-center gap-1 shrink-0"
      title="ASD / TEA Neurodiversity"
    >
      <svg
        width={sizePx * 1.75}
        height={sizePx}
        viewBox="0 0 36 20"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="asd-spectrum" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#E40303" />
            <stop offset="22%" stopColor="#FF8C00" />
            <stop offset="45%" stopColor="#E5B800" />
            <stop offset="65%" stopColor="#008026" />
            <stop offset="82%" stopColor="#24408E" />
            <stop offset="100%" stopColor="#732982" />
          </linearGradient>
        </defs>
        <path
          d="M10.5 16C6.4 16 3.5 13.3 3.5 10C3.5 6.7 6.4 4 10.5 4C14.8 4 17.2 8 18 10C18.8 12 21.2 16 25.5 16C29.6 16 32.5 13.3 32.5 10C32.5 6.7 29.6 4 25.5 4C21.2 4 18.8 8 18 10C17.2 12 14.8 16 10.5 16Z"
          stroke="url(#asd-spectrum)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="text-[7.5pt] font-bold tracking-wider text-[#4A4F5E]">
        TEA
      </span>
    </span>
  );
}

export function ResumePreview({
  profile,
  tailored,
  styleOptions,
  cvLanguage,
  onPageFitChange,
}: ResumePreviewProps) {
  const labels = getCvLabels(cvLanguage);
  const pageDims = getPageDimensionsPt(styleOptions.paperSize);

  const fitInfo = useMemo(
    () => computeFittedResumeMetrics(profile, tailored, styleOptions, cvLanguage),
    [profile, tailored, styleOptions, cvLanguage]
  );

  useEffect(() => {
    onPageFitChange?.(fitInfo.fillPercent, fitInfo.overflows);
  }, [fitInfo.fillPercent, fitInfo.overflows, onPageFitChange]);

  const metrics = fitInfo.metrics;
  const fontFamilyClass =
    styleOptions.fontStyle === "serif"
      ? "font-[Georgia,Times_New_Roman,serif]"
      : "font-sans";

  const activeKeywords = tailored.keywords.filter((k) => k.included).map((k) => k.term);
  const summaryText = normalizeSingleParagraph(tailored.uniqueSummary);

  const expMap = new Map(profile.experiences.map((e) => [e.id, e]));
  const orderedExperiences = sortExperiencesLatestFirst(
    tailored.experienceOrder
      .map((id) => expMap.get(id))
      .filter((e): e is NonNullable<typeof e> => Boolean(e))
      .filter((e) => tailored.experienceOverrides[e.id]?.included ?? true)
  );

  const eduMap = new Map(profile.education.map((e) => [e.id, e]));
  const orderedEduAll = sortEducationLatestFirst(
    tailored.educationOrder
      .map((id) => eduMap.get(id))
      .filter((e): e is NonNullable<typeof e> => Boolean(e))
      .filter((e) => tailored.educationOverrides[e.id]?.included ?? true)
  );

  const academicEducation = orderedEduAll.filter(
    (e) => (e.category ?? "extracurricular") === "academic"
  );
  const extracurricularEducation = orderedEduAll.filter(
    (e) => (e.category ?? "extracurricular") !== "academic"
  );

  const certMap = new Map((profile.certifications ?? []).map((c) => [c.id, c]));
  const orderedCertifications = sortCertificationsLatestFirst(
    (
      tailored.certificationOrder ?? (profile.certifications ?? []).map((c) => c.id)
    )
      .map((id) => certMap.get(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c))
      .filter((c) => tailored.certificationOverrides?.[c.id]?.included ?? true)
  );

  const activeLanguages = (profile.languages ?? []).filter((l) => l.trim());

  const linkedinSafe = sanitizeExternalUrl(profile.contact.linkedinUrl);
  const portfolioSafe = sanitizeExternalUrl(profile.contact.portfolioUrl);

  const sectionHeaderStyle = {
    fontSize: `${metrics.sectionSize}pt`,
    lineHeight: 1.2,
    marginTop: `${metrics.sectionTopGap}pt`,
    paddingBottom: `${metrics.ruleGap}pt`,
    marginBottom: `${metrics.sectionBodyGap}pt`,
  };

  const bodyTextStyle = {
    fontSize: `${metrics.bodySize}pt`,
    lineHeight: metrics.lineHeight,
  };

  const metaTextStyle = {
    fontSize: `${metrics.metaSize}pt`,
    lineHeight: 1.25,
  };

  const renderEduSection = (title: string, items: typeof academicEducation) => {
    if (items.length === 0) return null;
    return (
      <section>
        <h2
          style={sectionHeaderStyle}
          className="font-bold uppercase text-[#2E6662] border-b border-[#C8D5B9] tracking-[0.04em]"
        >
          {title}
        </h2>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: `${metrics.itemGap}pt`,
          }}
        >
          {items.map((edu) => {
            const override = tailored.educationOverrides[edu.id];
            const excludedIds = override?.excludedProjectIds ?? [];
            const visibleProjects = (edu.projects ?? []).filter(
              (p) => !excludedIds.includes(p.id)
            );
            return (
              <div key={edu.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 style={bodyTextStyle} className="font-bold text-[#1E222A]">
                    {edu.credential}
                    {edu.fieldOfStudy ? ` — ${edu.fieldOfStudy}` : ""}
                  </h3>
                  <span
                    style={metaTextStyle}
                    className="text-[#4A4F5E] tabular-nums whitespace-nowrap shrink-0"
                  >
                    {edu.hours !== null && edu.hours > 0
                      ? `${edu.hours.toLocaleString()}${labels.hrs}`
                      : ""}
                    {edu.hours !== null && edu.hours > 0 && edu.dates ? " · " : ""}
                    {edu.dates}
                  </span>
                </div>
                <p style={metaTextStyle} className="text-[#4A4F5E]">
                  {edu.institution}
                  {edu.highlights ? ` — ${edu.highlights}` : ""}
                </p>

                {visibleProjects.length > 0 && (
                  <div
                    style={{
                      marginTop: `${metrics.itemSubGap}pt`,
                      paddingLeft: `${metrics.bulletIndent * 0.65}pt`,
                      display: "flex",
                      flexDirection: "column",
                      gap: `${metrics.bulletGap}pt`,
                    }}
                  >
                    {visibleProjects.map((proj) => {
                      const safeUrl = sanitizeExternalUrl(proj.url);
                      const projSummary = normalizeSingleParagraph(
                        override?.projectSummaries?.[proj.id] ?? proj.summary
                      );
                      const techList = proj.technologies ?? [];
                      return (
                        <div key={proj.id} style={metaTextStyle} className="text-[#1E222A]">
                          <span className="font-semibold text-[#1E222A]">
                            {labels.projectLabel}: {proj.name}
                          </span>
                          {safeUrl && (
                            <>
                              {" "}
                              <a
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#2E6662] underline decoration-[#8FC0A9] underline-offset-2"
                              >
                                {formatDisplayUrl(proj.url)}
                              </a>
                            </>
                          )}
                          {projSummary && <span> — {projSummary}</span>}
                          {techList.length > 0 && (
                            <span className="text-[#4A4F5E]">
                              {" "}
                              ({techList.join(" | ")})
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div id="ats-print-container" className="w-full flex flex-col items-center">
      <div className="w-full overflow-x-auto pb-2 flex justify-center">
        <div
          id="ats-cv-sheet"
          style={{
            width: `${pageDims.width}pt`,
            minHeight: `${pageDims.height}pt`,
            padding: `${metrics.marginY}pt ${metrics.marginX}pt`,
          }}
          className={`bg-white text-[#1E222A] border border-[#C8D5B9] shadow-sm shrink-0 ${fontFamilyClass}`}
        >
          {/* Candidate Header: Name/Title left, Contacts + ASD/TEA logo right */}
          <header>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <h1
                  style={{ fontSize: `${metrics.nameSize}pt`, lineHeight: 1.15 }}
                  className="font-bold uppercase text-[#1E222A] tracking-tight"
                >
                  {profile.contact.fullName || "Alex Furukawa"}
                </h1>
                {(tailored.jobTitle || profile.contact.headline) && (
                  <p
                    style={{
                      fontSize: `${metrics.subtitleSize}pt`,
                      lineHeight: 1.22,
                      marginTop: "1.5pt",
                    }}
                    className="font-normal text-[#2E6662]"
                  >
                    {tailored.jobTitle || profile.contact.headline}
                  </p>
                )}
              </div>

              <div
                style={{ fontSize: `${metrics.metaSize}pt`, lineHeight: 1.28 }}
                className="text-right text-[#4A4F5E] shrink-0 flex flex-col items-end"
              >
                <div className="flex items-center justify-end gap-2">
                  {profile.contact.location && <span>{profile.contact.location}</span>}
                  {profile.showAsdLogo && <AsdInfinityBadge sizePx={13} />}
                </div>
                {profile.contact.phone && <span>{profile.contact.phone}</span>}
                <div className="flex flex-wrap items-center justify-end gap-x-1.5">
                  {profile.contact.email && (
                    <a
                      href={`mailto:${profile.contact.email.trim()}`}
                      className="text-[#2E6662] underline decoration-[#8FC0A9] underline-offset-2"
                    >
                      {profile.contact.email}
                    </a>
                  )}
                  {profile.contact.linkedinUrl && linkedinSafe && (
                    <>
                      {profile.contact.email && (
                        <span aria-hidden="true" className="text-[#8FC0A9]">
                          |
                        </span>
                      )}
                      <a
                        href={linkedinSafe}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#2E6662] underline decoration-[#8FC0A9] underline-offset-2"
                      >
                        {formatDisplayUrl(profile.contact.linkedinUrl)}
                      </a>
                    </>
                  )}
                  {profile.contact.portfolioUrl && portfolioSafe && (
                    <>
                      <span aria-hidden="true" className="text-[#8FC0A9]">
                        |
                      </span>
                      <a
                        href={portfolioSafe}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#2E6662] underline decoration-[#8FC0A9] underline-offset-2"
                      >
                        {formatDisplayUrl(profile.contact.portfolioUrl)}
                      </a>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* LGBT Pride Colorful Top Line */}
            {profile.showPrideLine && (
              <div
                style={{ marginTop: `${metrics.headerMetaGap}pt`, marginBottom: "3pt" }}
                className="flex w-full h-[2pt] overflow-hidden"
                aria-hidden="true"
              >
                <span className="flex-1 bg-[#E40303]" />
                <span className="flex-1 bg-[#FF8C00]" />
                <span className="flex-1 bg-[#FFD200]" />
                <span className="flex-1 bg-[#008026]" />
                <span className="flex-1 bg-[#24408E]" />
                <span className="flex-1 bg-[#732982]" />
              </div>
            )}
          </header>

          {/* 1. Unique Tailored Summary (single paragraph) */}
          {summaryText && (
            <section>
              <h2
                style={sectionHeaderStyle}
                className="font-bold uppercase text-[#2E6662] border-b border-[#C8D5B9] tracking-[0.04em]"
              >
                {labels.summary}
              </h2>
              <p style={bodyTextStyle} className="text-[#1E222A]">
                {summaryText}
              </p>
            </section>
          )}

          {/* 2. Core Competencies / Competências (pipe-separated) */}
          {activeKeywords.length > 0 && (
            <section>
              <h2
                style={sectionHeaderStyle}
                className="font-bold uppercase text-[#2E6662] border-b border-[#C8D5B9] tracking-[0.04em]"
              >
                {labels.competencies}
              </h2>
              <p style={bodyTextStyle} className="text-[#1E222A]">
                {activeKeywords.join("  |  ")}
              </p>
            </section>
          )}

          {/* 3. Professional Experience */}
          {orderedExperiences.length > 0 && (
            <section>
              <h2
                style={sectionHeaderStyle}
                className="font-bold uppercase text-[#2E6662] border-b border-[#C8D5B9] tracking-[0.04em]"
              >
                {labels.experience}
              </h2>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: `${metrics.itemGap}pt`,
                }}
              >
                {orderedExperiences.map((exp) => {
                  const expParagraph = normalizeSingleParagraph(
                    (tailored.experienceOverrides[exp.id]?.bullets ?? exp.bullets)
                      .filter((b) => b.trim())
                      .join(" ")
                  );
                  return (
                    <div key={exp.id}>
                      <div className="flex items-baseline justify-between gap-3">
                        <h3 style={bodyTextStyle} className="font-bold text-[#1E222A]">
                          {exp.role}
                          {exp.fieldOfTrack?.trim() ? ` — ${exp.fieldOfTrack.trim()}` : ""}
                        </h3>
                        <span
                          style={metaTextStyle}
                          className="text-[#4A4F5E] tabular-nums whitespace-nowrap shrink-0"
                        >
                          {exp.startDate} – {exp.isCurrent ? labels.present : exp.endDate}
                        </span>
                      </div>
                      <p style={metaTextStyle} className="font-semibold text-[#4A4F5E]">
                        {exp.company}
                        {exp.location ? ` — ${exp.location}` : ""}
                      </p>
                      {expParagraph && (
                        <p
                          style={{
                            ...bodyTextStyle,
                            marginTop: `${metrics.itemSubGap}pt`,
                          }}
                          className="text-[#1E222A]"
                        >
                          {expParagraph}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 4A. Academic Education */}
          {renderEduSection(labels.academicEducation, academicEducation)}

          {/* 5B. Complementary / Extracurriculars */}
          {renderEduSection(labels.extracurriculars, extracurricularEducation)}

          {/* 6. Certifications */}
          {orderedCertifications.length > 0 && (
            <section>
              <h2
                style={sectionHeaderStyle}
                className="font-bold uppercase text-[#2E6662] border-b border-[#C8D5B9] tracking-[0.04em]"
              >
                {labels.certifications}
              </h2>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: `${metrics.itemGap * 0.8}pt`,
                }}
              >
                {orderedCertifications.map((cert) => (
                  <div key={cert.id}>
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 style={bodyTextStyle} className="font-bold text-[#1E222A]">
                        {cert.name}
                        {cert.issuer ? ` — ${cert.issuer}` : ""}
                      </h3>
                      {cert.date && (
                        <span
                          style={metaTextStyle}
                          className="text-[#4A4F5E] tabular-nums whitespace-nowrap shrink-0"
                        >
                          {cert.date}
                        </span>
                      )}
                    </div>
                    {cert.credentialDetail && (
                      <p style={metaTextStyle} className="text-[#4A4F5E]">
                        {cert.credentialDetail}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 7. Languages */}
          {activeLanguages.length > 0 && (
            <section>
              <h2
                style={sectionHeaderStyle}
                className="font-bold uppercase text-[#2E6662] border-b border-[#C8D5B9] tracking-[0.04em]"
              >
                {labels.languages}
              </h2>
              <p style={bodyTextStyle} className="text-[#1E222A]">
                {activeLanguages.join("  |  ")}
              </p>
            </section>
          )}

          {fitInfo.overflows && (
            <div className="no-print mt-3 pt-2 border-t border-dashed border-amber-700/40 text-[11px] font-medium text-amber-900">
              Preview exceeds 1 page ({fitInfo.fillPercent}%). Choose &ldquo;Compact&rdquo; or toggle an item off — PDF export automatically fits to 1 page.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
