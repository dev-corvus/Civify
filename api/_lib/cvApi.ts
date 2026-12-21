import dns from "dns/promises";
import net from "net";
import { GoogleGenAI, Type } from "@google/genai";

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

export interface ServerlessRequest {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
}

export interface ServerlessResponse {
  setHeader: (name: string, value: string) => unknown;
  status: (code: number) => ServerlessResponse;
  json: (body: unknown) => unknown;
  end: (chunk?: unknown) => unknown;
}

export function applyCors(
  req: ServerlessRequest,
  res: ServerlessResponse
): boolean {
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (allowedOrigins.length > 0) {
    const rawOrigin = req.headers.origin;
    const origin = Array.isArray(rawOrigin) ? rawOrigin[0] : rawOrigin;
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    }
  }

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return true;
  }

  return false;
}

export function getRequestBody(req: ServerlessRequest): Record<string, unknown> {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === "object"
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  return typeof req.body === "object"
    ? (req.body as Record<string, unknown>)
    : {};
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please add it to your environment variables."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (normalized === "::" || normalized === "::1") return true;
    if (
      normalized.startsWith("fe80:") ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd")
    ) {
      return true;
    }
    if (normalized.startsWith("::ffff:")) {
      const mappedV4 = normalized.slice(7);
      if (net.isIPv4(mappedV4)) return isPrivateOrReservedIp(mappedV4);
    }
    return false;
  }
  return true;
}

async function validatePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error(
      "Please enter a valid job URL starting with https:// or http://."
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// job links are supported.");
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new Error("Private or local network URLs cannot be fetched.");
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error("Private or internal IP addresses cannot be fetched.");
    }
    return parsed;
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    if (
      !records.length ||
      records.some((r) => isPrivateOrReservedIp(r.address))
    ) {
      throw new Error("This URL resolves to a restricted network address.");
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("restricted")) {
      throw err;
    }
    throw new Error(
      "Could not resolve the job posting hostname. Please check the URL or paste the job description directly."
    );
  }

  return parsed;
}

function htmlToReadableText(html: string): string {
  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<\/(p|div|li|h1|h2|h3|h4|h5|h6|br|tr|section|article)>/gi, "\n");

  const stripped = withoutScripts.replace(/<[^>]+>/g, " ");
  return stripped
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function fetchJobPageText(url: URL): Promise<string> {
  let currentUrl = url;
  for (let hop = 0; hop < 3; hop++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) break;
        const nextUrl = new URL(location, currentUrl);
        currentUrl = await validatePublicUrl(nextUrl.toString());
        continue;
      }

      if (!response.ok) {
        return "";
      }

      const contentType = response.headers.get("content-type") || "";
      if (
        !contentType.includes("text/") &&
        !contentType.includes("json") &&
        !contentType.includes("xml")
      ) {
        return "";
      }

      const raw = await response.text();
      return htmlToReadableText(raw).slice(0, 22000);
    } catch {
      return "";
    } finally {
      clearTimeout(timeout);
    }
  }
  return "";
}

async function extractJobWithUrlContext(
  ai: GoogleGenAI,
  jobUrl: string
): Promise<string> {
  const response = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: `Visit and read this job posting URL: ${jobUrl}\n\nExtract the exact job title, company name, location, key responsibilities, required skills, and preferred qualifications in clean plain text. If the page cannot be read or is behind a login wall, respond strictly with "UNAVAILABLE".`,
    config: {
      tools: [{ urlContext: {} }],
    },
  });
  const text = (response.text ?? "").trim();
  if (!text || text.toUpperCase().startsWith("UNAVAILABLE")) {
    return "";
  }
  return text.slice(0, 22000);
}

function formatErrorForClient(err: unknown): { status: number; message: string } {
  const message =
    err instanceof Error ? err.message : "An unexpected server error occurred.";
  if (
    message.includes("GEMINI_API_KEY") ||
    message.includes("API_KEY_INVALID") ||
    message.includes("PERMISSION_DENIED")
  ) {
    return {
      status: 403,
      message:
        "Gemini API key is missing or unauthorized. Please verify GEMINI_API_KEY in your environment settings.",
    };
  }
  if (message.includes("RESOURCE_EXHAUSTED") || message.includes("429")) {
    return {
      status: 429,
      message:
        "Gemini API rate limit reached. Please wait a moment and try again.",
    };
  }
  return { status: 500, message };
}

