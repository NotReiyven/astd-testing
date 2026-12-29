import { useState, useMemo, useEffect, useRef } from "react";
import { GiOpenBook } from "react-icons/gi";
import { useUnits } from "../../../context/UnitContext";
import {
  getSlangCache,
  learnSlang,
  removeSlang,
} from "../TradeAnalyzer/smartParser";
import {
  getProxyImage,
  getUnitAssetUrl,
  handleImageError,
} from "../../../data";
import { getAvatarStyle, getInitials } from "../TradeAnalyzer/summaryUtils";
import { BrandLogo } from "../shared/BrandLogo";

const SLANG_CHAOS = [
  "md:-rotate-[0.6deg]",
  "md:rotate-[0.5deg]",
  "md:-rotate-[0.35deg]",
  "md:rotate-[0.65deg]",
];

const FIRE_ZIO_AVATAR = getUnitAssetUrl("firezio") || "";

const IconSearch = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="7" cy="7" r="4.5" />
    <path d="M10.5 10.5L14 14" />
  </svg>
);

const IconCheck = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3.5 8.5L6.5 11.5L12.5 4.5" />
  </svg>
);

const IconTrash = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M2.5 4.5H13.5M6 4.5V3C6 2.45 6.45 2 7 2H9C9.55 2 10 2.45 10 3V4.5M4 4.5L4.7 13C4.75 13.55 5.2 14 5.75 14H10.25C10.8 14 11.25 13.55 11.3 13L12 4.5" />
  </svg>
);

