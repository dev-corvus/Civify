import { Download, FileText, Trash2, ArrowUpRight } from "lucide-react";
import type { TailoredCVState } from "../types";
import { sanitizeExternalUrl } from "../utils/pdfExport";

interface SavedResumesProps {
  savedList: TailoredCVState[];
  onLoadIntoStudio: (resume: TailoredCVState) => void;
  onDownloadPdf: (resume: TailoredCVState) => void;
  onDelete: (id: string) => void;
  onGoToStudio: () => void;
}

export function SavedResumes({
  savedList,
  onLoadIntoStudio,
  onDownloadPdf,
  onDelete,
  onGoToStudio,
}: SavedResumesProps) {
  return (
    <section className="max-w-[1160px] mx-auto px-6 lg:px-8 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#C8D5B9]">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#222630] tracking-tight">
            Saved Tailored Resumes
          </h1>
          <p className="mt-1.5 text-sm text-[#696D7D] max-w-2xl">
            Revisit role-specific CVs you tailored earlier, adjust competencies in the studio, or export a fresh one-page ATS PDF.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToStudio}
          className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#68B0AB] text-[#1A2426] hover:bg-[#579F9A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Tailor New Resume
        </button>
      </div>

      {savedList.length === 0 ? (
        <div className="mt-10 rounded-xl border border-[#C8D5B9] bg-white/70 p-10 text-center">
          <FileText className="w-8 h-8 text-[#68B0AB] mx-auto mb-3" aria-hidden="true" />
          <h2 className="font-display text-xl font-semibold text-[#222630]">
            No saved resumes yet
          </h2>
          <p className="mt-2 text-sm text-[#696D7D] max-w-md mx-auto">
            Tailor a CV in the studio from any job posting link or description, then click &ldquo;Save Version&rdquo; to keep a copy here.
          </p>
          <button
            type="button"
            onClick={onGoToStudio}
            className="mt-5 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#68B0AB] text-[#1A2426] hover:bg-[#579F9A] transition-colors cursor-pointer"
          >
            Open Tailor Studio
          </button>
        </div>
      ) : (
        <div className="mt-8 divide-y divide-[#C8D5B9] border border-[#C8D5B9] rounded-xl bg-white/80">
          {savedList.map((item) => {
            const activeCompetencies = item.keywords.filter((k) => k.included).length;
            const safeJobUrl = sanitizeExternalUrl(item.jobUrl);
            const formattedDate = new Date(item.updatedAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            });
            const cvLangBadge = item.cvLanguage === "en" ? "CV: EN" : "CV: PT-BR";

            return (
              <div
                key={item.id}
                className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h2 className="font-display text-xl font-semibold text-[#222630]">
                      {item.jobTitle || "Tailored Resume"}
                    </h2>
                    {item.company && (
                      <span className="text-sm font-medium text-[#2E6662]">
                        {item.company}
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#696D7D] tabular-nums">
                    <span>Saved {formattedDate}</span>
                    <span aria-hidden="true">·</span>
                    <span>{cvLangBadge}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeCompetencies} competencies</span>
                    {safeJobUrl && (
                      <>
                        <span aria-hidden="true">·</span>
                        <a
                          href={safeJobUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#2E6662] hover:underline"
                        >
                          <span>Job posting</span>
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      </>
                    )}
                  </div>

                  <p className="mt-2.5 text-sm text-[#4A4F5E] line-clamp-2 max-w-3xl">
                    {item.uniqueSummary}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLoadIntoStudio(item)}
                    className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#8FC0A9] text-[#222630] bg-[#FAF3DD] hover:bg-[#C8D5B9]/40 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Open in Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownloadPdf(item)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#68B0AB] text-[#1A2426] hover:bg-[#579F9A] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label={`Delete ${item.jobTitle}`}
                    className="p-2 rounded-lg text-[#696D7D] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
