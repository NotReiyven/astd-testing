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
    <div className="animate-fade-in pb-8 max-w-4xl mx-auto flex flex-col h-full gap-6 font-sans select-none">
      <div className="bg-card border border-border rounded-[8px] p-4 md:p-5 shadow-sm flex items-start gap-4">
        <img
          src={FIRE_ZIO_AVATAR}
          className="w-12 h-12 rounded-[6px] border border-border object-cover shrink-0"
          alt="Fire Zio"
        />
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-foreground">
            Fire Zio
          </span>
          <p className="text-muted-foreground text-[13px] italic font-medium leading-relaxed">
            &ldquo;The Smart Parser uses this local dictionary to recognize your
            custom unit nicknames when you paste Discord trades. Saved
            abbreviations stay in your browser.&rdquo;
          </p>
        </div>
      </div>

      <div className="bg-card border-2 border-border game-chamfer p-5 md:p-6 shadow-sm">
        <div className="flex flex-col gap-1 mb-4 pb-2.5 border-b-2 border-border">
          <h3 className="text-sm font-black italic text-foreground uppercase tracking-wider">
            Add New Slang
          </h3>
          <p className="text-muted-foreground text-[12px]">
            Link a short nickname or abbreviation to an official unit.
          </p>
        </div>

        <div className="flex flex-col lg:flex-row gap-4 relative">
          <div className="flex-1 flex flex-col gap-2">
            <label
              htmlFor="custom-slang-key-input"
              className="text-[10.5px] font-black italic text-muted-foreground uppercase tracking-wider pl-1 cursor-pointer"
            >
              Your Custom Slang
            </label>
            <input
              id="custom-slang-key-input"
              name="custom_slang_key"
              value={newSlangKey}
              onChange={(e) => setNewSlangKey(e.target.value)}
              placeholder="e.g., 'fbg', 'flaw', 'udbz'…"
              className="w-full bg-input border-2 border-border game-chamfer-sm px-4 py-2.5 text-base md:text-sm text-foreground outline-none placeholder-muted-foreground focus:border-primary transition-colors shadow-inner"
            />
          </div>

          <div
            className="flex-1 flex flex-col gap-2 relative"
            ref={dropdownRef}
          >
            <label
              htmlFor="custom-slang-target-search"
              className="text-[10.5px] font-black italic text-muted-foreground uppercase tracking-wider pl-1 cursor-pointer"
            >
              Target Official Unit
            </label>
            <div
              className={`flex items-center bg-input game-chamfer-sm px-3 py-2.5 transition-colors border-2 shadow-inner ${
                isDropdownOpen
                  ? "border-primary"
                  : "border-border"
              }`}
            >
              <IconSearch className="w-4 h-4 text-muted-foreground mr-3 shrink-0" />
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
                placeholder="Search official database…"
                className="bg-transparent text-base md:text-sm text-foreground w-full outline-none placeholder-muted-foreground"
              />
              {newSlangTargetId && (
                <IconCheck className="w-4 h-4 text-[#23a559] ml-2 shrink-0" />
              )}
            </div>

            {isDropdownOpen && (
              <div className="absolute top-[105%] left-0 right-0 max-h-[300px] overflow-y-auto custom-scrollbar bg-card border-2 border-border game-chamfer-sm shadow-2xl z-50 flex flex-col p-2 gap-1">
                {filteredUnits.length === 0 ? (
                  <div className="p-4 text-center text-[13px] text-muted-foreground">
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
                        className="flex items-center gap-3 w-full p-2.5 hover:bg-popover game-chamfer-sm transition-colors text-left group focus-visible:outline-none cursor-pointer"
                      >
                        <div className="w-10 h-10 game-chamfer-sm bg-popover overflow-hidden shrink-0 flex items-center justify-center border-2 border-border">
                          {proxyUrl ? (
                            <img
                              src={proxyUrl}
                              alt={u.name}
                              className="w-full h-full object-cover"
                              onError={(e) => handleImageError(e, u.id)}
                            />
                          ) : (
                            <span
                              className="text-white font-bold text-[12px]"
                              style={getAvatarStyle(u.name)}
                            >
                              {getInitials(u.name)}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="text-base md:text-sm font-black italic uppercase text-foreground truncate group-hover:text-primary transition-colors">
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

          <div className="flex flex-col justify-end">
            <button
              type="button"
              onClick={handleAddSlang}
              className={`game-skew ${newSlangKey.trim() && newSlangTargetId ? "game-sheen" : ""} shrink-0 px-5 py-2.5 text-[12px] font-black italic uppercase tracking-wider border-2 transition-[filter,transform] focus-visible:outline-none ${
                newSlangKey.trim() && newSlangTargetId
                  ? "bg-[#23a559] hover:brightness-110 text-white border-white/25 active:scale-95 shadow-sm cursor-pointer"
                  : "bg-popover text-muted-foreground border-border cursor-not-allowed"
              }`}
              disabled={!newSlangKey.trim() || !newSlangTargetId}
            >
              <span className="game-unskew block">Save Link</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between border-b-2 border-border pb-2.5">
          <h3 className="text-sm font-black italic text-foreground uppercase tracking-wider">
            Your Dictionary
          </h3>
          <span className="game-skew text-[11px] font-black italic uppercase bg-popover border-2 border-border text-foreground px-3 py-0.5">
            <span className="game-unskew block">{savedEntries.length} Saved</span>
          </span>
        </div>

        {savedEntries.length === 0 ? (
          <div className="bg-card border-2 border-border game-chamfer p-10 flex flex-col items-center justify-center text-center opacity-75 shadow-inner">
            <GiOpenBook className="w-10 h-10 text-muted-foreground mb-3" />
            <p className="text-[15px] font-black italic uppercase text-foreground">
              Your dictionary is empty
            </p>
            <p className="text-[13px] text-muted-foreground mt-1 max-w-sm leading-relaxed">
              Add your most commonly used abbreviations above so the Calculator
              can parse your trades automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {savedEntries.map(([key, targetId]) => {
              const targetUnit = ALL_UNITS.find((u) => u.id === targetId);
              const targetName = targetUnit?.name || targetId;
              const proxyUrl = targetUnit
                ? getProxyImage(targetUnit.id, targetUnit.imageUrl)
                : null;

              return (
                <div
                  key={key}
                  className="flex items-center bg-card p-3 game-chamfer-sm border-2 border-border hover:border-primary transition-colors group"
                >
                  <div className="flex-1 flex items-center gap-3 overflow-hidden">
                    <div className="flex flex-col min-w-0 pr-2">
                      <span className="text-[10px] font-black italic text-muted-foreground uppercase tracking-widest mb-0.5">
                        Slang
                      </span>
                      <span className="text-base md:text-sm font-black italic text-foreground truncate">
                        &ldquo;{key}&rdquo;
                      </span>
                    </div>

                    <span className="text-muted-foreground text-[12px] font-bold">
                      →
                    </span>

                    <div className="flex items-center gap-2 min-w-0 flex-1 pl-1">
                      <div className="w-8 h-8 game-chamfer-sm bg-popover overflow-hidden shrink-0 border-2 border-border">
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
                      <span className="text-[13px] font-bold text-foreground truncate">
                        {targetName}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveSlang(key)}
                    className="text-muted-foreground hover:text-destructive p-2 md:p-1.5 transition-colors game-chamfer-sm border-2 border-transparent hover:border-destructive/40 hover:bg-destructive/10 shrink-0 ml-2 cursor-pointer"
                    title="Remove slang"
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
