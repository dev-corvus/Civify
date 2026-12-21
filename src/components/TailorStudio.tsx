import { useCallback, useState } from "react";
import {
  BookmarkPlus,
  Check,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
} from "lucide-react";
import type {
  CvLanguage,
  DensityPreset,
  PaperSize,
  ResumeFontStyle,
  ResumeStyleOptions,
  TailoredCVState,
  UserProfile,
} from "../types";
import { SAMPLE_JOBS } from "../data/defaultProfile";
import { ResumePreview } from "./ResumePreview";
import { sanitizeExternalUrl } from "../utils/pdfExport";
import {
  normalizeSingleParagraph,
  sortCertificationsLatestFirst,
  sortEducationLatestFirst,
  sortExperiencesLatestFirst,
} from "../utils/resumeLayout";

interface TailorStudioProps {
  profile: UserProfile;
  tailored: TailoredCVState;
  onChangeTailored: (next: TailoredCVState) => void;
  styleOptions: ResumeStyleOptions;
  onChangeStyleOptions: (next: ResumeStyleOptions) => void;
  cvLanguage: CvLanguage;
  onChangeCvLanguage: (lang: CvLanguage) => void;
  onSaveResume: () => void;
  onExportPdf: () => void;
  onOpenProfile: () => void;
}

type StudioEditorTab = "summary" | "competencies" | "sections";

