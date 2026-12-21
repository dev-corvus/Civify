import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import {
  deleteDoc,
  deleteField,
  doc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";
import type { CvLanguage, TailoredCVState, UserProfile } from "./types";

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

function clampString(value: string | undefined, max: number): string {
  return (value ?? "").slice(0, max);
}

export function sanitizeProfileForFirestore(
  uid: string,
  profile: UserProfile,
  cvLanguage: CvLanguage
) {
  return {
    ownerId: uid,
    contact: {
      fullName: clampString(profile.contact.fullName, 160),
      headline: clampString(profile.contact.headline, 240),
      email: clampString(profile.contact.email, 200),
      phone: clampString(profile.contact.phone, 60),
      location: clampString(profile.contact.location, 160),
      linkedinUrl: clampString(profile.contact.linkedinUrl, 500),
      portfolioUrl: clampString(profile.contact.portfolioUrl, 500),
    },
    showPrideLine: Boolean(profile.showPrideLine),
    showAsdLogo: Boolean(profile.showAsdLogo),
    defaultSummary: clampString(profile.defaultSummary, 3000),
    skills: profile.skills.slice(0, 80).map((s) => clampString(s, 120)),
    languages: (profile.languages ?? []).slice(0, 20).map((l) => clampString(l, 160)),
    experiences: profile.experiences.slice(0, 30).map((exp) => ({
      ...exp,
      id: clampString(exp.id, 120),
      role: clampString(exp.role, 200),
      fieldOfTrack: clampString(exp.fieldOfTrack, 160),
      company: clampString(exp.company, 200),
      location: clampString(exp.location, 160),
      startDate: clampString(exp.startDate, 60),
      endDate: clampString(exp.endDate, 60),
      isCurrent: Boolean(exp.isCurrent),
      bullets: (exp.bullets ?? []).slice(0, 10).map((b) => clampString(b, 2000)),
      skills: (exp.skills ?? []).slice(0, 30).map((s) => clampString(s, 120)),
    })),
    education: profile.education.slice(0, 40).map((edu) => ({
      ...edu,
      projects: (edu.projects ?? []).slice(0, 10).map((proj) => ({
        id: clampString(proj.id, 120),
        name: clampString(proj.name, 160),
        url: clampString(proj.url, 500),
        summary: clampString(proj.summary, 600),
        technologies: (proj.technologies ?? [])
          .slice(0, 20)
          .map((t) => clampString(t, 80)),
      })),
    })),
    certifications: (profile.certifications ?? []).slice(0, 30),
    cvLanguage: cvLanguage === "en" ? ("en" as const) : ("pt" as const),
  };
}

export async function saveProfileToFirestore(
  uid: string,
  profile: UserProfile,
  cvLanguage: CvLanguage,
  existsInCloud: boolean
): Promise<void> {
  const path = `users/${uid}/private/profile`;
  const ref = doc(db, "users", uid, "private", "profile");
  const payload = sanitizeProfileForFirestore(uid, profile, cvLanguage);
  try {
    if (!existsInCloud) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        contact: payload.contact,
        showPrideLine: payload.showPrideLine,
        showAsdLogo: payload.showAsdLogo,
        defaultSummary: payload.defaultSummary,
        skills: payload.skills,
        languages: payload.languages,
        experiences: payload.experiences,
        education: payload.education,
        certifications: payload.certifications,
        cvLanguage: payload.cvLanguage,
        projects: deleteField(),
        language: deleteField(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function saveResumeToFirestore(
  uid: string,
  resume: TailoredCVState
): Promise<void> {
  const safeId =
    resume.id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 120) || `cv-${Date.now()}`;
  const path = `users/${uid}/savedResumes/${safeId}`;
  const ref = doc(db, "users", uid, "savedResumes", safeId);

  const payload = {
    ownerId: uid,
    jobUrl: clampString(resume.jobUrl, 1000),
    jobTitle: clampString(resume.jobTitle, 200),
    company: clampString(resume.company, 200),
    jobDescription: clampString(resume.jobDescription, 20000),
    uniqueSummary: clampString(resume.uniqueSummary, 3000),
    keywords: resume.keywords.slice(0, 40),
    experienceOverrides: resume.experienceOverrides,
    experienceOrder: resume.experienceOrder.slice(0, 30),
    educationOverrides: resume.educationOverrides,
    educationOrder: resume.educationOrder.slice(0, 40),
    certificationOverrides: resume.certificationOverrides ?? {},
    certificationOrder: (resume.certificationOrder ?? []).slice(0, 30),
    matchNotes: resume.matchNotes.slice(0, 15).map((n) => clampString(n, 500)),
    cvLanguage: resume.cvLanguage === "en" ? "en" : "pt",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteResumeFromFirestore(
  uid: string,
  resumeId: string
): Promise<void> {
  const path = `users/${uid}/savedResumes/${resumeId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "savedResumes", resumeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
