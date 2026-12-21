import type { CvLanguage } from "./types";

export const CV_DOCUMENT_LABELS: Record<
  CvLanguage,
  {
    summary: string;
    competencies: string;
    experience: string;
    academicEducation: string;
    extracurriculars: string;
    certifications: string;
    languages: string;
    present: string;
    hrs: string;
    projectLabel: string;
  }
> = {
  pt: {
    summary: "Resumo Profissional",
    competencies: "Competências",
    experience: "Experiência Profissional",
    academicEducation: "Formação Acadêmica",
    extracurriculars: "Formação Complementar",
    certifications: "Certificações",
    languages: "Idiomas",
    present: "Presente",
    hrs: "h",
    projectLabel: "Projeto",
  },
  en: {
    summary: "Professional Summary",
    competencies: "Core Competencies",
    experience: "Professional Experience",
    academicEducation: "Education",
    extracurriculars: "Extracurriculars",
    certifications: "Certifications",
    languages: "Languages",
    present: "Present",
    hrs: "h",
    projectLabel: "Project",
  },
};

export function getCvLabels(cvLanguage: CvLanguage) {
  return CV_DOCUMENT_LABELS[cvLanguage];
}
