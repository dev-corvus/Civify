import type { CvLanguage, TailoredCVState, UserProfile } from "../types";

export const DEFAULT_PROFILE: UserProfile = {
  contact: {
    fullName: "Alex Furukawa",
    headline: "Estudante de Engenharia de Software · Governança de TI & Cibersegurança",
    email: "adminkai@proton.me",
    phone: "+55 (11) 96812-8882",
    location: "Mogi das Cruzes, SP - Brasil",
    linkedinUrl: "https://linkedin.com/in/lexkawa/",
    portfolioUrl: "https://github.com/dev-corvus",
  },
  showPrideLine: true,
  showAsdLogo: true,
  defaultSummary:
    "Estudante de Engenharia de Software atuando como Jovem Aprendiz em Governança de TI e em constante aprendizado, com interesse em desenvolvimento de sistemas, análise de dados e cibersegurança.",
  skills: [
    "Power BI",
    "Excel",
    "Power Automate",
    "Metodologias Ágeis",
    "Java",
    "Programação Orientada a Objetos",
    "Python",
    "HTML",
    "CSS",
    "JavaScript",
    "React",
    "REST API",
    "SQLite",
    "DAX",
    "Power Query",
    "Linguagem M",
    "Fundamentos de Segurança",
    "Redes com Visão de Segurança",
    "IAM",
    "Cloud AWS/Azure",
    "OCI",
    "Secure by Design",
    "UX/UI",
    "Figma",
    "Git/GitHub",
    "Google AI Studio",
    "Integração de APIs",
    "IA Generativa",
  ],
  languages: [
    "Inglês C1 (TOEFL JUL 2022 B2)",
    "Espanhol B1",
    "Alemão A2",
    "Libras A1",
  ],
  experiences: [
    {
      id: "exp-bradesco",
      role: "Jovem Aprendiz TEA, Governança de TI",
      fieldOfTrack: "",
      company: "Bradesco",
      location: "Osasco, SP",
      startDate: "NOV 2025",
      endDate: "Presente",
      isCurrent: true,
      bullets: [
        "Atuação em Governança de TI com foco em Controle de Acessos de Terceiros, além do desenvolvimento de painéis e automação de rotinas operacionais utilizando Power BI, Excel, Power Automate e Metodologias Ágeis.",
      ],
      skills: ["Power BI", "Excel", "Power Automate", "Metodologias Ágeis", "IAM"],
    },
    {
      id: "exp-cidadao",
      role: "Professor de Inglês (Voluntariado · 8h/mês)",
      fieldOfTrack: "",
      company: "Cidadão Pró Mundo",
      location: "Remoto",
      startDate: "JAN 2023",
      endDate: "JUL 2024",
      isCurrent: false,
      bullets: [
        "Ensino de Inglês em duplas e condução de mentorias individuais com carga horária de 8h/mês, atuando também como Líder de Turma e Recruiter de Voluntários para organização pedagógica e integração da equipe.",
      ],
      skills: ["Inglês C1", "Mentoria", "Liderança"],
    },
  ],
  education: [
    {
      id: "edu-uninter",
      category: "academic",
      institution: "UNINTER",
      credential: "Bacharelado em Engenharia de Software",
      fieldOfStudy: "Desenvolvimento e Arquitetura de Sistemas",
      dates: "2021 – Presente (EaD)",
      hours: null,
      highlights: "Java | Programação Orientada a Objetos | Soluções de Engenharia",
      projects: [],
    },
    {
      id: "edu-cisco",
      category: "extracurricular",
      institution: "Cisco Networking Academy + SENAI",
      credential: "Programa CiberEducação — CCST (12h) + 13ª Maratona CiberEducação (6h)",
      fieldOfStudy: "Fundamentos de Redes & Cibersegurança",
      dates: "OUT 2026 – FEV 2027 (Online)",
      hours: 18,
      highlights:
        "Formação CCST: Fundamentos de Redes + Cibersegurança | Sensibilização para Segurança Digital",
      projects: [],
    },
    {
      id: "edu-proa",
      category: "extracurricular",
      institution: "Serasa Experian + Instituto PROA — Transforme-se",
      credential: "Bootcamp — Desenvolvimento Web Frontend",
      fieldOfStudy: "Frontend, UX/UI & Versionamento",
      dates: "SET – DEZ 2026 (Online)",
      hours: 280,
      highlights: "HTML | CSS | JavaScript | UX/UI | Figma | Git/GitHub",
      projects: [
        {
          id: "proj-mydrugs",
          name: "Projeto Mydrugs",
          url: "https://dev-corvus.github.io/mydrugs/",
          summary:
            "Projeto web frontend aplicando conceitos de UX/UI, Figma e responsividade.",
          technologies: ["HTML", "CSS", "JavaScript", "UX/UI", "Figma"],
        },
        {
          id: "proj-acqua",
          name: "Projeto Acqua",
          url: "https://acqua-project.vercel.app/",
          summary:
            "Aplicação web frontend com foco em interface limpa, acessibilidade e versionamento Git/GitHub.",
          technologies: ["HTML", "CSS", "JavaScript", "UX/UI", "Git/GitHub"],
        },
      ],
    },
    {
      id: "edu-soulcode",
      category: "extracurricular",
      institution: "1000 DEVs SoulCode + J&J + Albert Einstein",
      credential: "Aceleração Cybersecurity — Bootcamp Trilha Cibersegurança",
      fieldOfStudy: "Segurança em Redes, IAM & Cloud",
      dates: "SET – DEZ 2026 (Online)",
      hours: 240,
      highlights:
        "Fundamentos de Segurança | Redes com Visão de Segurança | IAM | Cloud AWS/Azure | Secure by Design | IA",
      projects: [
        {
          id: "proj-1000devs-labs",
          name: "Laboratórios de Cibersegurança",
          url: "https://github.com/dev-corvus/1000devs-labs",
          summary:
            "Repositório de laboratórios práticos em redes, IAM, Cloud AWS/Azure e Secure by Design.",
          technologies: ["IAM", "Cloud AWS/Azure", "Secure by Design", "Fundamentos de Segurança"],
        },
      ],
    },
    {
      id: "edu-santander",
      category: "extracurricular",
      institution: "Santander + Alura — Imersão Digital",
      credential: "Trilha Dados & IA (Boost 148h + Nivelamento 129h)",
      fieldOfStudy: "Análise de Dados, BI & IA Generativa",
      dates: "ABR – NOV 2026 (Online)",
      hours: 277,
      highlights:
        "DAX | Power Query | Linguagem M | SQLite | Python para Dados | Power BI | Excel Intermediário | Engenharia de Prompt",
      projects: [],
    },
    {
      id: "edu-alura-ia",
      category: "extracurricular",
      institution: "Imersão Alura",
      credential: "Engenharia de Software: Dev na Era da IA",
      fieldOfStudy: "Agentes Inteligentes & Integração de APIs",
      dates: "26/10 – 03/11/2026 (Online)",
      hours: null,
      highlights:
        "Google AI Studio | Antigravity | Integração de APIs | Desenvolvimento de Agentes Inteligentes",
      projects: [],
    },
    {
      id: "edu-one",
      category: "extracurricular",
      institution: "Oracle + Alura + No Country — ONE (Oracle Next Education)",
      credential: "Curso — Desenvolvimento de Software + Tech Advanced (125h) + Hackathon (130h)",
      fieldOfStudy: "Fullstack Java/React & Oracle Cloud",
      dates: "MAR – AGO 2026 (Online)",
      hours: 255,
      highlights: "Java | Python | REST API | HTML/CSS/JavaScript + React | OCI",
      projects: [
        {
          id: "proj-powerpolis",
          name: "Projeto Powerpolis",
          url: "https://g9-br-team-12-front.vercel.app/",
          summary:
            "1° Lugar Hackathon Oracle + Alura (130h): desenvolvimento fullstack em equipe de 6 integrantes durante 6 semanas.",
          technologies: ["Java", "React", "REST API", "HTML", "CSS", "JavaScript"],
        },
      ],
    },
  ],
  certifications: [
    {
      id: "cert-oci-associate",
      name: "Oracle Cloud Infrastructure Foundations Associate",
      issuer: "Oracle",
      date: "JUL 2026 (2025 Exam)",
      credentialDetail: "OCI Cloud Foundations, IAM, Networking & Security",
    },
    {
      id: "cert-toefl",
      name: "TOEFL ITP — English Proficiency (B2 · C1 CEFR)",
      issuer: "ETS TOEFL",
      date: "JUL 2022",
      credentialDetail: "Verified B2 certification score; current English proficiency C1",
    },
  ],
};

