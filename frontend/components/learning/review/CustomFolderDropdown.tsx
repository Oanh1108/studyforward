"use client";

import { useEffect, useState, useMemo, useRef } from "react";

// ==========================================
// CUSTOM FOLDER DROPDOWN (Khớp kiểu dáng Hình 2)
// ==========================================
export interface CustomFolderDropdownProps {
  value: string;
  onChange: (val: string) => void;
  availableFolders: { name: string; count: number; source: "custom" | "preset" }[];
  customFolders: { name: string; count: number; source: "custom" | "preset" }[];
  presetFolders: { name: string; count: number; source: "custom" | "preset" }[];
  accentColor?: "purple" | "blue";
  source?: "all" | "custom" | "preset";
  className?: string;
}

export function CustomFolderDropdown({
  value,
  onChange,
  availableFolders,
  customFolders,
  presetFolders,
  accentColor = "purple",
  source = "all",
  className = "",
}: CustomFolderDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const totalAllWords = useMemo(
    () => availableFolders.reduce((sum, f) => sum + f.count, 0),
    [availableFolders]
  );

  const currentLabel = useMemo(() => {
    if (value === "all") {
      if (source === "custom") return `📁 Tất cả từ cá nhân (${totalAllWords} từ)`;
      if (source === "preset") return `📚 Tất cả chủ đề TOEIC (${totalAllWords} từ)`;
      return `⚡ Toàn bộ từ vựng (${totalAllWords} từ)`;
    }
    const foundCustom = customFolders.find((f) => f.name === value);
    if (foundCustom) return `📁 ${foundCustom.name} (${foundCustom.count} từ)`;
    const foundPreset = presetFolders.find((f) => f.name === value);
    if (foundPreset) return `📚 ${foundPreset.name} (${foundPreset.count} từ)`;
    return `📁 ${value}`;
  }, [value, totalAllWords, source, customFolders, presetFolders]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    } else {
      setSearchQuery("");
    }
  }, [isOpen]);

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
  };

  const isPurple = accentColor === "purple";
  const borderActive = isPurple ? "border-purple-500" : "border-blue-500";
  const ringActive = isPurple ? "ring-2 ring-purple-400/20" : "ring-2 ring-blue-400/20";
  const textAccent = isPurple ? "text-purple-600 dark:text-purple-400" : "text-blue-600 dark:text-blue-400";
  const bgSelected = isPurple
    ? "bg-purple-500/12 text-purple-700 dark:text-purple-300 font-bold"
    : "bg-blue-500/12 text-blue-700 dark:text-blue-300 font-bold";
  const hoverItem = isPurple
    ? "hover:bg-purple-500/8 hover:text-purple-600 dark:hover:text-purple-400"
    : "hover:bg-blue-500/8 hover:text-blue-600 dark:hover:text-blue-400";

  // Filter folders by search query
  const filteredCustomFolders = useMemo(() => {
    if (!searchQuery.trim()) return customFolders;
    const q = searchQuery.toLowerCase().trim();
    return customFolders.filter((f) => f.name.toLowerCase().includes(q));
  }, [customFolders, searchQuery]);

  const filteredPresetFolders = useMemo(() => {
    if (!searchQuery.trim()) return presetFolders;
    const q = searchQuery.toLowerCase().trim();
    return presetFolders.filter((f) => f.name.toLowerCase().includes(q));
  }, [presetFolders, searchQuery]);

  return (
    <div ref={dropdownRef} className={`relative w-full ${className}`}>
      {/* Trigger: Nút bấm hiện đại, bo tròn tự nhiên */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        title={currentLabel}
        className={`w-full px-3.5 py-2.5 flex items-center justify-between text-xs sm:text-sm font-semibold bg-[var(--bg-card)] transition-all cursor-pointer select-none text-left rounded-xl border shadow-xs ${
          isOpen
            ? `${borderActive} ${ringActive}`
            : "hover:border-purple-400/70 dark:hover:border-purple-500/70"
        }`}
        style={{
          borderColor: isOpen ? undefined : "var(--border)",
          color: "var(--text-primary)",
        }}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className="truncate pr-2 font-bold" title={currentLabel}>{currentLabel}</span>
        <span className={`text-[11px] ${textAccent} transition-transform duration-200 shrink-0 font-bold ml-1.5`}>
          {isOpen ? "▲" : "▼"}
        </span>
      </button>

      {/* Dropdown panel: Rộng rãi, không cắt chữ, hỗ trợ tìm kiếm nhanh */}
      {isOpen && (
        <div
          className={`absolute left-0 sm:left-auto right-0 top-full mt-1.5 z-50 w-full sm:w-[460px] max-w-[95vw] bg-[var(--bg-card)] border rounded-2xl shadow-2xl overflow-hidden p-2 animate-in fade-in zoom-in-95 duration-150`}
          style={{
            background: "var(--bg-card)",
            borderColor: isPurple ? "rgba(168, 85, 247, 0.35)" : "rgba(59, 130, 246, 0.35)",
            boxShadow: "0 16px 36px -4px rgba(0, 0, 0, 0.22), 0 6px 16px -2px rgba(0, 0, 0, 0.1)",
          }}
        >
          {/* Ô tìm kiếm nhanh thư mục khi có nhiều thư mục */}
          {(customFolders.length + presetFolders.length > 2) && (
            <div className="p-1 mb-1.5 border-b border-[var(--border)]">
              <div className="relative">
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="🔍 Gõ tìm nhanh tên thư mục..."
                  className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl border bg-[var(--bg-subtle)] focus:outline-none focus:ring-2 focus:ring-purple-500/30 text-[var(--text-primary)]"
                  style={{ borderColor: "var(--border)" }}
                />
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] opacity-50">
                  🔍
                </span>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="max-h-72 overflow-y-auto space-y-1 scrollbar-thin">
            {/* 1. NÚT CHỌN: TẤT CẢ */}
            {!searchQuery && (
              <button
                type="button"
                onClick={() => handleSelect("all")}
                title={source === "custom" ? "Tất cả từ cá nhân" : source === "preset" ? "Tất cả chủ đề TOEIC" : "Toàn bộ từ vựng"}
                className={`w-full px-3 py-2 flex items-center justify-between text-xs sm:text-sm text-left rounded-xl transition-all cursor-pointer ${
                  value === "all" ? bgSelected : `text-[var(--text-primary)] ${hoverItem}`
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 pr-2">
                  <span className="text-base shrink-0">
                    {source === "preset" ? "📚" : source === "custom" ? "📁" : "⚡"}
                  </span>
                  <span className="font-bold">
                    {source === "custom"
                      ? "Tất cả từ cá nhân"
                      : source === "preset"
                      ? "Tất cả chủ đề TOEIC"
                      : "Toàn bộ từ vựng"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 ml-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)]">
                    {totalAllWords} từ
                  </span>
                  {value === "all" && <span className={`text-xs font-black ${textAccent}`}>✓</span>}
                </div>
              </button>
            )}

            {/* 2. NHÓM: THƯ MỤC CÁ NHÂN */}
            {filteredCustomFolders.length > 0 && (
              <div className="pt-1">
                <div className="px-3 py-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] select-none">
                  <span>Thư mục cá nhân ({filteredCustomFolders.length})</span>
                  <span>{filteredCustomFolders.reduce((s, c) => s + c.count, 0)} từ</span>
                </div>

                <div className="space-y-0.5 mt-0.5">
                  {filteredCustomFolders.map((f) => {
                    const isSelected = value === f.name;
                    return (
                      <button
                        key={f.name}
                        type="button"
                        onClick={() => handleSelect(f.name)}
                        title={f.name}
                        className={`w-full px-3 py-2 flex items-start justify-between text-xs sm:text-sm text-left rounded-xl transition-all cursor-pointer group ${
                          isSelected ? bgSelected : `text-[var(--text-primary)] ${hoverItem}`
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0 pr-2 flex-1">
                          <span className="text-base shrink-0 mt-0.5">📁</span>
                          <span
                            className={`break-words leading-snug ${
                              isSelected ? "font-bold text-purple-700 dark:text-purple-300" : "font-medium"
                            }`}
                          >
                            {f.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 ml-2 self-center">
                          <span className="text-[11px] font-semibold opacity-75 whitespace-nowrap bg-[var(--bg-muted)] px-2 py-0.5 rounded-full">
                            {f.count} từ
                          </span>
                          {isSelected && <span className={`text-xs font-black ${textAccent}`}>✓</span>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 3. NHÓM: CHỦ ĐỀ BÀI HỌC TOEIC */}
            {filteredPresetFolders.length > 0 && (
              <div className="pt-2 mt-1 border-t border-[var(--border)]">
                <div className="px-3 py-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] select-none">
                  <span>Chủ đề TOEIC ({filteredPresetFolders.length})</span>
                  <span>{filteredPresetFolders.reduce((s, c) => s + c.count, 0)} từ</span>
                </div>

                <div className="space-y-0.5 mt-0.5">
                  {filteredPresetFolders.map((f) => {
                    const isSelected = value === f.name;
                    return (
                      <button
                        key={f.name}
                        type="button"
                        onClick={() => handleSelect(f.name)}
                        title={f.name}
                        className={`w-full px-3 py-2 flex items-start justify-between text-xs sm:text-sm text-left rounded-xl transition-all cursor-pointer group ${
                          isSelected ? bgSelected : `text-[var(--text-primary)] ${hoverItem}`
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0 pr-2 flex-1">
                          <span className="text-base shrink-0 mt-0.5">📚</span>
                          <span
                            className={`break-words leading-snug ${
                              isSelected ? "font-bold text-purple-700 dark:text-purple-300" : "font-medium"
                            }`}
                          >
                            {f.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 ml-2 self-center">
                          <span className="text-[11px] font-semibold opacity-75 whitespace-nowrap bg-[var(--bg-muted)] px-2 py-0.5 rounded-full">
                            {f.count} từ
                          </span>
                          {isSelected && <span className={`text-xs font-black ${textAccent}`}>✓</span>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Không tìm thấy kết quả */}
            {searchQuery && filteredCustomFolders.length === 0 && filteredPresetFolders.length === 0 && (
              <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                Không tìm thấy thư mục nào chứa &quot;<span className="font-bold">{searchQuery}</span>&quot;
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
