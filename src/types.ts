export type CvLanguage = "pt" | "en";

export interface ContactInfo {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedinUrl: string;
  portfolioUrl: string;
}

export interface ExperienceItem {
  id: string;
  role: string;
  fieldOfTrack?: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  bullets: string[];
  skills: string[];
}

export interface EducationProjectItem {
  id: string;
  name: string;
  url: string;
  summary: string;
  technologies: string[];
}

export type EducationCategory = "academic" | "extracurricular";

export interface EducationItem {
  id: string;
  category: EducationCategory;
  institution: string;
  credential: string;
  fieldOfStudy: string;
  dates: string;
  hours: number | null;
  highlights: string;
  projects: EducationProjectItem[];
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  date: string;
  credentialDetail: string;
}

export interface UserProfile {
  contact: ContactInfo;
  showPrideLine: boolean;
  showAsdLogo: boolean;
  defaultSummary: string;
  skills: string[];
  languages: string[];
  experiences: ExperienceItem[];
  education: EducationItem[];
  certifications: CertificationItem[];
}

export interface KeywordSuggestion {
  term: string;
  category: "matched" | "recommended";
  reason: string;
  included: boolean;
}

export interface TailoredExperienceOverride {
  id: string;
  included: boolean;
  bullets: string[];
}

export interface TailoredEducationOverride {
  id: string;
  included: boolean;
  excludedProjectIds?: string[];
  projectSummaries?: Record<string, string>;
}

export interface TailoredCertificationOverride {
  id: string;
  included: boolean;
}

export interface TailoredCVState {
  id: string;
  jobUrl: string;
  jobTitle: string;
  company: string;
  jobDescription: string;
  uniqueSummary: string;
  keywords: KeywordSuggestion[];
  experienceOverrides: Record<string, TailoredExperienceOverride>;
  experienceOrder: string[];
  educationOverrides: Record<string, TailoredEducationOverride>;
  educationOrder: string[];
  certificationOverrides: Record<string, TailoredCertificationOverride>;
  certificationOrder: string[];
  matchNotes: string[];
  cvLanguage: CvLanguage;
  updatedAt: string;
}

export type PaperSize = "letter" | "a4";
export type ResumeFontStyle = "sans" | "serif";
export type DensityPreset = "comfortable" | "balanced" | "compact";

export interface ResumeStyleOptions {
  paperSize: PaperSize;
  fontStyle: ResumeFontStyle;
  density: DensityPreset;
}
