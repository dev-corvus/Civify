import { Loader2, LogIn } from "lucide-react";

interface LoginViewProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  errorMessage: string | null;
}

export function LoginView({
  onSignIn,
  isSigningIn,
  errorMessage,
}: LoginViewProps) {
  return (
    <div className="min-h-screen bg-[#FAF3DD] text-[#222630] flex flex-col">
      <header className="max-w-[1440px] w-full mx-auto px-6 lg:px-8 h-16 flex items-center justify-between border-b border-[#C8D5B9]">
        <span className="font-display text-2xl font-semibold tracking-tight text-[#222630]">
          Civify
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-lg w-full rounded-2xl border border-[#C8D5B9] bg-white/90 p-8 sm:p-10 space-y-6">
          <div className="space-y-2.5">
            <h1 className="font-display text-3xl font-semibold text-[#222630] tracking-tight text-balance">
              Sign in to tailor your resumes
            </h1>
            <p className="text-sm text-[#4A4F5E] leading-relaxed">
              Connect your Google account to save your master profile, linked projects, course hours, certifications, and tailored one-page resumes in the cloud.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 rounded-lg border border-red-300 bg-red-50 text-xs font-medium text-red-900"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="button"
            disabled={isSigningIn}
            onClick={onSignIn}
            className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold rounded-lg bg-[#68B0AB] text-[#1A2426] hover:bg-[#579F9A] disabled:opacity-60 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E6662]"
          >
            {isSigningIn ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>Sign in with Google</span>
              </>
            )}
          </button>

          <p className="text-xs text-[#696D7D] leading-relaxed border-t border-[#C8D5B9]/70 pt-4">
            Your profile and saved resumes remain private to your account. Your initial profile is pre-loaded with your CV data.
          </p>
        </div>
      </main>
    </div>
  );
}