function isUrlValidationError(err: unknown): err is Error {
  return (
    err instanceof Error &&
    (err.message.includes("valid job URL") ||
      err.message.includes("supported") ||
      err.message.includes("Private") ||
      err.message.includes("restricted") ||
      err.message.includes("resolve"))
  );
}

export async function extractJobFromUrl(
  body: Record<string, unknown>
): Promise<ApiResult> {
  try {
    const jobUrl = body.jobUrl;
    if (!jobUrl || typeof jobUrl !== "string") {
      return { status: 400, body: { error: "Please provide a job posting URL." } };
    }

    const validatedUrl = await validatePublicUrl(jobUrl);
    const ai = getGeminiClient();

    let rawText = await fetchJobPageText(validatedUrl);
    if (rawText.length < 240) {
      const urlContextText = await extractJobWithUrlContext(
        ai,
        validatedUrl.toString()
      );
      if (urlContextText.length > rawText.length) {
        rawText = urlContextText;
      }
    }

    if (rawText.length < 100) {
      return {
        status: 422,
        body: {
          error:
            "This job site blocked automated reading or requires sign-in. Please paste the job description text directly below.",
        },
      };
    }

    const structured = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Extract structured job posting information from the following scraped page text. Do not invent requirements not found in the text.\n\nURL: ${validatedUrl.toString()}\n\nPAGE TEXT:\n${rawText}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            jobTitle: { type: Type.STRING, description: "The job title." },
            company: {
              type: Type.STRING,
              description: "The hiring company name, or empty string if unknown.",
            },
            cleanDescription: {
              type: Type.STRING,
              description:
                "Clean, readable plain-text summary of the role responsibilities, requirements, and tech stack from the posting.",
            },
          },
          required: ["jobTitle", "company", "cleanDescription"],
        },
      },
    });

    const parsed = JSON.parse((structured.text ?? "{}").trim());
    return {
      status: 200,
      body: {
        jobTitle: parsed.jobTitle || "",
        company: parsed.company || "",
        cleanDescription: parsed.cleanDescription || rawText.slice(0, 4000),
      },
    };
  } catch (err) {
    if (isUrlValidationError(err)) {
      return { status: 400, body: { error: err.message } };
    }
    const { status, message } = formatErrorForClient(err);
    return { status, body: { error: message } };
  }
}

