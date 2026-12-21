import { useEffect, useRef, useState } from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  type Timestamp,
} from "firebase/firestore";
import { Loader2, LogOut } from "lucide-react";
import { TopBar, type AppTab } from "./components/TopBar";
import { TailorStudio } from "./components/TailorStudio";
import { ProfileManager } from "./components/ProfileManager";
import { SavedResumes } from "./components/SavedResumes";
import { LoginView } from "./components/LoginView";
import {
  createInitialTailoredState,
  DEFAULT_PROFILE,
} from "./data/defaultProfile";
import {
  auth,
  db,
  deleteResumeFromFirestore,
  googleProvider,
  handleFirestoreError,
  OperationType,
  saveProfileToFirestore,
  saveResumeToFirestore,
  testConnection,
} from "./firebase";
import type {
  CvLanguage,
  EducationItem,
  EducationProjectItem,
  ResumeStyleOptions,
  TailoredCVState,
  UserProfile,
} from "./types";
import { exportTailoredResumePdf } from "./utils/pdfExport";

const STYLE_STORAGE_KEY = "foliomint_style_v2";
const CV_LANG_STORAGE_KEY = "foliomint_cv_lang_v1";

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface LegacyProjectShape {
  id: string;
  name: string;
  url: string;
  summary: string;
  technologies?: string[];
}

const LEGACY_PROJECT_EDU_MAP: Record<string, string> = {
  "proj-mydrugs": "edu-proa",
  "proj-acqua": "edu-proa",
  "proj-powerpolis": "edu-one",
  "proj-1000devs-labs": "edu-soulcode",
};

function normalizeEducationItems(
  items: EducationItem[],
  legacyProjects?: LegacyProjectShape[]
): EducationItem[] {
  const needsLegacyMigration =
    items.length > 0 && items.every((edu) => !Array.isArray(edu.projects));

  const legacyByEduId = new Map<string, EducationProjectItem[]>();
  const unmatchedLegacy: EducationProjectItem[] = [];

  if (needsLegacyMigration && Array.isArray(legacyProjects) && legacyProjects.length > 0) {
    for (const lp of legacyProjects) {
      const converted: EducationProjectItem = {
        id: lp.id,
        name: lp.name,
        url: lp.url,
        summary: lp.summary,
        technologies: Array.isArray(lp.technologies) ? lp.technologies : [],
      };
      const targetEduId = LEGACY_PROJECT_EDU_MAP[lp.id];
      if (targetEduId && items.some((e) => e.id === targetEduId)) {
        const list = legacyByEduId.get(targetEduId) ?? [];
        list.push(converted);
        legacyByEduId.set(targetEduId, list);
      } else {
        unmatchedLegacy.push(converted);
      }
    }
  }

  return items.map((edu, idx) => {
    const defaultMatch = DEFAULT_PROFILE.education.find((d) => d.id === edu.id);
    let resolvedProjects: EducationProjectItem[];
    if (Array.isArray(edu.projects)) {
      resolvedProjects = edu.projects.map((p) => ({
        id: p.id,
        name: p.name ?? "",
        url: p.url ?? "",
        summary: p.summary ?? "",
        technologies: Array.isArray(p.technologies) ? p.technologies : [],
      }));
    } else if (legacyByEduId.has(edu.id)) {
      resolvedProjects = legacyByEduId.get(edu.id)!;
    } else if (needsLegacyMigration && !legacyProjects && defaultMatch) {
      resolvedProjects = [...defaultMatch.projects];
    } else {
      resolvedProjects = [];
    }

    if (idx === 0 && unmatchedLegacy.length > 0) {
      resolvedProjects = [...resolvedProjects, ...unmatchedLegacy];
    }

    return {
      ...edu,
      category:
        edu.category === "academic" || edu.category === "extracurricular"
          ? edu.category
          : edu.id === "edu-uninter" ||
              /bacharel|bachelor|engenharia de software|gradua/i.test(edu.credential)
            ? "academic"
            : "extracurricular",
      projects: resolvedProjects,
    };
  });
}