export function DictionaryTab() {
  const { units: ALL_UNITS } = useUnits();

  const [slangDict, setSlangDict] = useState<Record<string, string>>({});
  const [newSlangKey, setNewSlangKey] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [newSlangTargetId, setNewSlangTargetId] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSlangDict(getSlangCache());
    const handleSync = () => setSlangDict(getSlangCache());
    window.addEventListener("slang-cache-updated", handleSync);
    return () => window.removeEventListener("slang-cache-updated", handleSync);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, []);

  const filteredUnits = useMemo(() => {
    if (!searchQuery.trim()) return ALL_UNITS.slice(0, 50);
    const q = searchQuery.toLowerCase().trim();
    return ALL_UNITS.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        (u.subtitle && u.subtitle.toLowerCase().includes(q)) ||
        (u.aliases && u.aliases.some((a) => a.toLowerCase().includes(q)))
    ).slice(0, 50);
  }, [searchQuery, ALL_UNITS]);

  const handleAddSlang = () => {
    if (!newSlangKey.trim() || !newSlangTargetId) return;
    learnSlang(newSlangKey, newSlangTargetId);
    setSlangDict(getSlangCache());
    setNewSlangKey("");
    setNewSlangTargetId("");
    setSearchQuery("");
  };

  const handleRemoveSlang = (key: string) => {
    removeSlang(key);
    setSlangDict(getSlangCache());
  };

  const savedEntries = Object.entries(slangDict);

  return (
    <div className="animate-fade-in pb-10 max-w-4xl mx-auto flex flex-col h-full gap-5 sm:gap-6 font-sans select-none">
      <div className="relative bg-card border border-border-strong p-cut-sm p-4 sm:p-5 p-zine-hover md:-rotate-[0.35deg] flex items-start gap-3.5 sm:gap-4 overflow-hidden">
        <BrandLogo className="pointer-events-none absolute -right-8 -bottom-10 w-36 h-36 text-foreground/[0.035] -rotate-[12deg]" />
        <div className="relative shrink-0 -rotate-[2.5deg]">
          <span
            aria-hidden="true"
            className="absolute inset-0 translate-x-[2px] translate-y-[2px] bg-foreground/20 border border-foreground/30 rounded-[2px]"
          />
          <img
            src={FIRE_ZIO_AVATAR}
            className="relative z-10 w-12 h-12 rounded-[2px] border border-border-strong object-cover bg-muted"
            alt="Fire Zio"
          />
        </div>
        <div className="relative z-10 flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rotate-45 bg-foreground shrink-0" />
            <span className="text-[11px] font-black uppercase tracking-widest text-foreground">
              Fire Zio
            </span>
          </div>
          <p className="text-muted-foreground text-[13px] italic font-medium leading-relaxed">
            &ldquo;The Smart Parser uses this dictionary to recognize your
            custom unit nicknames when you paste Discord trades. Saved
            abbreviations sync to your account when signed in, or stay in your
            browser as a guest.&rdquo;
          </p>
        </div>
      </div>

      <div className="relative bg-card border border-border-strong p-hard-shadow overflow-visible md:rotate-[0.25deg]">
        <div className="relative overflow-hidden bg-background p-halftone px-4 sm:px-6 py-4 border-b border-border-strong flex items-center justify-between gap-3">
          <div className="relative z-10 flex flex-col gap-0.5">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
              Academy / Custom Slang
            </span>
            <h3 className="text-lg sm:text-xl font-black italic text-foreground uppercase tracking-tight leading-none">
              Add New Slang
            </h3>
          </div>
          <span
            aria-hidden="true"
            className="hidden sm:block absolute right-4 -bottom-4 text-[60px] font-black italic leading-none p-ghost-num opacity-45"
          >
            {String(savedEntries.length).padStart(2, "0")}
          </span>
        </div>

        {/* Corner registration ticks matching editorial panels */}
        <span aria-hidden="true" className="pointer-events-none absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-foreground/70" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-foreground/70" />

        <div className="p-4 sm:p-6">
          <p className="text-muted-foreground text-[12.5px] mb-4">
            Link a short nickname or abbreviation to an official unit.
          </p>

          <div className="flex flex-col lg:flex-row gap-4 relative">
            <div className="flex-1 flex flex-col gap-1.5">
              <label
                htmlFor="custom-slang-key-input"
                className="text-[10px] font-black text-muted-foreground uppercase tracking-widest cursor-pointer"
              >
                Your Custom Slang
              </label>
              <input
                id="custom-slang-key-input"
                name="custom_slang_key"
                value={newSlangKey}
                onChange={(e) => setNewSlangKey(e.target.value)}
                placeholder="e.g., 'fbg', 'flaw', 'udbz'..."
                className="w-full bg-input border border-border-strong rounded-[2px] px-3.5 py-2.5 text-base md:text-sm text-foreground outline-none placeholder-muted-foreground focus:border-foreground transition-colors"
              />
            </div>

            <div
              className="flex-1 flex flex-col gap-1.5 relative"
              ref={dropdownRef}
            >
              <label
                htmlFor="custom-slang-target-search"
                className="text-[10px] font-black text-muted-foreground uppercase tracking-widest cursor-pointer"
              >
                Target Official Unit
              </label>
              <div
                className={`flex items-center bg-input rounded-[2px] px-3 py-2.5 transition-colors border ${
                  isDropdownOpen
                    ? "border-foreground"
                    : "border-border-strong"
                }`}
              >
                <IconSearch className="w-4 h-4 text-muted-foreground mr-2.5 shrink-0" />
                <input
                  id="custom-slang-target-search"
                  name="custom_slang_target"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsDropdownOpen(true);
                    if (newSlangTargetId) setNewSlangTargetId("");
                  }}
                  onFocus={() => setIsDropdownOpen(true)}
                  placeholder="Search official database..."
                  className="bg-transparent text-base md:text-sm text-foreground w-full outline-none placeholder-muted-foreground"
                />
                {newSlangTargetId && (
                  <IconCheck className="w-4 h-4 text-emerald-500 ml-2 shrink-0" />
                )}
              </div>

              {isDropdownOpen && (
                <div className="absolute top-[105%] left-0 right-0 max-h-[300px] overflow-y-auto custom-scrollbar bg-card border border-border-strong p-cut-sm p-hard-shadow-strong z-50 flex flex-col p-1.5 gap-1">
                  {filteredUnits.length === 0 ? (
                    <div className="p-4 text-center text-[12.5px] text-muted-foreground">
                      No units found matching that search.
                    </div>
                  ) : (
                    filteredUnits.map((u) => {
                      const proxyUrl = getProxyImage(u.id, u.imageUrl);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setNewSlangTargetId(u.id);
                            setSearchQuery(u.name);
                            setIsDropdownOpen(false);
                          }}
                          className="flex items-center gap-3 w-full p-2 hover:bg-popover rounded-[2px] border border-transparent hover:border-border-strong transition-colors text-left group focus-visible:outline-none cursor-pointer"
                        >
                          <div className="w-9 h-9 rounded-[2px] bg-popover overflow-hidden shrink-0 flex items-center justify-center border border-border-strong">
                            {proxyUrl ? (
                              <img
                                src={proxyUrl}
                                alt={u.name}
                                className="w-full h-full object-cover"
                                onError={(e) => handleImageError(e, u.id)}
                              />
                            ) : (
                              <span
                                className="text-white font-bold text-[11px]"
                                style={getAvatarStyle(u.name)}
                              >
                                {getInitials(u.name)}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-col min-w-0 flex-1">
                            <span className="text-sm font-black italic uppercase text-foreground truncate">
                              {u.name}
                            </span>
                            {u.subtitle && (
                              <span className="text-[11px] font-medium text-muted-foreground truncate">
                                {u.subtitle}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col justify-end px-1">
              <button
                type="button"
                onClick={handleAddSlang}
                className={`p-skew p-hard-press shrink-0 px-5 py-2.5 text-[11.5px] font-black uppercase tracking-wider border focus-visible:outline-none ${
                  newSlangKey.trim() && newSlangTargetId
                    ? "bg-foreground text-background border-foreground p-hard-shadow-sm cursor-pointer"
                    : "bg-popover text-muted-foreground border-border cursor-not-allowed"
                }`}
                disabled={!newSlangKey.trim() || !newSlangTargetId}
              >
                <span className="p-unskew block">Save Link</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between border-b border-border-strong pb-2.5 px-1">
          <h3 className="text-[13px] font-black text-foreground uppercase tracking-widest">
            Your Dictionary
          </h3>
          <span className="p-skew text-[10.5px] font-mono font-bold uppercase bg-card border border-border-strong text-foreground px-3 py-0.5">
            <span className="p-unskew block">{savedEntries.length} Saved</span>
          </span>
        </div>

        {savedEntries.length === 0 ? (
          <div className="relative bg-card border border-border-strong p-cut-sm p-10 flex flex-col items-center justify-center text-center p-hard-shadow-sm overflow-hidden">
            <BrandLogo className="pointer-events-none absolute -right-8 -bottom-10 w-44 h-44 text-foreground/[0.04] -rotate-[12deg]" />
            <GiOpenBook className="relative z-10 w-9 h-9 text-muted-foreground mb-3" />
            <p className="relative z-10 text-[14px] font-black italic uppercase text-foreground">
              Your dictionary is empty
            </p>
            <p className="relative z-10 text-[12.5px] text-muted-foreground mt-1 max-w-sm leading-relaxed">
              Add your most commonly used abbreviations above so the Calculator
              can parse your trades automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {savedEntries.map(([key, targetId], idx) => {
              const targetUnit = ALL_UNITS.find((u) => u.id === targetId);
              const targetName = targetUnit?.name || targetId;
              const proxyUrl = targetUnit
                ? getProxyImage(targetUnit.id, targetUnit.imageUrl)
                : null;

              return (
                <div
                  key={key}
                  className={`flex items-center bg-card p-3 p-cut-sm border border-border-strong p-zine-hover group ${
                    SLANG_CHAOS[idx % SLANG_CHAOS.length]
                  }`}
                >
                  <div className="flex-1 flex items-center gap-2.5 overflow-hidden min-w-0">
                    <div className="flex flex-col min-w-0 pr-1 max-w-[44%]">
                      <span className="font-mono text-[9.5px] font-bold text-muted-foreground uppercase tracking-widest mb-0.5">
                        Slang
                      </span>
                      <span className="text-sm font-black italic text-foreground truncate">
                        &ldquo;{key}&rdquo;
                      </span>
                    </div>

                    <span className="text-muted-foreground text-[12px] font-mono shrink-0">
                      →
                    </span>

                    <div className="flex items-center gap-2 min-w-0 flex-1 pl-0.5">
                      <div className="w-8 h-8 rounded-[2px] bg-popover overflow-hidden shrink-0 border border-border-strong">
                        {proxyUrl ? (
                          <img
                            src={proxyUrl}
                            alt={targetName}
                            className="w-full h-full object-cover"
                            onError={(e) => handleImageError(e, targetId)}
                          />
                        ) : (
                          <span
                            className="w-full h-full flex items-center justify-center text-white font-bold text-[9px]"
                            style={getAvatarStyle(targetName)}
                          >
                            {getInitials(targetName)}
                          </span>
                        )}
                      </div>
                      <span className="text-[12.5px] font-bold text-foreground truncate">
                        {targetName}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveSlang(key)}
                    className="text-muted-foreground hover:text-[#f87171] p-2 md:p-1.5 transition-colors rounded-[2px] border border-transparent hover:border-[#b91c1c]/60 hover:bg-[#b91c1c]/15 shrink-0 ml-2 cursor-pointer"
                    title="Remove slang"
                    aria-label={`Remove slang ${key}`}
                  >
                    <IconTrash className="w-4 h-4 md:w-3.5 md:h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