export interface SampleJobPreset {
  id: string;
  label: string;
  jobUrl: string;
  jobTitle: string;
  company: string;
  jobDescription: string;
}

export const SAMPLE_JOBS: SampleJobPreset[] = [
  {
    id: "sample-cyber-gov",
    label: "Junior Cybersecurity & IAM Analyst",
    jobUrl: "https://vagas.exemplo.com.br/seguranca/analista-cyber-iam-jr",
    jobTitle: "Analista de Cibersegurança e Governança de Acessos Júnior",
    company: "NorteSeguro Tecnologia",
    jobDescription: `Buscamos profissional júnior ou estudante de Engenharia de Software / Segurança da Informação para atuar na frente de Governança de TI, Gestão de Identidades (IAM) e Segurança em Nuvem.

Responsabilidades:
- Apoiar processos de controle de acessos de terceiros, revisão periódica de privilégios (IAM) e conformidade em ambientes corporativos.
- Criar painéis de indicadores e automações de controle utilizando Power BI, Excel e Power Automate.
- Participar de análises de segurança de redes, boas práticas Secure by Design e ambientes Cloud AWS/Azure ou OCI.
- Colaborar com squads ágeis na remediação de vulnerabilidades e documentação técnica.

Requisitos:
- Cursando Engenharia de Software, Ciência da Computação ou áreas correlatas.
- Conhecimentos em IAM, Fundamentos de Segurança, Cloud (AWS/Azure/OCI), Power BI e Excel.
- Inglês avançado/C1 será considerado um diferencial.`,
  },
  {
    id: "sample-fullstack-jr",
    label: "Junior Fullstack Dev (Java/React)",
    jobUrl: "https://vagas.exemplo.com.br/engenharia/dev-fullstack-jr",
    jobTitle: "Pessoa Desenvolvedora Fullstack Júnior",
    company: "Plataforma Pulsar",
    jobDescription: `Estamos contratando Pessoa Desenvolvedora Fullstack Júnior para evoluir nossas aplicações web e integrações de APIs com IA.

O que você vai fazer:
- Desenvolver interfaces responsivas e acessíveis com HTML, CSS, JavaScript e React a partir de protótipos no Figma.
- Construir e integrar APIs REST em Java ou Python com persistência em banco relacional (SQL/SQLite).
- Versionar código em equipe usando Git/GitHub seguindo metodologias ágeis e boas práticas de segurança (Secure by Design).
- Experimentar integrações com LLMs e agentes inteligentes via APIs.

Requisitos:
- Experiência acadêmica, bootcamps ou projetos práticos com React, JavaScript, Java ou Python e REST APIs.
- Boa comunicação e histórico de trabalho colaborativo em equipe.`,
  },
];