function syncTailoredWithProfile(
  tailored: TailoredCVState,
  profile: UserProfile
): TailoredCVState {
  const expIds = profile.experiences.map((e) => e.id);
  const nextExpOrder = [
    ...tailored.experienceOrder.filter((id) => expIds.includes(id)),
    ...expIds.filter((id) => !tailored.experienceOrder.includes(id)),
  ];
  const nextExpOverrides = { ...tailored.experienceOverrides };
  for (const exp of profile.experiences) {
    if (!nextExpOverrides[exp.id]) {
      nextExpOverrides[exp.id] = {
        id: exp.id,
        included: true,
        bullets: [...exp.bullets],
      };
    }
  }

  const eduIds = profile.education.map((e) => e.id);
  const nextEduOrder = [
    ...tailored.educationOrder.filter((id) => eduIds.includes(id)),
    ...eduIds.filter((id) => !tailored.educationOrder.includes(id)),
  ];
  const nextEduOverrides = { ...tailored.educationOverrides };
  for (const edu of profile.education) {
    if (!nextEduOverrides[edu.id]) {
      nextEduOverrides[edu.id] = {
        id: edu.id,
        included: true,
        excludedProjectIds: [],
        projectSummaries: {},
      };
    }
  }

  const certs = profile.certifications ?? [];
  const certIds = certs.map((c) => c.id);
  const existingCertOrder = tailored.certificationOrder ?? [];
  const nextCertOrder = [
    ...existingCertOrder.filter((id) => certIds.includes(id)),
    ...certIds.filter((id) => !existingCertOrder.includes(id)),
  ];
  const nextCertOverrides = { ...(tailored.certificationOverrides ?? {}) };
  for (const cert of certs) {
    if (!nextCertOverrides[cert.id]) {
      nextCertOverrides[cert.id] = {
        id: cert.id,
        included: true,
      };
    }
  }

  return {
    ...tailored,
    experienceOrder: nextExpOrder,
    experienceOverrides: nextExpOverrides,
    educationOrder: nextEduOrder,
    educationOverrides: nextEduOverrides,
    certificationOrder: nextCertOrder,
    certificationOverrides: nextCertOverrides,
    cvLanguage: tailored.cvLanguage === "en" ? "en" : "pt",
  };
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [cvLanguage, setCvLanguage] = useState<CvLanguage>(() =>
    loadJson<CvLanguage>(CV_LANG_STORAGE_KEY, "pt")
  );
  const [activeTab, setActiveTab] = useState<AppTab>("studio");

  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [profileExistsInCloud, setProfileExistsInCloud] = useState(false);
  const [isSyncingProfile, setIsSyncingProfile] = useState(false);

  const [tailored, setTailored] = useState<TailoredCVState>(() =>
    createInitialTailoredState(DEFAULT_PROFILE, loadJson<CvLanguage>(CV_LANG_STORAGE_KEY, "pt"))
  );
  const [savedResumes, setSavedResumes] = useState<TailoredCVState[]>([]);

  const [styleOptions, setStyleOptions] = useState<ResumeStyleOptions>(() =>
    loadJson<ResumeStyleOptions>(STYLE_STORAGE_KEY, {
      paperSize: "a4",
      fontStyle: "sans",
      density: "balanced",
    })
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  if (fatalError) {
    throw fatalError;
  }

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      if (nextUser && !nextUser.emailVerified) {
        setAuthError("Please verify your Google account email before signing in.");
        void signOut(auth);
        setUser(null);
      } else {
        setUser(nextUser);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STYLE_STORAGE_KEY, JSON.stringify(styleOptions));
    } catch {
      // Ignore storage quota
    }
  }, [styleOptions]);

  useEffect(() => {
    try {
      localStorage.setItem(CV_LANG_STORAGE_KEY, JSON.stringify(cvLanguage));
    } catch {
      // Ignore storage quota
    }
  }, [cvLanguage]);

  // Attach Firestore listeners only when authenticated
  useEffect(() => {
    if (!user) {
      setProfileExistsInCloud(false);
      setSavedResumes([]);
      return;
    }

    const uid = user.uid;
    const profilePath = `users/${uid}/private/profile`;
    const profileRef = doc(db, "users", uid, "private", "profile");

    const unsubProfile = onSnapshot(
      profileRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          setProfileExistsInCloud(false);
          setProfile(DEFAULT_PROFILE);
          setTailored(createInitialTailoredState(DEFAULT_PROFILE, cvLanguage));
          setIsSyncingProfile(true);
          saveProfileToFirestore(uid, DEFAULT_PROFILE, cvLanguage, false)
            .then(() => {
              setProfileExistsInCloud(true);
            })
            .catch((err) => {
              setFatalError(err instanceof Error ? err : new Error(String(err)));
            })
            .finally(() => setIsSyncingProfile(false));
          return;
        }

        const data = snapshot.data() as {
          contact?: UserProfile["contact"];
          showPrideLine?: boolean;
          showAsdLogo?: boolean;
          defaultSummary?: string;
          skills?: string[];
          languages?: string[];
          experiences?: UserProfile["experiences"];
          projects?: LegacyProjectShape[];
          education?: UserProfile["education"];
          certifications?: UserProfile["certifications"];
          cvLanguage?: CvLanguage;
          language?: CvLanguage;
        };

        const loadedProfile: UserProfile = {
          contact: data.contact ?? DEFAULT_PROFILE.contact,
          showPrideLine:
            typeof data.showPrideLine === "boolean"
              ? data.showPrideLine
              : DEFAULT_PROFILE.showPrideLine,
          showAsdLogo:
            typeof data.showAsdLogo === "boolean"
              ? data.showAsdLogo
              : DEFAULT_PROFILE.showAsdLogo,
          defaultSummary: data.defaultSummary ?? DEFAULT_PROFILE.defaultSummary,
          skills: Array.isArray(data.skills) ? data.skills : DEFAULT_PROFILE.skills,
          languages: Array.isArray(data.languages)
            ? data.languages
            : DEFAULT_PROFILE.languages,
          experiences: Array.isArray(data.experiences)
            ? data.experiences.map((exp) => ({
                ...exp,
                fieldOfTrack:
                  typeof exp.fieldOfTrack === "string" ? exp.fieldOfTrack : "",
                bullets: Array.isArray(exp.bullets) ? exp.bullets : [],
                skills: Array.isArray(exp.skills) ? exp.skills : [],
              }))
            : DEFAULT_PROFILE.experiences,
          education: Array.isArray(data.education)
            ? normalizeEducationItems(data.education, data.projects)
            : DEFAULT_PROFILE.education,
          certifications: Array.isArray(data.certifications)
            ? data.certifications
            : DEFAULT_PROFILE.certifications,
        };

        setProfileExistsInCloud(true);
        setProfile(loadedProfile);
        setTailored((prev) => syncTailoredWithProfile(prev, loadedProfile));

        const cloudCvLang = data.cvLanguage ?? data.language;
        if (cloudCvLang === "pt" || cloudCvLang === "en") {
          setCvLanguage(cloudCvLang);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, profilePath);
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    const savedPath = `users/${uid}/savedResumes`;
    const savedQuery = query(
      collection(db, "users", uid, "savedResumes"),
      where("ownerId", "==", uid)
    );

    const unsubSaved = onSnapshot(
      savedQuery,
      (snapshot) => {
        const items: TailoredCVState[] = snapshot.docs.map((d) => {
          const raw = d.data() as Omit<TailoredCVState, "id" | "updatedAt"> & {
            updatedAt?: Timestamp | string;
            language?: CvLanguage;
          };
          const updatedAtIso =
            typeof raw.updatedAt === "string"
              ? raw.updatedAt
              : raw.updatedAt && typeof raw.updatedAt.toDate === "function"
              ? raw.updatedAt.toDate().toISOString()
              : new Date().toISOString();
          const resolvedLang: CvLanguage =
            raw.cvLanguage === "en" || raw.cvLanguage === "pt"
              ? raw.cvLanguage
              : raw.language === "en"
              ? "en"
              : "pt";

          return {
            ...raw,
            id: d.id,
            certificationOverrides: raw.certificationOverrides ?? {},
            certificationOrder: Array.isArray(raw.certificationOrder)
              ? raw.certificationOrder
              : [],
            cvLanguage: resolvedLang,
            updatedAt: updatedAtIso,
          };
        });
        items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        setSavedResumes(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, savedPath);
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    return () => {
      unsubProfile();
      unsubSaved();
    };
  }, [user]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 3400);
  };

  const scheduleProfileCloudSave = (
    nextProfile: UserProfile,
    nextCvLang: CvLanguage
  ) => {
    if (!user) return;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    setIsSyncingProfile(true);
    saveTimerRef.current = window.setTimeout(() => {
      saveProfileToFirestore(user.uid, nextProfile, nextCvLang, profileExistsInCloud)
        .then(() => setProfileExistsInCloud(true))
        .catch((err) => {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        })
        .finally(() => setIsSyncingProfile(false));
    }, 650);
  };

  const handleProfileChange = (nextProfile: UserProfile) => {
    setProfile(nextProfile);
    setTailored((prev) => syncTailoredWithProfile(prev, nextProfile));
    scheduleProfileCloudSave(nextProfile, cvLanguage);
  };

  const handleCvLanguageChange = (nextLang: CvLanguage) => {
    setCvLanguage(nextLang);
    setTailored((prev) => ({
      ...prev,
      cvLanguage: nextLang,
    }));
    if (user) {
      scheduleProfileCloudSave(profile, nextLang);
    }
  };

  const handleSignIn = () => {
    const popupPromise = signInWithPopup(auth, googleProvider);
    setAuthError(null);
    setIsSigningIn(true);
    popupPromise
      .catch((err) => {
        const code =
          err && typeof err === "object" && "code" in err
            ? String((err as { code?: unknown }).code)
            : "";
        const msg = err instanceof Error ? err.message : "";
        if (code === "auth/popup-blocked" || msg.includes("popup-blocked")) {
          setAuthError(
            "Sign-in popup could not open (auth/popup-blocked). If popups are already allowed, try disabling ad blockers/Shields for this site, opening in a regular browser tab (not an in-app browser), or checking third-party cookie settings."
          );
        } else if (
          code === "auth/popup-closed-by-user" ||
          code === "auth/cancelled-popup-request" ||
          msg.includes("popup-closed-by-user") ||
          msg.includes("cancelled-popup-request")
        ) {
          setAuthError("Google sign-in was cancelled. Please try again.");
        } else {
          setAuthError(msg || "Google sign-in failed. Please try again.");
        }
      })
      .finally(() => {
        setIsSigningIn(false);
      });
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleExportPdf = (targetResume: TailoredCVState = tailored) => {
    const langForDoc =
      targetResume === tailored ? cvLanguage : targetResume.cvLanguage ?? cvLanguage;
    const result = exportTailoredResumePdf(
      profile,
      targetResume,
      styleOptions,
      langForDoc
    );
    showToast(`Exported 1-page ATS PDF: ${result.filename}`);
  };

  const handleSaveCurrentVersion = async () => {
    if (!user) return;
    const versionId = `cv-${Date.now().toString(36)}`;
    const snapshot: TailoredCVState = {
      ...tailored,
      id: versionId,
      cvLanguage,
      updatedAt: new Date().toISOString(),
    };
    try {
      await saveResumeToFirestore(user.uid, snapshot);
      showToast(`Saved "${tailored.jobTitle || "Tailored CV"}"`);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleLoadIntoStudio = (resume: TailoredCVState) => {
    const synced = syncTailoredWithProfile(resume, profile);
    setTailored(synced);
    setCvLanguage(synced.cvLanguage);
    setActiveTab("studio");
    showToast(`Loaded "${resume.jobTitle || "Tailored CV"}" into Studio`);
  };

  const handleDeleteSaved = async (id: string) => {
    if (!user) return;
    try {
      await deleteResumeFromFirestore(user.uid, id);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF3DD] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#2E6662]" aria-label="Loading" />
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        onSignIn={handleSignIn}
        isSigningIn={isSigningIn}
        errorMessage={authError}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF3DD] text-[#222630] flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onExportPdf={() => handleExportPdf(tailored)}
        savedCount={savedResumes.length}
      />

      {/* Contextual Account Bar */}
      <div className="no-print border-b border-[#C8D5B9]/70 bg-[#FAF3DD]">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-4 text-xs text-[#4A4F5E]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium text-[#222630]">
              {user.displayName || user.email}
            </span>
            <span aria-hidden="true" className="text-[#8FC0A9]">
              ·
            </span>
            <span className="text-[#696D7D]">
              {isSyncingProfile ? "Saving to cloud..." : "Profile synced"}
            </span>
          </div>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-1 text-[#2E6662] font-medium hover:underline cursor-pointer"
          >
            <LogOut className="w-3 h-3" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      <main className="flex-1">
        {activeTab === "studio" && (
          <TailorStudio
            profile={profile}
            tailored={tailored}
            onChangeTailored={setTailored}
            styleOptions={styleOptions}
            onChangeStyleOptions={setStyleOptions}
            cvLanguage={cvLanguage}
            onChangeCvLanguage={handleCvLanguageChange}
            onSaveResume={() => void handleSaveCurrentVersion()}
            onExportPdf={() => handleExportPdf(tailored)}
            onOpenProfile={() => setActiveTab("profile")}
          />
        )}

        {activeTab === "profile" && (
          <ProfileManager
            profile={profile}
            onChange={handleProfileChange}
            onGoToStudio={() => setActiveTab("studio")}
          />
        )}

        {activeTab === "saved" && (
          <SavedResumes
            savedList={savedResumes}
            onLoadIntoStudio={handleLoadIntoStudio}
            onDownloadPdf={handleExportPdf}
            onDelete={(id) => void handleDeleteSaved(id)}
            onGoToStudio={() => setActiveTab("studio")}
          />
        )}
      </main>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-40 px-4 py-2.5 rounded-lg border border-[#68B0AB] bg-[#222630] text-[#FAF3DD] text-xs font-medium shadow-md"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