export async function tailorCvFromRequest(
  body: Record<string, unknown>
): Promise<ApiResult> {
  try {
    const jobUrl = body.jobUrl;
    const jobDescription = body.jobDescription;
    const profile = body.profile;
    const language = body.language;

    const targetLang = language === "en" ? "en" : "pt";
    const outputLanguageName =
      targetLang === "en"
        ? "English"
        : "Portuguese (Brazil / Português do Brasil)";

    if (!profile || typeof profile !== "object") {
      return { status: 400, body: { error: "User profile data is required." } };
    }

    const ai = getGeminiClient();
    let resolvedDescription =
      typeof jobDescription === "string" ? jobDescription.trim() : "";
    let sourceUrlNote = "";

    if (jobUrl && typeof jobUrl === "string" && jobUrl.trim()) {
      const validatedUrl = await validatePublicUrl(jobUrl);
      sourceUrlNote = validatedUrl.toString();
      if (resolvedDescription.length < 120) {
        let fetched = await fetchJobPageText(validatedUrl);
        if (fetched.length < 240) {
          const urlContextText = await extractJobWithUrlContext(
            ai,
            validatedUrl.toString()
          );
          if (urlContextText.length > fetched.length) {
            fetched = urlContextText;
          }
        }
        if (fetched.length >= 100) {
          resolvedDescription = fetched;
        } else if (!resolvedDescription) {
          return {
            status: 422,
            body: {
              error:
                "Could not read the job posting from that link (it may require sign-in or block automated access). Please paste the job description text to tailor your CV.",
            },
          };
        }
      }
    }

    if (resolvedDescription.length < 40) {
      return {
        status: 400,
        body: {
          error:
            "Please enter a valid job link or paste at least a short job description.",
        },
      };
    }

    const prompt = `You are an expert ATS resume strategist and executive technical editor.
Given the candidate's real profile and the target job posting, generate a tailored one-page ATS resume plan.

OUTPUT LANGUAGE: Write all generated prose (uniqueSummary, tailoredBullets, projectHighlights, matchNotes, and keyword reasons) in ${outputLanguageName}. Keep standard technical terms/acronyms (e.g. React, Power BI, IAM, AWS) in their standard industry form.

STRICT TRUTHFULNESS & FORMATTING RULES:
- Never fabricate companies, job titles, dates, education hours, projects, URLs, or metrics not grounded in the candidate's profile.
- Rewrite the top Professional Summary (uniqueSummary) as ONE SINGLE COHESIVE PARAGRAPH (strictly no line breaks, no bullet points, 2-4 crisp active sentences, approx 40-65 words) tailored 100% to this job posting using only verified facts from the candidate's profile.
- Auto-generate 10-16 high-impact ATS keywords extracted from the job description. Mark each keyword as:
  - "matched" if the candidate already possesses that skill or directly related experience/project work in their profile.
  - "recommended" if the job requires/prefers it and it is adjacent to or not yet explicitly listed in the candidate's profile.
- For each experience entry ID in the profile, rewrite the role description as ONE SINGLE COHESIVE PARAGRAPH (1-3 crisp active sentences, strictly no bullet points or line breaks, returned as a 1-element array in tailoredBullets) preserving original facts while sharpening relevance and incorporating matched ATS keywords naturally.
- Keep items ordered chronologically with the latest ones first when returning rankedEducationIds, while identifying the most relevant education IDs (which may contain nested projects) to include, and provide concise tailored summaries in projectHighlights for any nested project IDs inside those education items.

JOB URL: ${sourceUrlNote || "Not provided"}

JOB DESCRIPTION:
${resolvedDescription.slice(0, 14000)}

CANDIDATE PROFILE JSON:
${JSON.stringify(profile).slice(0, 16000)}`;

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            jobTitle: {
              type: Type.STRING,
              description: "Target job title extracted from posting.",
            },
            company: {
              type: Type.STRING,
              description:
                "Target company name extracted from posting, or empty string.",
            },
            extractedDescription: {
              type: Type.STRING,
              description:
                "Clean summary of the job posting text if extracted from URL.",
            },
            uniqueSummary: {
              type: Type.STRING,
              description:
                "Unique, tailored 2-4 sentence professional summary for the top of the CV.",
            },
            keywords: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  term: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    description: "Must be 'matched' or 'recommended'.",
                  },
                  reason: {
                    type: Type.STRING,
                    description: "Short plain-text explanation of match.",
                  },
                },
                required: ["term", "category", "reason"],
              },
            },
            tailoredExperiences: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  includeByDefault: { type: Type.BOOLEAN },
                  tailoredBullets: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description:
                      "1-element array containing a single cohesive paragraph describing impact and skills without bullet points.",
                  },
                },
                required: ["id", "includeByDefault", "tailoredBullets"],
              },
            },
            projectHighlights: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  tailoredSummary: { type: Type.STRING },
                },
                required: ["id", "tailoredSummary"],
              },
            },
            rankedEducationIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            matchNotes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: [
            "jobTitle",
            "company",
            "uniqueSummary",
            "keywords",
            "tailoredExperiences",
            "projectHighlights",
            "rankedEducationIds",
            "matchNotes",
          ],
        },
      },
    });

    const data = JSON.parse((response.text ?? "{}").trim());
    return {
      status: 200,
      body: {
        ...data,
        resolvedJobDescription: resolvedDescription,
      },
    };
  } catch (err) {
    if (isUrlValidationError(err)) {
      return { status: 400, body: { error: err.message } };
    }
    const { status, message } = formatErrorForClient(err);
    return { status, body: { error: message } };
  }
}
