import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowDownWideNarrow,
  ArrowUp,
  ArrowUpRight,
  GripVertical,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  Download,
} from "lucide-react";
import type {
  CertificationItem,
  EducationCategory,
  EducationItem,
  EducationProjectItem,
  ExperienceItem,
  UserProfile,
} from "../types";
import { DEFAULT_PROFILE } from "../data/defaultProfile";
import { sanitizeExternalUrl } from "../utils/pdfExport";
import {
  normalizeSingleParagraph,
  sortLanguagesByProficiency,
} from "../utils/resumeLayout";

interface ProfileManagerProps {
  profile: UserProfile;
  onChange: (next: UserProfile) => void;
  onGoToStudio: () => void;
}

type ProfileSection =
  | "experience"
  | "education"
  | "certifications"
  | "contact";

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function ProfileManager({
  profile,
  onChange,
  onGoToStudio,
}: ProfileManagerProps) {
  const [activeSection, setActiveSection] = useState<ProfileSection>("experience");
  const [newSkill, setNewSkill] = useState("");
  const [newLanguage, setNewLanguage] = useState("");
  const [draggedLangIndex, setDraggedLangIndex] = useState<number | null>(null);
  const [dragOverLangIndex, setDragOverLangIndex] = useState<number | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const totalEducationHours = profile.education.reduce(
    (sum, item) => sum + (item.hours ?? 0),
    0
  );

  const updateContact = (field: keyof UserProfile["contact"], value: string) => {
    onChange({
      ...profile,
      contact: {
        ...profile.contact,
        [field]: value,
      },
    });
  };

  const handleAddSkill = () => {
    const trimmed = newSkill.trim();
    if (!trimmed) return;
    if (profile.skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setNewSkill("");
      return;
    }
    onChange({
      ...profile,
      skills: [...profile.skills, trimmed],
    });
    setNewSkill("");
  };

  const handleRemoveSkill = (skill: string) => {
    onChange({
      ...profile,
      skills: profile.skills.filter((s) => s !== skill),
    });
  };

  const handleAddSpokenLanguage = () => {
    const trimmed = newLanguage.trim();
    if (!trimmed) return;
    const current = profile.languages ?? [];
    if (current.some((l) => l.toLowerCase() === trimmed.toLowerCase())) {
      setNewLanguage("");
      return;
    }
    onChange({
      ...profile,
      languages: sortLanguagesByProficiency([...current, trimmed]),
    });
    setNewLanguage("");
  };

  const handleRemoveSpokenLanguage = (langItem: string) => {
    onChange({
      ...profile,
      languages: (profile.languages ?? []).filter((l) => l !== langItem),
    });
  };

  const handleReorderSpokenLanguage = (fromIdx: number, toIdx: number) => {
    const current = [...(profile.languages ?? [])];
    if (
      fromIdx < 0 ||
      fromIdx >= current.length ||
      toIdx < 0 ||
      toIdx >= current.length ||
      fromIdx === toIdx
    ) {
      return;
    }
    const [moved] = current.splice(fromIdx, 1);
    current.splice(toIdx, 0, moved);
    onChange({
      ...profile,
      languages: current,
    });
  };

  const handleSortLanguagesByProficiency = () => {
    onChange({
      ...profile,
      languages: sortLanguagesByProficiency(profile.languages ?? []),
    });
  };

  const moveItem = <T extends { id: string }>(list: T[], index: number, dir: -1 | 1): T[] => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= list.length) return list;
    const copy = [...list];
    const [removed] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, removed);
    return copy;
  };

  // Experience
  const addExperience = () => {
    const item: ExperienceItem = {
      id: makeId("exp"),
      role: "New Role Title",
      fieldOfTrack: "",
      company: "Company Name",
      location: "",
      startDate: "JAN 2025",
      endDate: "Present",
      isCurrent: true,
      bullets: ["Delivered measurable impact by..."],
      skills: [],
    };
    onChange({
      ...profile,
      experiences: [item, ...profile.experiences],
    });
  };

  const updateExperience = (id: string, patch: Partial<ExperienceItem>) => {
    onChange({
      ...profile,
      experiences: profile.experiences.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    });
  };

  const deleteExperience = (id: string) => {
    onChange({
      ...profile,
      experiences: profile.experiences.filter((e) => e.id !== id),
    });
  };

  // Education & Extracurriculars (with nested Projects)
  const addEducation = (category: EducationCategory) => {
    const item: EducationItem = {
      id: makeId("edu"),
      category,
      institution: "Institution / Platform",
      credential: category === "academic" ? "Degree Program" : "Bootcamp / Course",
      fieldOfStudy: "",
      dates: `${new Date().getFullYear()}`,
      hours: category === "extracurricular" ? 120 : null,
      highlights: "",
      projects: [],
    };
    onChange({
      ...profile,
      education: [item, ...profile.education],
    });
  };

  const updateEducation = (id: string, patch: Partial<EducationItem>) => {
    onChange({
      ...profile,
      education: profile.education.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    });
  };

  const deleteEducation = (id: string) => {
    onChange({
      ...profile,
      education: profile.education.filter((e) => e.id !== id),
    });
  };

  const addEducationProject = (eduId: string) => {
    const newProj: EducationProjectItem = {
      id: makeId("proj"),
      name: "New Project",
      url: "https://github.com/dev-corvus",
      summary: "Concise description of what you built and its outcome.",
      technologies: [],
    };
    onChange({
      ...profile,
      education: profile.education.map((edu) =>
        edu.id === eduId
          ? { ...edu, projects: [...(edu.projects ?? []), newProj] }
          : edu
      ),
    });
  };

  const updateEducationProject = (
    eduId: string,
    projId: string,
    patch: Partial<EducationProjectItem>
  ) => {
    onChange({
      ...profile,
      education: profile.education.map((edu) =>
        edu.id === eduId
          ? {
              ...edu,
              projects: (edu.projects ?? []).map((p) =>
                p.id === projId ? { ...p, ...patch } : p
              ),
            }
          : edu
      ),
    });
  };

  const deleteEducationProject = (eduId: string, projId: string) => {
    onChange({
      ...profile,
      education: profile.education.map((edu) =>
        edu.id === eduId
          ? {
              ...edu,
              projects: (edu.projects ?? []).filter((p) => p.id !== projId),
            }
          : edu
      ),
    });
  };

  // Certifications
  const addCertification = () => {
    const item: CertificationItem = {
      id: makeId("cert"),
      name: "New Certification",
      issuer: "Issuing Organization",
      date: `${new Date().getFullYear()}`,
      credentialDetail: "",
    };
    onChange({
      ...profile,
      certifications: [item, ...(profile.certifications ?? [])],
    });
  };

  const updateCertification = (id: string, patch: Partial<CertificationItem>) => {
    onChange({
      ...profile,
      certifications: (profile.certifications ?? []).map((c) =>
        c.id === id ? { ...c, ...patch } : c
      ),
    });
  };

  const deleteCertification = (id: string) => {
    onChange({
      ...profile,
      certifications: (profile.certifications ?? []).filter((c) => c.id !== id),
    });
  };

  const handleExportProfileJson = () => {
    const blob = new Blob([JSON.stringify(profile, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "civify-profile.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportProfileJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as UserProfile & {
          projects?: EducationProjectItem[];
        };
        if (
          !parsed ||
          !parsed.contact ||
          !Array.isArray(parsed.experiences) ||
          !Array.isArray(parsed.education)
        ) {
          throw new Error("Invalid profile format.");
        }
        const legacyTopProjects = Array.isArray(parsed.projects) ? parsed.projects : [];
        const normalizedEdu = parsed.education.map((edu, idx) => ({
          ...edu,
          projects: Array.isArray(edu.projects)
            ? edu.projects
            : idx === 0 && legacyTopProjects.length > 0
              ? legacyTopProjects
              : [],
        }));
        onChange({
          contact: parsed.contact,
          defaultSummary: parsed.defaultSummary ?? DEFAULT_PROFILE.defaultSummary,
          skills: Array.isArray(parsed.skills) ? parsed.skills : [],
          experiences: parsed.experiences.map((exp) => ({
            ...exp,
            fieldOfTrack: typeof exp.fieldOfTrack === "string" ? exp.fieldOfTrack : "",
            bullets: Array.isArray(exp.bullets) ? exp.bullets : [],
            skills: Array.isArray(exp.skills) ? exp.skills : [],
          })),
          education: normalizedEdu,
          showPrideLine:
            typeof parsed.showPrideLine === "boolean" ? parsed.showPrideLine : true,
          showAsdLogo:
            typeof parsed.showAsdLogo === "boolean" ? parsed.showAsdLogo : true,
          languages: Array.isArray(parsed.languages) ? parsed.languages : [],
          certifications: Array.isArray(parsed.certifications)
            ? parsed.certifications
            : DEFAULT_PROFILE.certifications,
        });
      } catch {
        setImportError("Could not import JSON. Please select a valid Civify profile file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const certs = profile.certifications ?? [];

  const sectionTabs: Array<{ id: ProfileSection; label: string; count?: string }> = [
    { id: "experience", label: "Experience", count: `${profile.experiences.length}` },
    {
      id: "education",
      label: "Education & Extracurriculars",
      count: `${profile.education.length} · ${totalEducationHours.toLocaleString()}h`,
    },
    { id: "certifications", label: "Certifications", count: `${certs.length}` },
    {
      id: "contact",
      label: "Contact, Badges & Competencies",
      count: `${profile.skills.length}`,
    },
  ];

  return (
    <section className="max-w-[1160px] mx-auto px-6 lg:px-8 py-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[#C8D5B9]">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#222630] tracking-tight">
            Master Candidate Profile
          </h1>
          <p className="mt-1.5 text-sm text-[#696D7D] max-w-2xl">
            Manage your work experience, academic education, extracurricular hours with nested project links, certifications, and header emblems here.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportProfileJson}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#C8D5B9] bg-white/80 text-[#222630] hover:bg-[#C8D5B9]/30 transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Import JSON</span>
          </button>
          <button
            type="button"
            onClick={handleExportProfileJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#C8D5B9] bg-white/80 text-[#222630] hover:bg-[#C8D5B9]/30 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Backup JSON</span>
          </button>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#C8D5B9] bg-white/80 text-[#696D7D] hover:text-[#222630] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset CV Data</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onChange(DEFAULT_PROFILE);
                  setConfirmReset(false);
                }}
                className="px-3 py-2 text-xs font-semibold rounded-lg bg-red-700 text-white hover:bg-red-800 cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-2 text-xs font-medium rounded-lg border border-[#C8D5B9] bg-white text-[#222630] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={onGoToStudio}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#68B0AB] text-[#1A2426] hover:bg-[#579F9A] transition-colors cursor-pointer"
          >
            Tailor a CV
          </button>
        </div>
      </div>

      {importError && (
        <div className="mt-4 p-3 rounded-lg border border-red-300 bg-red-50 text-xs font-medium text-red-900">
          {importError}
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#C8D5B9]/40 border border-[#C8D5B9] w-fit">
        {sectionTabs.map((tab) => {
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? "bg-white text-[#222630] shadow-xs"
                  : "text-[#4A4F5E] hover:text-[#222630]"
              }`}
            >
              <span>{tab.label}</span>
              {tab.count && (
                <span className="ml-2 text-xs text-[#696D7D] tabular-nums">
                  ({tab.count})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Section 1: Experience */}
      {activeSection === "experience" && (
        <div className="mt-8 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#222630]">
                Professional Experience
              </h2>
              <p className="text-xs text-[#696D7D] mt-0.5">
                Record your roles and measurable impact. Tailoring refines emphasis without inventing history.
              </p>
            </div>
            <button
              type="button"
              onClick={addExperience}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#68B0AB] text-[#1A2426] hover:bg-[#579F9A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Role</span>
            </button>
          </div>

          {profile.experiences.length === 0 ? (
            <div className="p-8 rounded-xl border border-[#C8D5B9] bg-white/70 text-center">
              <p className="text-sm text-[#696D7D]">No roles added yet.</p>
            </div>
          ) : (
            <div className="space-y-5">
              {profile.experiences.map((exp, idx) => (
                <div
                  key={exp.id}
                  className="p-6 rounded-xl border border-[#C8D5B9] bg-white/85 space-y-4"
                >
                  <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#C8D5B9]/60">
                    <div className="text-xs font-medium text-[#696D7D] tabular-nums">
                      Role #{idx + 1} of {profile.experiences.length}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          onChange({
                            ...profile,
                            experiences: moveItem(profile.experiences, idx, -1),
                          })
                        }
                        aria-label="Move up"
                        className="p-1.5 rounded-md text-[#696D7D] hover:bg-[#C8D5B9]/30 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === profile.experiences.length - 1}
                        onClick={() =>
                          onChange({
                            ...profile,
                            experiences: moveItem(profile.experiences, idx, 1),
                          })
                        }
                        aria-label="Move down"
                        className="p-1.5 rounded-md text-[#696D7D] hover:bg-[#C8D5B9]/30 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteExperience(exp.id)}
                        aria-label={`Delete ${exp.role}`}
                        className="p-1.5 rounded-md text-[#696D7D] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="block">
                      <span className="text-xs font-semibold text-[#4A4F5E]">Job Title</span>
                      <input
                        type="text"
                        value={exp.role}
                        onChange={(e) => updateExperience(exp.id, { role: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#4A4F5E]">
                        Field / Track
                      </span>
                      <input
                        type="text"
                        value={exp.fieldOfTrack ?? ""}
                        onChange={(e) =>
                          updateExperience(exp.id, { fieldOfTrack: e.target.value })
                        }
                        placeholder="e.g. IT Governance, Cybersecurity, Frontend"
                        className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#4A4F5E]">Company</span>
                      <input
                        type="text"
                        value={exp.company}
                        onChange={(e) => updateExperience(exp.id, { company: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#4A4F5E]">Location</span>
                      <input
                        type="text"
                        value={exp.location}
                        onChange={(e) => updateExperience(exp.id, { location: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                    <label className="block">
                      <span className="text-xs font-semibold text-[#4A4F5E]">Start Date</span>
                      <input
                        type="text"
                        value={exp.startDate}
                        onChange={(e) => updateExperience(exp.id, { startDate: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] tabular-nums focus:outline-none focus:border-[#68B0AB]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#4A4F5E]">End Date</span>
                      <input
                        type="text"
                        value={exp.isCurrent ? "Present" : exp.endDate}
                        disabled={exp.isCurrent}
                        onChange={(e) => updateExperience(exp.id, { endDate: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] tabular-nums disabled:opacity-60 focus:outline-none focus:border-[#68B0AB]"
                      />
                    </label>
                    <label className="inline-flex items-center gap-2 py-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={exp.isCurrent}
                        onChange={(e) =>
                          updateExperience(exp.id, {
                            isCurrent: e.target.checked,
                            endDate: e.target.checked ? "Present" : exp.endDate,
                          })
                        }
                        className="w-4 h-4 accent-[#68B0AB]"
                      />
                      <span className="text-xs font-medium text-[#222630]">
                        Currently working here
                      </span>
                    </label>
                  </div>

                  <label className="block">
                    <span className="text-xs font-semibold text-[#4A4F5E]">
                      Role Description (single paragraph)
                    </span>
                    <textarea
                      rows={3}
                      value={exp.bullets.join(" ")}
                      onChange={(e) =>
                        updateExperience(exp.id, {
                          bullets: [e.target.value.replace(/[\r\n]+/g, " ")],
                        })
                      }
                      className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] leading-relaxed focus:outline-none focus:border-[#68B0AB]"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-semibold text-[#4A4F5E]">
                      Role Skills (comma-separated)
                    </span>
                    <input
                      type="text"
                      value={exp.skills.join(", ")}
                      onChange={(e) =>
                        updateExperience(exp.id, {
                          skills: e.target.value
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                    />
                  </label>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Section 2: Academic Education & Extracurriculars (with nested Projects) */}
      {activeSection === "education" && (
        <div className="mt-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#222630]">
                Education &amp; Extracurriculars
              </h2>
              <p className="text-xs text-[#696D7D] mt-0.5">
                Separate Academic Education (Formação Acadêmica) from Extracurriculars (Formação Complementar). Total logged:{" "}
                <span className="font-semibold text-[#222630] tabular-nums">
                  {totalEducationHours.toLocaleString()} hours
                </span>
                .
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => addEducation("academic")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#8FC0A9] bg-[#FAF3DD] text-[#222630] hover:bg-[#C8D5B9]/40 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Academic</span>
              </button>
              <button
                type="button"
                onClick={() => addEducation("extracurricular")}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#68B0AB] text-[#1A2426] hover:bg-[#579F9A] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Extracurricular</span>
              </button>
            </div>
          </div>

          {profile.education.length === 0 ? (
            <div className="p-8 rounded-xl border border-[#C8D5B9] bg-white/70 text-center">
              <p className="text-sm text-[#696D7D]">No education entries yet.</p>
            </div>
          ) : (
            <div className="space-y-5">
              {profile.education.map((edu, idx) => (
                <div
                  key={edu.id}
                  className="p-6 rounded-xl border border-[#C8D5B9] bg-white/85 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[#C8D5B9]/60">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-medium text-[#696D7D] tabular-nums">
                        #{idx + 1}
                        {edu.hours !== null && edu.hours > 0
                          ? ` · ${edu.hours.toLocaleString()}h`
                          : ""}
                      </span>
                      <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#FAF3DD] border border-[#C8D5B9]">
                        {(
                          [
                            { id: "academic", label: "Education / Formação Acadêmica" },
                            {
                              id: "extracurricular",
                              label: "Extracurricular / Complementar",
                            },
                          ] as const
                        ).map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() =>
                              updateEducation(edu.id, { category: cat.id })
                            }
                            className={`px-2 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                              (edu.category ?? "extracurricular") === cat.id
                                ? "bg-white text-[#222630] shadow-xs"
                                : "text-[#696D7D] hover:text-[#222630]"
                            }`}
                          >
                            {cat.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          onChange({
                            ...profile,
                            education: moveItem(profile.education, idx, -1),
                          })
                        }
                        aria-label="Move up"
                        className="p-1.5 rounded-md text-[#696D7D] hover:bg-[#C8D5B9]/30 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === profile.education.length - 1}
                        onClick={() =>
                          onChange({
                            ...profile,
                            education: moveItem(profile.education, idx, 1),
                          })
                        }
                        aria-label="Move down"
                        className="p-1.5 rounded-md text-[#696D7D] hover:bg-[#C8D5B9]/30 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteEducation(edu.id)}
                        aria-label={`Delete ${edu.credential}`}
                        className="p-1.5 rounded-md text-[#696D7D] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="block">
                      <span className="text-xs font-semibold text-[#4A4F5E]">
                        Degree / Course / Bootcamp
                      </span>
                      <input
                        type="text"
                        value={edu.credential}
                        onChange={(e) =>
                          updateEducation(edu.id, { credential: e.target.value })
                        }
                        className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#4A4F5E]">
                        Institution / Provider
                      </span>
                      <input
                        type="text"
                        value={edu.institution}
                        onChange={(e) =>
                          updateEducation(edu.id, { institution: e.target.value })
                        }
                        className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <label className="block">
                      <span className="text-xs font-semibold text-[#4A4F5E]">
                        Field / Track
                      </span>
                      <input
                        type="text"
                        value={edu.fieldOfStudy}
                        onChange={(e) =>
                          updateEducation(edu.id, { fieldOfStudy: e.target.value })
                        }
                        className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#4A4F5E]">
                        Dates / Period
                      </span>
                      <input
                        type="text"
                        value={edu.dates}
                        onChange={(e) => updateEducation(edu.id, { dates: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] tabular-nums focus:outline-none focus:border-[#68B0AB]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#4A4F5E]">
                        Program Hours
                      </span>
                      <div className="mt-1 relative flex items-center">
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={edu.hours ?? ""}
                          onChange={(e) => {
                            const val = e.target.value.trim();
                            updateEducation(edu.id, {
                              hours: val === "" ? null : Math.max(0, Number(val)),
                            });
                          }}
                          placeholder="e.g. 240"
                          className="w-full px-3 py-2 pr-10 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] tabular-nums focus:outline-none focus:border-[#68B0AB]"
                        />
                        <span className="absolute right-3 text-xs font-medium text-[#696D7D] pointer-events-none">
                          h
                        </span>
                      </div>
                    </label>
                  </div>

                  <label className="block">
                    <span className="text-xs font-semibold text-[#4A4F5E]">
                      Highlights / Coursework
                    </span>
                    <input
                      type="text"
                      value={edu.highlights}
                      onChange={(e) =>
                        updateEducation(edu.id, { highlights: e.target.value })
                      }
                      className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                    />
                  </label>

                  {/* Nested Projects inside this Education / Extracurricular item */}
                  <div className="pt-3 border-t border-[#C8D5B9]/60 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold text-[#222630]">
                          Projects inside this item ({(edu.projects ?? []).length})
                        </div>
                        <p className="text-[11px] text-[#696D7D]">
                          Attach repositories, demos, or capstone projects completed in this program.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => addEducationProject(edu.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#8FC0A9] bg-[#FAF3DD] text-[#222630] hover:bg-[#C8D5B9]/40 transition-colors shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add Project</span>
                      </button>
                    </div>

                    {(edu.projects ?? []).length > 0 && (
                      <div className="space-y-3">
                        {(edu.projects ?? []).map((proj, pIdx) => {
                          const safeLink = sanitizeExternalUrl(proj.url);
                          return (
                            <div
                              key={proj.id}
                              className="p-4 rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 space-y-3"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 text-xs font-medium text-[#696D7D]">
                                  <span>Project #{pIdx + 1}</span>
                                  {safeLink && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <a
                                        href={safeLink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-[#2E6662] hover:underline"
                                      >
                                        <span>Open link</span>
                                        <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                                      </a>
                                    </>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => deleteEducationProject(edu.id, proj.id)}
                                  aria-label={`Delete project ${proj.name}`}
                                  className="p-1 rounded text-[#696D7D] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <label className="block">
                                  <span className="text-[11px] font-semibold text-[#4A4F5E]">
                                    Project Name
                                  </span>
                                  <input
                                    type="text"
                                    value={proj.name}
                                    onChange={(e) =>
                                      updateEducationProject(edu.id, proj.id, {
                                        name: e.target.value,
                                      })
                                    }
                                    className="mt-1 w-full px-3 py-1.5 text-xs rounded-md border border-[#C8D5B9] bg-white text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                                  />
                                </label>
                                <label className="block">
                                  <span className="text-[11px] font-semibold text-[#4A4F5E]">
                                    Project URL
                                  </span>
                                  <input
                                    type="url"
                                    value={proj.url}
                                    onChange={(e) =>
                                      updateEducationProject(edu.id, proj.id, {
                                        url: e.target.value,
                                      })
                                    }
                                    className="mt-1 w-full px-3 py-1.5 text-xs rounded-md border border-[#C8D5B9] bg-white text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                                  />
                                </label>
                              </div>

                              <label className="block">
                                <span className="text-[11px] font-semibold text-[#4A4F5E]">
                                  Summary &amp; Outcome
                                </span>
                                <textarea
                                  rows={2}
                                  value={proj.summary}
                                  onChange={(e) =>
                                    updateEducationProject(edu.id, proj.id, {
                                      summary: e.target.value,
                                    })
                                  }
                                  className="mt-1 w-full px-3 py-1.5 text-xs rounded-md border border-[#C8D5B9] bg-white text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                                />
                              </label>

                              <label className="block">
                                <span className="text-[11px] font-semibold text-[#4A4F5E]">
                                  Technologies (comma-separated)
                                </span>
                                <input
                                  type="text"
                                  value={(proj.technologies ?? []).join(", ")}
                                  onChange={(e) =>
                                    updateEducationProject(edu.id, proj.id, {
                                      technologies: e.target.value
                                        .split(",")
                                        .map((s) => s.trim())
                                        .filter(Boolean),
                                    })
                                  }
                                  className="mt-1 w-full px-3 py-1.5 text-xs rounded-md border border-[#C8D5B9] bg-white text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                                />
                              </label>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Section 4: Certifications */}
      {activeSection === "certifications" && (
        <div className="mt-8 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#222630]">
                Certifications
              </h2>
              <p className="text-xs text-[#696D7D] mt-0.5">
                Includes Oracle Cloud Infrastructure Foundations Associate, TOEFL, and any industry credentials.
              </p>
            </div>
            <button
              type="button"
              onClick={addCertification}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#68B0AB] text-[#1A2426] hover:bg-[#579F9A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Certification</span>
            </button>
          </div>

          {certs.length === 0 ? (
            <div className="p-8 rounded-xl border border-[#C8D5B9] bg-white/70 text-center">
              <p className="text-sm text-[#696D7D]">No certifications added yet.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {certs.map((cert, idx) => (
                <div
                  key={cert.id}
                  className="p-6 rounded-xl border border-[#C8D5B9] bg-white/85 space-y-4"
                >
                  <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#C8D5B9]/60">
                    <span className="text-xs font-medium text-[#696D7D] tabular-nums">
                      Certification #{idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          onChange({
                            ...profile,
                            certifications: moveItem(certs, idx, -1),
                          })
                        }
                        aria-label="Move up"
                        className="p-1.5 rounded-md text-[#696D7D] hover:bg-[#C8D5B9]/30 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === certs.length - 1}
                        onClick={() =>
                          onChange({
                            ...profile,
                            certifications: moveItem(certs, idx, 1),
                          })
                        }
                        aria-label="Move down"
                        className="p-1.5 rounded-md text-[#696D7D] hover:bg-[#C8D5B9]/30 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCertification(cert.id)}
                        aria-label={`Delete ${cert.name}`}
                        className="p-1.5 rounded-md text-[#696D7D] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <label className="block">
                      <span className="text-xs font-semibold text-[#4A4F5E]">
                        Certification Name
                      </span>
                      <input
                        type="text"
                        value={cert.name}
                        onChange={(e) =>
                          updateCertification(cert.id, { name: e.target.value })
                        }
                        className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#4A4F5E]">
                        Issuing Organization
                      </span>
                      <input
                        type="text"
                        value={cert.issuer}
                        onChange={(e) =>
                          updateCertification(cert.id, { issuer: e.target.value })
                        }
                        className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#4A4F5E]">
                        Date / Score
                      </span>
                      <input
                        type="text"
                        value={cert.date}
                        onChange={(e) =>
                          updateCertification(cert.id, { date: e.target.value })
                        }
                        className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] tabular-nums focus:outline-none focus:border-[#68B0AB]"
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="text-xs font-semibold text-[#4A4F5E]">
                      Details / Focus Areas
                    </span>
                    <input
                      type="text"
                      value={cert.credentialDetail}
                      onChange={(e) =>
                        updateCertification(cert.id, { credentialDetail: e.target.value })
                      }
                      className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                    />
                  </label>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Section 5: Contact, Badges, Languages & Core Competencies */}
      {activeSection === "contact" && (
        <div className="mt-8 space-y-8">
          <div className="p-6 rounded-xl border border-[#C8D5B9] bg-white/85 space-y-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#222630]">
                Contact Header, Badges &amp; Base Summary
              </h2>
              <p className="text-xs text-[#696D7D] mt-0.5">
                Printed at the top of every exported ATS resume.
              </p>
            </div>

            <div className="flex flex-wrap gap-6 p-4 rounded-lg bg-[#FAF3DD]/60 border border-[#C8D5B9]">
              <label className="inline-flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.showPrideLine}
                  onChange={(e) =>
                    onChange({ ...profile, showPrideLine: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#68B0AB]"
                />
                <span className="text-xs font-semibold text-[#222630]">
                  Show LGBT rainbow line below header
                </span>
              </label>

              <label className="inline-flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.showAsdLogo}
                  onChange={(e) =>
                    onChange({ ...profile, showAsdLogo: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#68B0AB]"
                />
                <span className="text-xs font-semibold text-[#222630]">
                  Show ASD / TEA neurodiversity emblem with contacts
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs font-semibold text-[#4A4F5E]">Full Name</span>
                <input
                  type="text"
                  value={profile.contact.fullName}
                  onChange={(e) => updateContact("fullName", e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-[#4A4F5E]">
                  Professional Headline
                </span>
                <input
                  type="text"
                  value={profile.contact.headline}
                  onChange={(e) => updateContact("headline", e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-[#4A4F5E]">Email Address</span>
                <input
                  type="email"
                  value={profile.contact.email}
                  onChange={(e) => updateContact("email", e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-[#4A4F5E]">Phone</span>
                <input
                  type="tel"
                  value={profile.contact.phone}
                  onChange={(e) => updateContact("phone", e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-[#4A4F5E]">Location</span>
                <input
                  type="text"
                  value={profile.contact.location}
                  onChange={(e) => updateContact("location", e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-[#4A4F5E]">LinkedIn URL</span>
                <input
                  type="url"
                  value={profile.contact.linkedinUrl}
                  onChange={(e) => updateContact("linkedinUrl", e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                />
              </label>
              <label className="block md:col-span-2">
                <span className="text-xs font-semibold text-[#4A4F5E]">
                  Portfolio / GitHub URL
                </span>
                <input
                  type="url"
                  value={profile.contact.portfolioUrl}
                  onChange={(e) => updateContact("portfolioUrl", e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-semibold text-[#4A4F5E]">
                Default Professional Summary (single paragraph)
              </span>
              <textarea
                rows={3}
                value={profile.defaultSummary}
                onChange={(e) =>
                  onChange({
                    ...profile,
                    defaultSummary: normalizeSingleParagraph(e.target.value),
                  })
                }
                className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] leading-relaxed focus:outline-none focus:border-[#68B0AB]"
              />
            </label>
          </div>

          {/* Languages */}
          <div className="p-6 rounded-xl border border-[#C8D5B9] bg-white/85 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#222630]">
                  Languages
                </h2>
                <p className="text-xs text-[#696D7D] mt-0.5">
                  Drag to reorder or sort by proficiency (most proficient first). Displayed at the bottom of your CV separated by &ldquo;|&rdquo;.
                </p>
              </div>
              {(profile.languages ?? []).length > 1 && (
                <button
                  type="button"
                  onClick={handleSortLanguagesByProficiency}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/60 text-[#222630] hover:bg-[#C8D5B9]/40 transition-colors shrink-0 cursor-pointer"
                >
                  <ArrowDownWideNarrow className="w-3.5 h-3.5 text-[#2E6662]" aria-hidden="true" />
                  <span>Sort by proficiency</span>
                </button>
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newLanguage}
                onChange={(e) => setNewLanguage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddSpokenLanguage();
                  }
                }}
                placeholder="Add language (e.g. French A2)..."
                className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
              />
              <button
                type="button"
                onClick={handleAddSpokenLanguage}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#68B0AB] text-[#1A2426] hover:bg-[#579F9A] transition-colors whitespace-nowrap cursor-pointer"
              >
                Add
              </button>
            </div>

            <div
              className="flex flex-wrap gap-2 pt-1"
              onDragOver={(e) => {
                if (draggedLangIndex !== null) {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (draggedLangIndex !== null && dragOverLangIndex !== null) {
                  handleReorderSpokenLanguage(draggedLangIndex, dragOverLangIndex);
                }
                setDraggedLangIndex(null);
                setDragOverLangIndex(null);
              }}
            >
              {(profile.languages ?? []).map((langItem, idx) => {
                const isDragging = draggedLangIndex === idx;
                const isDragTarget =
                  dragOverLangIndex === idx &&
                  draggedLangIndex !== null &&
                  draggedLangIndex !== idx;
                return (
                  <div
                    key={langItem}
                    draggable
                    title="Click and drag to reorder"
                    onDragStart={(e) => {
                      setDraggedLangIndex(idx);
                      setDragOverLangIndex(idx);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", String(idx));
                    }}
                    onDragEnter={(e) => {
                      e.preventDefault();
                      if (draggedLangIndex !== null && dragOverLangIndex !== idx) {
                        setDragOverLangIndex(idx);
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      if (dragOverLangIndex !== idx) {
                        setDragOverLangIndex(idx);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const rawFrom = e.dataTransfer.getData("text/plain");
                      const fromIdx =
                        draggedLangIndex !== null
                          ? draggedLangIndex
                          : rawFrom !== ""
                            ? Number(rawFrom)
                            : -1;
                      if (!Number.isNaN(fromIdx) && fromIdx >= 0) {
                        handleReorderSpokenLanguage(fromIdx, idx);
                      }
                      setDraggedLangIndex(null);
                      setDragOverLangIndex(null);
                    }}
                    onDragEnd={() => {
                      setDraggedLangIndex(null);
                      setDragOverLangIndex(null);
                    }}
                    className={`inline-flex items-center gap-1.5 pl-2 pr-2.5 py-1.5 text-xs font-medium rounded-md border select-none transition-all cursor-grab active:cursor-grabbing ${
                      isDragging
                        ? "opacity-45 border-dashed border-[#68B0AB] bg-[#FAF3DD]"
                        : isDragTarget
                          ? "border-[#68B0AB] ring-2 ring-[#68B0AB]/50 bg-[#8FC0A9]/35 text-[#222630]"
                          : "border-[#8FC0A9] bg-[#C8D5B9]/35 text-[#222630] hover:bg-[#C8D5B9]/55"
                    }`}
                  >
                    <GripVertical
                      className="w-3.5 h-3.5 text-[#696D7D] shrink-0"
                      aria-hidden="true"
                    />
                    <span>{langItem}</span>
                    <button
                      type="button"
                      draggable={false}
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveSpokenLanguage(langItem);
                      }}
                      aria-label={`Remove ${langItem}`}
                      className="ml-0.5 px-1 rounded text-[#696D7D] hover:text-red-800 hover:bg-red-100/80 transition-colors cursor-pointer"
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Core Competencies */}
          <div className="p-6 rounded-xl border border-[#C8D5B9] bg-white/85 space-y-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#222630]">
                Core Competencies Inventory
              </h2>
              <p className="text-xs text-[#696D7D] mt-0.5">
                Used to automatically match your verified skills against target job descriptions.
              </p>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddSkill();
                  }
                }}
                placeholder="Add competency (e.g. Docker, TypeScript)..."
                className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#C8D5B9] bg-[#FAF3DD]/30 text-[#222630] focus:outline-none focus:border-[#68B0AB]"
              />
              <button
                type="button"
                onClick={handleAddSkill}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#68B0AB] text-[#1A2426] hover:bg-[#579F9A] transition-colors whitespace-nowrap cursor-pointer"
              >
                Add Competency
              </button>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {profile.skills.map((skill) => (
                <button
                  key={skill}
                  type="button"
                  onClick={() => handleRemoveSkill(skill)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#8FC0A9] bg-[#C8D5B9]/35 text-[#222630] hover:bg-red-50 hover:border-red-300 hover:text-red-800 transition-colors cursor-pointer"
                >
                  <span>{skill}</span>
                  <span aria-hidden="true" className="text-[#696D7D]">
                    ×
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