export function createInitialTailoredState(
  profile: UserProfile,
  cvLanguage: CvLanguage = "pt"
): TailoredCVState {
  const experienceOverrides: TailoredCVState["experienceOverrides"] = {};
  profile.experiences.forEach((exp) => {
    experienceOverrides[exp.id] = {
      id: exp.id,
      included: true,
      bullets: [...exp.bullets],
    };
  });

  const educationOverrides: TailoredCVState["educationOverrides"] = {};
  profile.education.forEach((edu) => {
    educationOverrides[edu.id] = {
      id: edu.id,
      included: true,
      excludedProjectIds: [],
      projectSummaries: {},
    };
  });

  const certificationOverrides: TailoredCVState["certificationOverrides"] = {};
  (profile.certifications ?? []).forEach((cert) => {
    certificationOverrides[cert.id] = {
      id: cert.id,
      included: true,
    };
  });

  const initialKeywords = [
    "Power BI",
    "Excel",
    "Power Automate",
    "Metodologias Ágeis",
    "Java",
    "Python",
    "React",
    "JavaScript",
    "REST API",
    "IAM",
    "Cloud AWS/Azure",
    "OCI",
    "Secure by Design",
    "Git/GitHub",
  ];

  return {
    id: "current-draft",
    jobUrl: "",
    jobTitle: profile.contact.headline,
    company: "",
    jobDescription: "",
    uniqueSummary: profile.defaultSummary,
    keywords: initialKeywords.map((skill) => ({
      term: skill,
      category: "matched",
      reason: "Listed in your master profile.",
      included: true,
    })),
    experienceOverrides,
    experienceOrder: profile.experiences.map((e) => e.id),
    educationOverrides,
    educationOrder: profile.education.map((e) => e.id),
    certificationOverrides,
    certificationOrder: (profile.certifications ?? []).map((c) => c.id),
    matchNotes: [
      "Paste a job posting link or description above to generate a unique single-paragraph top summary and matched competencies.",
    ],
    cvLanguage,
    updatedAt: new Date().toISOString(),
  };
}
