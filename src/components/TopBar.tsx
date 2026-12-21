import { Download } from "lucide-react";

export type AppTab = "studio" | "profile" | "saved";

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onExportPdf: () => void;
  savedCount: number;
}

export function TopBar({
  activeTab,
  onSelectTab,
  onExportPdf,
  savedCount,
}: TopBarProps) {
  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: "studio", label: "Tailor Studio" },
    { id: "profile", label: "My Profile" },
    {
      id: "saved",
      label: savedCount > 0 ? `Saved (${savedCount})` : "Saved Resumes",
    },
  ];

  return (
    <header className="no-print sticky top-0 z-30 bg-[#FAF3DD]/95 backdrop-blur-sm border-b border-[#C8D5B9]">
      <div className="max-w-[1440px] mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onSelectTab("studio")}
          className="font-display text-2xl font-semibold tracking-tight text-[#222630] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#68B0AB]"
        >
          Civify
        </button>

        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-6 sm:gap-8 overflow-x-auto"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`py-2 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#68B0AB] ${
                  isActive
                    ? "border-[#68B0AB] text-[#222630]"
                    : "border-transparent text-[#696D7D] hover:text-[#222630] hover:border-[#8FC0A9]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onExportPdf}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-[#68B0AB] text-[#1A2426] hover:bg-[#579F9A] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E6662]"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export ATS PDF</span>
          </button>
        </div>
      </div>
    </header>
  );
}