export function TailorStudio({
  profile,
  tailored,
  onChangeTailored,
  styleOptions,
  onChangeStyleOptions,
  cvLanguage,
  onChangeCvLanguage,
  onSaveResume,
  onExportPdf,
  onOpenProfile,
}: TailorStudioProps) {
  const [editorTab, setEditorTab] = useState<StudioEditorTab>("summary");
  const [isFetchingUrl, setIsFetchingUrl] = useState(false);
  const [isTailoring, setIsTailoring] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [customCompetency, setCustomCompetency] = useState("");
  const [showDescriptionBox, setShowDescriptionBox] = useState(true);
  const [pageFit, setPageFit] = useState({ fillPercent: 85, overflows: false });

  const handlePageFitChange = useCallback((fillPercent: number, overflows: boolean) => {
    setPageFit((prev) =>
      prev.fillPercent === fillPercent && prev.overflows === overflows
        ? prev
        : { fillPercent, overflows }
    );
  }, []);

  const apiBase = (
    (import.meta.env.VITE_API_BASE_URL as string | undefined) || ""
  ).replace(/\/+$/, "");

  const readApiJson = async (res: Response) => {
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      const rawText = (await res.text().catch(() => "")).trim().slice(0, 160);
      const snippet = rawText && !rawText.startsWith("<") ? ` — ${rawText}` : "";
      throw new Error(
        `API request failed (HTTP ${res.status})${snippet}. Check that /api/health returns {"ok":true} and inspect your host's function logs.`
      );
    }
    return res.json();
  };

  const handleFetchJobUrl = async () => {
    if (!tailored.jobUrl.trim()) {
      setErrorBanner("Paste a job posting URL first, or paste the job description below.");
      return;
    }
    setErrorBanner(null);
    setStatusNote(null);
    setIsFetchingUrl(true);

    try {
      const res = await fetch(`${apiBase}/api/job/extract`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobUrl: tailored.jobUrl.trim() }),
      });
      const data = await readApiJson(res);
      if (!res.ok) {
        throw new Error(data.error || "Could not read job posting.");
      }

      onChangeTailored({
        ...tailored,
        jobTitle: data.jobTitle || tailored.jobTitle,
        company: data.company || tailored.company,
        jobDescription: data.cleanDescription || tailored.jobDescription,
        updatedAt: new Date().toISOString(),
      });
      setShowDescriptionBox(true);
      setStatusNote("Job posting loaded. Ready to generate your tailored CV.");
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to extract job posting.");
      setShowDescriptionBox(true);
    } finally {
      setIsFetchingUrl(false);
    }
  };

  const handleTailorCv = async (
    overrideDesc?: string,
    overrideUrl?: string,
    overrideLang?: CvLanguage
  ) => {
    const descToUse = (overrideDesc ?? tailored.jobDescription).trim();
    const urlToUse = (overrideUrl ?? tailored.jobUrl).trim();
    const targetCvLang = overrideLang ?? cvLanguage;

    if (!urlToUse && descToUse.length < 40) {
      setErrorBanner("Enter a job link or paste a job description to tailor your CV.");
      return;
    }

    setErrorBanner(null);
    setStatusNote(null);
    setIsTailoring(true);

    try {
      const res = await fetch(`${apiBase}/api/cv/tailor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobUrl: urlToUse,
          jobDescription: descToUse,
          profile,
          language: targetCvLang,
        }),
      });
      const data = await readApiJson(res);
      if (!res.ok) {
        throw new Error(data.error || "Tailoring request failed.");
      }

      const nextExpOverrides = { ...tailored.experienceOverrides };
      if (Array.isArray(data.tailoredExperiences)) {
        for (const item of data.tailoredExperiences as Array<{
          id: string;
          includeByDefault: boolean;
          tailoredBullets: string[];
        }>) {
          if (item && item.id) {
            const combinedParagraph = Array.isArray(item.tailoredBullets)
              ? normalizeSingleParagraph(item.tailoredBullets.join(" "))
              : "";
            nextExpOverrides[item.id] = {
              id: item.id,
              included: item.includeByDefault ?? true,
              bullets: combinedParagraph ? [combinedParagraph] : [],
            };
          }
        }
      }

      const rankedEdu: string[] = Array.isArray(data.rankedEducationIds)
        ? data.rankedEducationIds
        : profile.education.map((e) => e.id);

      const tailoredProjSummaries = new Map<string, string>();
      if (Array.isArray(data.projectHighlights)) {
        for (const ph of data.projectHighlights as Array<{
          id: string;
          tailoredSummary: string;
        }>) {
          if (ph && ph.id && ph.tailoredSummary) {
            tailoredProjSummaries.set(
              ph.id,
              normalizeSingleParagraph(ph.tailoredSummary)
            );
          }
        }
      }

      const nextEduOverrides = { ...tailored.educationOverrides };
      profile.education.forEach((edu) => {
        const idx = rankedEdu.indexOf(edu.id);
        const prevOverride = nextEduOverrides[edu.id];
        const projectSummaries: Record<string, string> = {};
        (edu.projects ?? []).forEach((proj) => {
          const tailoredText = tailoredProjSummaries.get(proj.id);
          if (tailoredText) {
            projectSummaries[proj.id] = tailoredText;
          }
        });
        nextEduOverrides[edu.id] = {
          id: edu.id,
          included:
            edu.category === "academic" ||
            (edu.projects?.length ?? 0) > 0 ||
            (idx === -1 ? true : idx < 6),
          excludedProjectIds: prevOverride?.excludedProjectIds ?? [],
          projectSummaries,
        };
      });

      // Strictly preserve latest-first chronological order in every section
      const mergedExpOrder = sortExperiencesLatestFirst(profile.experiences).map((e) => e.id);
      const mergedEduOrder = sortEducationLatestFirst(profile.education).map((e) => e.id);

      const keywords = Array.isArray(data.keywords)
        ? (
            data.keywords as Array<{
              term: string;
              category: string;
              reason: string;
            }>
          ).map((kw) => ({
            term: kw.term,
            category: (kw.category === "matched" ? "matched" : "recommended") as
              | "matched"
              | "recommended",
            reason: kw.reason || "",
            included: kw.category === "matched",
          }))
        : tailored.keywords;

      const singleParagraphSummary = normalizeSingleParagraph(
        data.uniqueSummary || tailored.uniqueSummary
      );

      onChangeTailored({
        ...tailored,
        jobUrl: urlToUse,
        jobTitle: data.jobTitle || tailored.jobTitle,
        company: data.company || tailored.company,
        jobDescription:
          data.resolvedJobDescription || data.extractedDescription || descToUse,
        uniqueSummary: singleParagraphSummary,
        keywords,
        experienceOverrides: nextExpOverrides,
        experienceOrder: mergedExpOrder,
        educationOverrides: nextEduOverrides,
        educationOrder: mergedEduOrder,
        matchNotes: Array.isArray(data.matchNotes) ? data.matchNotes : [],
        cvLanguage: targetCvLang,
        updatedAt: new Date().toISOString(),
      });

      setStatusNote(
        `Generated tailored CV in ${targetCvLang === "en" ? "English" : "Portuguese (Brazil)"}.`
      );
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Could not tailor CV right now."
      );
    } finally {
      setIsTailoring(false);
    }
  };

  const handleLoadSampleJob = (sampleId: string) => {
    const sample = SAMPLE_JOBS.find((s) => s.id === sampleId);
    if (!sample) return;
    setErrorBanner(null);
    onChangeTailored({
      ...tailored,
      jobUrl: sample.jobUrl,
      jobTitle: sample.jobTitle,
      company: sample.company,
      jobDescription: sample.jobDescription,
    });
    setShowDescriptionBox(true);
    void handleTailorCv(sample.jobDescription, sample.jobUrl);
  };

  const toggleCompetency = (term: string) => {
    onChangeTailored({
      ...tailored,
      keywords: tailored.keywords.map((kw) =>
        kw.term === term ? { ...kw, included: !kw.included } : kw
      ),
      updatedAt: new Date().toISOString(),
    });
  };

  const addCustomCompetency = () => {
    const trimmed = customCompetency.trim();
    if (!trimmed) return;
    if (tailored.keywords.some((k) => k.term.toLowerCase() === trimmed.toLowerCase())) {
      setCustomCompetency("");
      return;
    }
    onChangeTailored({
      ...tailored,
      keywords: [
        {
          term: trimmed,
          category: "matched",
          reason: "Added manually",
          included: true,
        },
        ...tailored.keywords,
      ],
      updatedAt: new Date().toISOString(),
    });
    setCustomCompetency("");
  };

  const matchedCompetencies = tailored.keywords.filter((k) => k.category === "matched");
  const recommendedCompetencies = tailored.keywords.filter(
    (k) => k.category === "recommended"
  );
  const includedCount = tailored.keywords.filter((k) => k.included).length;

  const summaryWords = tailored.uniqueSummary.trim()
    ? normalizeSingleParagraph(tailored.uniqueSummary).split(/\s+/).length
    : 0;

  const sortedExperiences = sortExperiencesLatestFirst(profile.experiences);
  const sortedEducation = sortEducationLatestFirst(profile.education);
  const academicEduIds = sortedEducation
    .filter((e) => (e.category ?? "extracurricular") === "academic")
    .map((e) => e.id);
  const extracurricularEduIds = sortedEducation
    .filter((e) => (e.category ?? "extracurricular") !== "academic")
    .map((e) => e.id);

  const certs = sortCertificationsLatestFirst(profile.certifications ?? []);
  const certOrder = certs.map((c) => c.id);

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-8 py-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Job Link Input + Tailoring Controls */}
        <div className="no-print xl:col-span-5 space-y-6">
          <section className="p-6 rounded-xl border border-[#C8D5B9] bg-white/85 space-y-4">
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#222630] tracking-tight">
                Tailor CV to Job Link
              </h1>
              <p className="text-xs text-[#696D7D] mt-1">
                Paste a job posting link or description to generate a unique single-paragraph summary and matched competencies from{" "}
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="text-[#2E6662] underline underline-offset-2 font-medium cursor-pointer"
                >
                  your profile
                </button>
                .
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Link2
                  className="w-4 h-4 text-[#696D7D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="url"
                  value={tailored.jobUrl}
                  onChange={(e) =>
                    onChangeTailored({ ...tailored, jobUrl: e.target.value })
                  }
                  placeholder="https://company.com/careers/role"
                  aria-label="Job posting URL"
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/35 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                />
              </div>
              <button
                type="button"
                disabled={isFetchingUrl || isTailoring}
                onClick={handleFetchJobUrl}
                className="px-3.5 py-2.5 text-xs font-semibold rounded-lg border border-[#8FC0A9] bg-[#FAF3DD] text-[#222630] hover:bg-[#C8D5B9]/40 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isFetchingUrl ? "Reading Link..." : "Read Link"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-semibold text-[#4A4F5E]">
                  Target Role Title
                </span>
                <input
                  type="text"
                  value={tailored.jobTitle}
                  onChange={(e) =>
                    onChangeTailored({ ...tailored, jobTitle: e.target.value })
                  }
                  placeholder="e.g. Junior Full-Stack Developer"
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/35 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-[#4A4F5E]">Company</span>
                <input
                  type="text"
                  value={tailored.company}
                  onChange={(e) =>
                    onChangeTailored({ ...tailored, company: e.target.value })
                  }
                  placeholder="e.g. Target Company"
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/35 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                />
              </label>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#4A4F5E]">
                  Job Description Text
                </span>
                <button
                  type="button"
                  onClick={() => setShowDescriptionBox((v) => !v)}
                  className="text-xs font-medium text-[#2E6662] hover:underline cursor-pointer"
                >
                  {showDescriptionBox ? "Hide text" : "Edit / paste text"}
                </button>
              </div>
              {showDescriptionBox && (
                <textarea
                  rows={5}
                  value={tailored.jobDescription}
                  onChange={(e) =>
                    onChangeTailored({ ...tailored, jobDescription: e.target.value })
                  }
                  placeholder="Paste the job posting responsibilities and requirements here (useful when a job board requires sign-in)..."
                  className="mt-1.5 w-full px-3 py-2 text-xs rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/35 text-[#222630] leading-relaxed focus:outline-none focus:border-[#68B0AB]"
                />
              )}
            </div>

            {errorBanner && (
              <div
                role="alert"
                className="p-3 rounded-lg border border-red-300 bg-red-50 text-xs font-medium text-red-900"
              >
                {errorBanner}
              </div>
            )}

            {statusNote && !errorBanner && (
              <div className="p-3 rounded-lg border border-[#8FC0A9] bg-[#C8D5B9]/35 text-xs font-medium text-[#222630]">
                {statusNote}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#696D7D]">
                <span>Try sample:</span>
                {SAMPLE_JOBS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    disabled={isTailoring}
                    onClick={() => handleLoadSampleJob(sample.id)}
                    className="text-xs font-medium text-[#2E6662] underline underline-offset-2 hover:text-[#222630] cursor-pointer"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={isTailoring || isFetchingUrl}
                onClick={() => void handleTailorCv()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#68B0AB] text-[#1A2426] hover:bg-[#579F9A] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isTailoring ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Tailoring CV...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    <span>Generate Tailored CV</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Step 2: Tailoring Editor Tabs */}
          <section className="rounded-xl border border-[#C8D5B9] bg-white/85 overflow-hidden">
            <div className="flex items-center border-b border-[#C8D5B9] bg-[#FAF3DD]/50 px-4 gap-6 overflow-x-auto">
              {(
                [
                  { id: "summary", label: "Top Summary" },
                  {
                    id: "competencies",
                    label: `Competencies (${includedCount})`,
                  },
                  { id: "sections", label: "Sections & Certs" },
                ] as const
              ).map((tab) => {
                const active = editorTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setEditorTab(tab.id)}
                    className={`py-3 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? "border-[#68B0AB] text-[#222630]"
                        : "border-transparent text-[#696D7D] hover:text-[#222630]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="p-6">
              {editorTab === "summary" && (
                <div className="space-y-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-display text-lg font-semibold text-[#222630]">
                      Unique Top Description
                    </h2>
                    <span className="text-xs text-[#696D7D] tabular-nums">
                      {summaryWords} words
                    </span>
                  </div>
                  <p className="text-xs text-[#696D7D]">
                    Rendered as a single cohesive paragraph directly beneath the header rainbow line.
                  </p>
                  <textarea
                    rows={4}
                    value={tailored.uniqueSummary}
                    onChange={(e) =>
                      onChangeTailored({
                        ...tailored,
                        uniqueSummary: e.target.value.replace(/[\r\n]+/g, " "),
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] leading-relaxed focus:outline-none focus:border-[#68B0AB]"
                  />

                  {tailored.matchNotes.length > 0 && (
                    <div className="pt-2 border-t border-[#C8D5B9]/70 space-y-1.5">
                      <div className="text-xs font-semibold text-[#4A4F5E]">
                        Tailoring Notes
                      </div>
                      <ul className="space-y-1 text-xs text-[#696D7D] list-disc pl-4">
                        {tailored.matchNotes.map((note, idx) => (
                          <li key={idx}>{note}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {editorTab === "competencies" && (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#222630]">
                      Core Competencies &amp; Match
                    </h2>
                    <p className="text-xs text-[#696D7D] mt-0.5">
                      Separated by &ldquo;|&rdquo; on your CV. Click any competency to include or remove it.
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customCompetency}
                      onChange={(e) => setCustomCompetency(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addCustomCompetency();
                        }
                      }}
                      placeholder="Add custom competency..."
                      className="flex-1 px-3 py-2 text-xs rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                    />
                    <button
                      type="button"
                      onClick={addCustomCompetency}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg border border-[#8FC0A9] bg-[#FAF3DD] text-[#222630] hover:bg-[#C8D5B9]/40 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add</span>
                    </button>
                  </div>

                  {matchedCompetencies.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-[#2E6662]">
                        Matched from Your Profile ({matchedCompetencies.length})
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {matchedCompetencies.map((kw) => (
                          <button
                            key={kw.term}
                            type="button"
                            aria-pressed={kw.included}
                            title={kw.reason}
                            onClick={() => toggleCompetency(kw.term)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                              kw.included
                                ? "border-[#68B0AB] bg-[#C8D5B9]/55 text-[#1E222A]"
                                : "border-[#C8D5B9] bg-white text-[#696D7D] hover:text-[#222630]"
                            }`}
                          >
                            {kw.included && (
                              <Check className="w-3 h-3 text-[#2E6662]" aria-hidden="true" />
                            )}
                            <span>{kw.term}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {recommendedCompetencies.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-[#C8D5B9]/70">
                      <div className="text-xs font-semibold text-[#4A4F5E]">
                        Additional Job Posting Terms ({recommendedCompetencies.length})
                      </div>
                      <p className="text-[11px] text-[#696D7D]">
                        Found in the job posting — toggle on only if it reflects your actual experience.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {recommendedCompetencies.map((kw) => (
                          <button
                            key={kw.term}
                            type="button"
                            aria-pressed={kw.included}
                            title={kw.reason}
                            onClick={() => toggleCompetency(kw.term)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                              kw.included
                                ? "border-[#68B0AB] bg-[#8FC0A9]/35 text-[#1E222A]"
                                : "border-dashed border-[#696D7D]/40 bg-white text-[#696D7D] hover:text-[#222630]"
                            }`}
                          >
                            {kw.included ? (
                              <Check className="w-3 h-3 text-[#2E6662]" aria-hidden="true" />
                            ) : (
                              <Plus className="w-3 h-3" aria-hidden="true" />
                            )}
                            <span>{kw.term}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {editorTab === "sections" && (
                <div className="space-y-6">
                  {/* Experience */}
                  <div className="space-y-3">
                    <h2 className="font-display text-lg font-semibold text-[#222630]">
                      Experience ({sortedExperiences.length})
                    </h2>
                    {sortedExperiences.map((exp) => {
                      const override = tailored.experienceOverrides[exp.id] ?? {
                        id: exp.id,
                        included: true,
                        bullets: exp.bullets,
                      };
                      const expParagraph = override.bullets.join(" ").replace(/[\r\n]+/g, " ");
                      return (
                        <div
                          key={exp.id}
                          className="p-3.5 rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/25 space-y-2"
                        >
                          <label className="flex items-start gap-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={override.included}
                              onChange={(e) =>
                                onChangeTailored({
                                  ...tailored,
                                  experienceOverrides: {
                                    ...tailored.experienceOverrides,
                                    [exp.id]: {
                                      ...override,
                                      included: e.target.checked,
                                    },
                                  },
                                })
                              }
                              className="mt-0.5 w-4 h-4 accent-[#68B0AB]"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-[#222630]">
                                {exp.role}
                                {exp.fieldOfTrack?.trim() ? ` — ${exp.fieldOfTrack.trim()}` : ""} ·{" "}
                                {exp.company}
                              </div>
                              <div className="text-[11px] text-[#696D7D] tabular-nums">
                                {exp.startDate} – {exp.isCurrent ? "Present" : exp.endDate}
                              </div>
                            </div>
                          </label>

                          {override.included && (
                            <div className="space-y-1">
                              <span className="block text-[11px] font-medium text-[#696D7D]">
                                Description (single paragraph)
                              </span>
                              <textarea
                                rows={3}
                                value={expParagraph}
                                onChange={(e) =>
                                  onChangeTailored({
                                    ...tailored,
                                    experienceOverrides: {
                                      ...tailored.experienceOverrides,
                                      [exp.id]: {
                                        ...override,
                                        bullets: [e.target.value.replace(/[\r\n]+/g, " ")],
                                      },
                                    },
                                  })
                                }
                                className="w-full px-2.5 py-2 text-xs rounded-md border border-[#C8D5B9] bg-white text-[#222630] leading-relaxed focus:outline-none focus:border-[#68B0AB]"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Academic Education */}
                  <div className="space-y-3 pt-3 border-t border-[#C8D5B9]">
                    <h2 className="font-display text-lg font-semibold text-[#222630]">
                      Academic Education ({academicEduIds.length})
                    </h2>
                    {academicEduIds.map((eduId) => {
                      const edu = profile.education.find((e) => e.id === eduId);
                      if (!edu) return null;
                      const override = tailored.educationOverrides[edu.id] ?? {
                        id: edu.id,
                        included: true,
                        excludedProjectIds: [],
                        projectSummaries: {},
                      };
                      const nestedProjects = edu.projects ?? [];
                      const excludedIds = override.excludedProjectIds ?? [];
                      return (
                        <div
                          key={edu.id}
                          className="p-3 rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/25 space-y-2.5"
                        >
                          <label className="flex items-start gap-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={override.included}
                              onChange={(e) =>
                                onChangeTailored({
                                  ...tailored,
                                  educationOverrides: {
                                    ...tailored.educationOverrides,
                                    [edu.id]: {
                                      ...override,
                                      included: e.target.checked,
                                    },
                                  },
                                })
                              }
                              className="mt-0.5 w-4 h-4 accent-[#68B0AB]"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-[#222630]">
                                {edu.credential}
                                {edu.fieldOfStudy ? ` — ${edu.fieldOfStudy}` : ""}
                              </div>
                              <div className="text-[11px] text-[#696D7D] tabular-nums">
                                {edu.institution}
                                {edu.dates ? ` · ${edu.dates}` : ""}
                              </div>
                            </div>
                          </label>

                          {override.included && nestedProjects.length > 0 && (
                            <div className="pl-6 pt-2 border-t border-[#C8D5B9]/60 space-y-1.5">
                              <div className="text-[11px] font-semibold text-[#4A4F5E]">
                                Projects in this program
                              </div>
                              {nestedProjects.map((proj) => {
                                const projIncluded = !excludedIds.includes(proj.id);
                                const safeUrl = sanitizeExternalUrl(proj.url);
                                return (
                                  <label
                                    key={proj.id}
                                    className="flex items-start gap-2 cursor-pointer"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={projIncluded}
                                      onChange={(e) => {
                                        const nextExcluded = e.target.checked
                                          ? excludedIds.filter((id) => id !== proj.id)
                                          : [...excludedIds, proj.id];
                                        onChangeTailored({
                                          ...tailored,
                                          educationOverrides: {
                                            ...tailored.educationOverrides,
                                            [edu.id]: {
                                              ...override,
                                              excludedProjectIds: nextExcluded,
                                            },
                                          },
                                        });
                                      }}
                                      className="mt-0.5 w-3.5 h-3.5 accent-[#68B0AB]"
                                    />
                                    <div className="min-w-0 flex-1 text-[11px]">
                                      <span className="font-medium text-[#222630]">
                                        {proj.name}
                                      </span>
                                      {safeUrl && (
                                        <a
                                          href={safeUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="ml-1.5 inline-flex items-center gap-0.5 text-[#2E6662] hover:underline"
                                        >
                                          <span>link</span>
                                          <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                                        </a>
                                      )}
                                    </div>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Extracurriculars */}
                  <div className="space-y-3 pt-3 border-t border-[#C8D5B9]">
                    <h2 className="font-display text-lg font-semibold text-[#222630]">
                      Extracurriculars &amp; Hours ({extracurricularEduIds.length})
                    </h2>
                    {extracurricularEduIds.map((eduId) => {
                      const edu = profile.education.find((e) => e.id === eduId);
                      if (!edu) return null;
                      const override = tailored.educationOverrides[edu.id] ?? {
                        id: edu.id,
                        included: true,
                        excludedProjectIds: [],
                        projectSummaries: {},
                      };
                      const nestedProjects = edu.projects ?? [];
                      const excludedIds = override.excludedProjectIds ?? [];
                      return (
                        <div
                          key={edu.id}
                          className="p-3 rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/25 space-y-2.5"
                        >
                          <label className="flex items-start gap-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={override.included}
                              onChange={(e) =>
                                onChangeTailored({
                                  ...tailored,
                                  educationOverrides: {
                                    ...tailored.educationOverrides,
                                    [edu.id]: {
                                      ...override,
                                      included: e.target.checked,
                                    },
                                  },
                                })
                              }
                              className="mt-0.5 w-4 h-4 accent-[#68B0AB]"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-[#222630]">
                                {edu.credential}
                              </div>
                              <div className="text-[11px] text-[#696D7D] tabular-nums">
                                {edu.institution}
                                {edu.hours !== null && edu.hours > 0
                                  ? ` · ${edu.hours.toLocaleString()}h`
                                  : ""}
                                {edu.dates ? ` · ${edu.dates}` : ""}
                              </div>
                            </div>
                          </label>

                          {override.included && nestedProjects.length > 0 && (
                            <div className="pl-6 pt-2 border-t border-[#C8D5B9]/60 space-y-1.5">
                              <div className="text-[11px] font-semibold text-[#4A4F5E]">
                                Projects in this item
                              </div>
                              {nestedProjects.map((proj) => {
                                const projIncluded = !excludedIds.includes(proj.id);
                                const safeUrl = sanitizeExternalUrl(proj.url);
                                return (
                                  <label
                                    key={proj.id}
                                    className="flex items-start gap-2 cursor-pointer"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={projIncluded}
                                      onChange={(e) => {
                                        const nextExcluded = e.target.checked
                                          ? excludedIds.filter((id) => id !== proj.id)
                                          : [...excludedIds, proj.id];
                                        onChangeTailored({
                                          ...tailored,
                                          educationOverrides: {
                                            ...tailored.educationOverrides,
                                            [edu.id]: {
                                              ...override,
                                              excludedProjectIds: nextExcluded,
                                            },
                                          },
                                        });
                                      }}
                                      className="mt-0.5 w-3.5 h-3.5 accent-[#68B0AB]"
                                    />
                                    <div className="min-w-0 flex-1 text-[11px]">
                                      <span className="font-medium text-[#222630]">
                                        {proj.name}
                                      </span>
                                      {safeUrl && (
                                        <a
                                          href={safeUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="ml-1.5 inline-flex items-center gap-0.5 text-[#2E6662] hover:underline"
                                        >
                                          <span>link</span>
                                          <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                                        </a>
                                      )}
                                    </div>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Certifications */}
                  <div className="space-y-3 pt-3 border-t border-[#C8D5B9]">
                    <h2 className="font-display text-lg font-semibold text-[#222630]">
                      Certifications ({certs.length})
                    </h2>
                    {certOrder.map((certId) => {
                      const cert = certs.find((c) => c.id === certId);
                      if (!cert) return null;
                      const override = tailored.certificationOverrides?.[cert.id] ?? {
                        id: cert.id,
                        included: true,
                      };
                      return (
                        <label
                          key={cert.id}
                          className="flex items-start gap-2.5 p-3 rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/25 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={override.included}
                            onChange={(e) =>
                              onChangeTailored({
                                ...tailored,
                                certificationOverrides: {
                                  ...(tailored.certificationOverrides ?? {}),
                                  [cert.id]: {
                                    id: cert.id,
                                    included: e.target.checked,
                                  },
                                },
                              })
                            }
                            className="mt-0.5 w-4 h-4 accent-[#68B0AB]"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-[#222630]">
                              {cert.name}
                            </div>
                            <div className="text-[11px] text-[#696D7D] tabular-nums">
                              {cert.issuer}
                              {cert.date ? ` · ${cert.date}` : ""}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Document Formatting Bar + Live 1-Page ATS Preview */}
        <div className="xl:col-span-7 space-y-4">
          <div className="no-print p-3.5 rounded-xl border border-[#C8D5B9] bg-white/85 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Generated CV Language Toggle (PT-BR | EN) */}
              <div
                role="group"
                aria-label="Generated CV language"
                className="flex items-center gap-1 p-1 rounded-lg bg-[#C8D5B9]/40 border border-[#8FC0A9]"
              >
                <span className="px-1.5 text-[11px] font-semibold text-[#2E6662]">
                  CV:
                </span>
                {(
                  [
                    { id: "pt", label: "PT-BR" },
                    { id: "en", label: "EN" },
                  ] as Array<{ id: CvLanguage; label: string }>
                ).map((langOpt) => (
                  <button
                    key={langOpt.id}
                    type="button"
                    onClick={() => onChangeCvLanguage(langOpt.id)}
                    className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      cvLanguage === langOpt.id
                        ? "bg-white text-[#222630] shadow-xs"
                        : "text-[#4A4F5E] hover:text-[#222630]"
                    }`}
                  >
                    {langOpt.label}
                  </button>
                ))}
              </div>

              {/* Paper Size */}
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#FAF3DD] border border-[#C8D5B9]">
                {(["a4", "letter"] as PaperSize[]).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() =>
                      onChangeStyleOptions({ ...styleOptions, paperSize: size })
                    }
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      styleOptions.paperSize === size
                        ? "bg-white text-[#222630] shadow-xs"
                        : "text-[#696D7D] hover:text-[#222630]"
                    }`}
                  >
                    {size === "letter" ? "US Letter" : "A4"}
                  </button>
                ))}
              </div>

              {/* Font Style */}
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#FAF3DD] border border-[#C8D5B9]">
                {(
                  [
                    { id: "sans", label: "Sans" },
                    { id: "serif", label: "Serif" },
                  ] as Array<{ id: ResumeFontStyle; label: string }>
                ).map((font) => (
                  <button
                    key={font.id}
                    type="button"
                    onClick={() =>
                      onChangeStyleOptions({ ...styleOptions, fontStyle: font.id })
                    }
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      styleOptions.fontStyle === font.id
                        ? "bg-white text-[#222630] shadow-xs"
                        : "text-[#696D7D] hover:text-[#222630]"
                    }`}
                  >
                    {font.label}
                  </button>
                ))}
              </div>

              {/* Spacing Density */}
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#FAF3DD] border border-[#C8D5B9]">
                {(["comfortable", "balanced", "compact"] as DensityPreset[]).map(
                  (density) => (
                    <button
                      key={density}
                      type="button"
                      onClick={() =>
                        onChangeStyleOptions({ ...styleOptions, density })
                      }
                      className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                        styleOptions.density === density
                          ? "bg-white text-[#222630] shadow-xs"
                          : "text-[#696D7D] hover:text-[#222630]"
                      }`}
                    >
                      {density}
                    </button>
                  )
                )}
              </div>

              <span
                className={`text-xs font-medium tabular-nums ${
                  pageFit.overflows ? "text-amber-800" : "text-[#2E6662]"
                }`}
              >
                {pageFit.fillPercent}% of 1 page ·{" "}
                {pageFit.overflows ? "Auto-fits on PDF" : "Fits cleanly"}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onSaveResume}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#8FC0A9] bg-[#FAF3DD] text-[#222630] hover:bg-[#C8D5B9]/40 transition-colors cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Save Version</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#C8D5B9] bg-white text-[#222630] hover:bg-[#FAF3DD] transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={onExportPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#68B0AB] text-[#1A2426] hover:bg-[#579F9A] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download PDF</span>
              </button>
            </div>
          </div>

          <ResumePreview
            profile={profile}
            tailored={tailored}
            styleOptions={styleOptions}
            cvLanguage={cvLanguage}
            onPageFitChange={handlePageFitChange}
          />
        </div>
      </div>
    </div>
  );
}
