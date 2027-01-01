"use client";

import { useMemo, useState } from "react";
import {
  Award,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Trophy,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  CATEGORIES,
  CATEGORY_STYLES,
  COMPETITIONS,
  HOBBY_AREAS,
  MAX_MARK,
  POSITION_STYLES,
} from "@/lib/constants";
import { downloadSampleCsv, downloadSampleExcel, exportAllToExcel } from "@/lib/excel";
import type {
  Category,
  Competition,
  HobbyArea,
  Participant,
  RankedParticipant,
} from "@/lib/types";
import { RankBadge } from "./RankBadge";

interface ParticipantsTabProps {
  participants: Participant[];
  rankedParticipants: RankedParticipant[];
  totalMeritWinners: number;
  marksEnteredCount: number;
  onAddClick: (defaultCategory: Category) => void;
  onEditClick: (participant: Participant) => void;
  onDeleteClick: (participant: Participant) => void;
  onInlineMarkChange: (participantId: string, nextMark: number | null) => void;
  onOpenImport: (defaultCategory: Category) => void;
  onPrintWinnerCertificate: (participant: RankedParticipant) => void;
}

export function ParticipantsTab({
  participants,
  rankedParticipants,
  totalMeritWinners,
  marksEnteredCount,
  onAddClick,
  onEditClick,
  onDeleteClick,
  onInlineMarkChange,
  onOpenImport,
  onPrintWinnerCertificate,
}: ParticipantsTabProps) {
  const [categoryFilter, setCategoryFilter] = useState<Category | "All">("All");
  const [competitionFilter, setCompetitionFilter] = useState<Competition | "All">("All");
  const [hobbyAreaFilter, setHobbyAreaFilter] = useState<HobbyArea | "All">("All");
  const [rankFilter, setRankFilter] = useState<"All" | "Winners" | "Pending">("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [invalidInputs, setInvalidInputs] = useState<Record<string, boolean>>({});
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [showSampleMenu, setShowSampleMenu] = useState(false);

  const categoryCounts = useMemo(() => {
    const counts: Record<Category | "All", number> = {
      All: participants.length,
      Buds: 0,
      Butterfly: 0,
      Flower: 0,
      Junior: 0,
      Mentor: 0,
    };
    for (const p of participants) {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    }
    return counts;
  }, [participants]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rankedParticipants.filter((p) => {
      if (categoryFilter !== "All" && p.category !== categoryFilter) return false;
      if (competitionFilter !== "All" && p.competition !== competitionFilter)
        return false;
      if (
        hobbyAreaFilter !== "All" &&
        competitionFilter !== "Mind Master Chess Competition"
      ) {
        if (p.hobbyArea !== hobbyAreaFilter) return false;
      }
      if (rankFilter === "Winners" && !p.position) return false;
      if (rankFilter === "Pending" && p.marks !== null) return false;
      if (q) {
        const hay = `${p.chestNumber} ${p.name} ${p.institution} ${p.unitNumber}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    rankedParticipants,
    categoryFilter,
    competitionFilter,
    hobbyAreaFilter,
    rankFilter,
    searchQuery,
  ]);

  const handleMarkInput = (id: string, raw: string) => {
    setDraftValues((prev) => ({ ...prev, [id]: raw }));
    const trimmed = raw.trim();
    if (trimmed === "") {
      setInvalidInputs((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      onInlineMarkChange(id, null);
      return;
    }

    const num = Number(trimmed);
    if (Number.isNaN(num) || num < 0 || num > MAX_MARK) {
      setInvalidInputs((prev) => ({ ...prev, [id]: true }));
      return;
    }

    setInvalidInputs((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    onInlineMarkChange(id, Math.round(num * 100) / 100);
  };

  const handleMarkBlur = (id: string, currentMark: number | null) => {
    if (!invalidInputs[id]) {
      setDraftValues((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      return;
    }
    // Revert visually on blur only if user left it invalid? Keep red indicator so user sees error clearly.
    if (currentMark === null && !draftValues[id]) {
      setInvalidInputs((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const completionPct =
    participants.length > 0
      ? Math.round((marksEnteredCount / participants.length) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 shrink-0">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Participants</p>
            <p className="text-2xl font-bold text-slate-900 leading-tight">
              {participants.length}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 shrink-0">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-500">Marks Entered</p>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl font-bold text-slate-900 leading-tight">
                {marksEnteredCount}
              </p>
              <span className="text-xs font-semibold text-emerald-700">
                {completionPct}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600 shrink-0">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Merit Winners</p>
            <p className="text-2xl font-bold text-slate-900 leading-tight">
              {totalMeritWinners}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 to-white p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-indigo-700">Scoring Scale</p>
            <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3 py-1 text-sm font-bold text-white shadow-xs">
              <Award className="h-4 w-4" />
              Max Mark: {MAX_MARK}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Auto Dense Ranking · 0 ignored
            </p>
          </div>
        </div>
      </div>

      {/* Main Card */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {/* Category Quick-Filter Pills + Primary Action Toolbar */}
        <div className="border-b border-slate-100 p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter("All");
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  categoryFilter === "All"
                    ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                All
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[11px] ${
                    categoryFilter === "All"
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {categoryCounts.All}
                </span>
              </button>

              {CATEGORIES.map((cat) => {
                const isActive = categoryFilter === cat;
                const styles = CATEGORY_STYLES[cat];
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategoryFilter(cat);
                      if (cat === "Mentor") {
                        setHobbyAreaFilter("All");
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      isActive
                        ? styles.activePill
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        isActive ? "bg-white" : styles.dot
                      }`}
                    />
                    {cat}
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[11px] ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {categoryCounts[cat]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowSampleMenu((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  Sample
                </button>
                {showSampleMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setShowSampleMenu(false)}
                    />
                    <div className="absolute right-0 mt-1.5 z-20 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                      <button
                        type="button"
                        onClick={() => {
                          downloadSampleExcel();
                          setShowSampleMenu(false);
                        }}
                        className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                        Sample Multi-Sheet (.xlsx)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          downloadSampleCsv();
                          setShowSampleMenu(false);
                        }}
                        className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-4 w-4 text-slate-500" />
                        Sample Sheet (.csv)
                      </button>
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => exportAllToExcel(participants)}
                disabled={participants.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-40 transition"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Export .xlsx
              </button>

              <button
                type="button"
                onClick={() =>
                  onOpenImport(categoryFilter === "All" ? "Buds" : categoryFilter)
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition"
              >
                <Upload className="h-3.5 w-3.5" />
                Import Excel/CSV
              </button>

              <button
                type="button"
                onClick={() =>
                  onAddClick(categoryFilter === "All" ? "Buds" : categoryFilter)
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-sm transition"
              >
                <Plus className="h-4 w-4" />
                Add Participant
              </button>
            </div>
          </div>

          {/* Search & Secondary Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
            <div className="relative lg:col-span-5">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chest number, cadet name, institution, or unit..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="lg:col-span-3">
              <select
                value={competitionFilter}
                onChange={(e) => {
                  const next = e.target.value as Competition | "All";
                  setCompetitionFilter(next);
                  if (next === "Mind Master Chess Competition") {
                    setHobbyAreaFilter("All");
                  }
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="All">All Competitions</option>
                {COMPETITIONS.map((comp) => (
                  <option key={comp} value={comp}>
                    {comp}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                value={hobbyAreaFilter}
                disabled={
                  competitionFilter === "Mind Master Chess Competition" ||
                  categoryFilter === "Mentor"
                }
                onChange={(e) =>
                  setHobbyAreaFilter(e.target.value as HobbyArea | "All")
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 disabled:bg-slate-50 disabled:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="All">All Hobby Areas</option>
                {HOBBY_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                value={rankFilter}
                onChange={(e) =>
                  setRankFilter(e.target.value as "All" | "Winners" | "Pending")
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="All">All Statuses</option>
                <option value="Winners">Winners Only (1st–3rd)</option>
                <option value="Pending">Marks Pending</option>
              </select>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 pl-4 pr-2 w-24">Chest No.</th>
                <th className="py-3 px-3">Cadet Name</th>
                <th className="py-3 px-3">Institution & Unit</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Competition / Hobby Area</th>
                <th className="py-3 px-3 w-36">
                  Marks <span className="text-indigo-600">(/ {MAX_MARK})</span>
                </th>
                <th className="py-3 px-3 w-36">Auto Rank</th>
                <th className="py-3 pl-2 pr-4 text-right w-28">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                participants.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-16 px-6 text-center">
                      <div className="mx-auto max-w-md flex flex-col items-center">
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 mb-4 border border-indigo-100">
                          <Users className="h-7 w-7" />
                        </div>
                        <h3 className="text-base font-bold text-slate-900">
                          Ready to get started — no participants yet
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1.5 leading-relaxed">
                          Import your Excel or CSV registration sheet (single or multi-sheet), or add cadets manually. You can also load demo records anytime from{" "}
                          <span className="font-semibold text-slate-700">Backup / Data</span>.
                        </p>
                        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenImport(categoryFilter === "All" ? "Buds" : categoryFilter)
                            }
                            className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 transition"
                          >
                            <Upload className="h-4 w-4" />
                            Import Excel/CSV
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onAddClick(categoryFilter === "All" ? "Buds" : categoryFilter)
                            }
                            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shadow-sm transition"
                          >
                            <Plus className="h-4 w-4" />
                            Add Participant
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  <tr>
                    <td colSpan={8} className="py-12 px-4 text-center">
                      <p className="text-sm font-medium text-slate-600">
                        No participants match the current filters.
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Add a participant, import an Excel/CSV sheet, or clear your filters.
                      </p>
                    </td>
                  </tr>
                )
              ) : (
                filtered.map((p) => {
                  const catStyle = CATEGORY_STYLES[p.category];
                  const isInvalid = Boolean(invalidInputs[p.id]);
                  const displayedValue =
                    draftValues[p.id] !== undefined
                      ? draftValues[p.id]
                      : p.marks === null || p.marks === undefined
                        ? ""
                        : String(p.marks);
                  const rowHighlight = p.position
                    ? POSITION_STYLES[p.position].rowBg
                    : "hover:bg-slate-50/80";

                  return (
                    <tr
                      key={p.id}
                      className={`transition-colors ${rowHighlight}`}
                    >
                      <td className="py-2.5 pl-4 pr-2 whitespace-nowrap">
                        {p.chestNumber ? (
                          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800">
                            {p.chestNumber}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-slate-900">{p.name}</p>
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="text-slate-700 text-xs sm:text-sm">
                          {p.institution}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500">
                          Unit: {p.unitNumber}
                        </p>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${catStyle.badge}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${catStyle.dot}`} />
                          {p.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        {p.competition === "Mind Master Chess Competition" ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">
                            Mind Master Chess
                          </span>
                        ) : (
                          <div>
                            <p className="text-xs font-semibold text-slate-800">
                              Hobby Challenge
                            </p>
                            <p className="text-[11px] text-indigo-700 font-medium">
                              {p.hobbyArea}
                            </p>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min={0}
                          max={MAX_MARK}
                          step="any"
                          value={displayedValue}
                          placeholder="—"
                          aria-label={`Marks out of 100 for ${p.name}`}
                          onChange={(e) => handleMarkInput(p.id, e.target.value)}
                          onBlur={() => handleMarkBlur(p.id, p.marks)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          className={`w-24 rounded-lg border px-2.5 py-1.5 text-sm font-semibold text-center transition focus:outline-none focus:ring-2 ${
                            isInvalid
                              ? "border-red-400 bg-red-50 text-red-700 focus:ring-red-500/20"
                              : "border-slate-300 bg-white text-slate-900 focus:border-indigo-500 focus:ring-indigo-500/20"
                          }`}
                        />
                        {isInvalid && (
                          <p className="text-[10px] font-semibold text-red-600 mt-0.5 text-center w-24">
                            Enter 0–{MAX_MARK}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <RankBadge position={p.position} isTied={p.isTied} compact />
                      </td>
                      <td className="py-2.5 pl-2 pr-4">
                        <div className="flex items-center justify-end gap-1">
                          {p.position && (
                            <button
                              type="button"
                              onClick={() => onPrintWinnerCertificate(p)}
                              title="Open in Certificate Print Studio"
                              className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50 transition"
                            >
                              <Printer className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditClick(p)}
                            title="Edit participant"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteClick(p)}
                            title="Delete participant"
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info bar */}
        <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Showing <strong className="text-slate-700">{filtered.length}</strong> of{" "}
            <strong className="text-slate-700">{participants.length}</strong> participants
          </span>
          <span>
            Tip: Type marks directly in the table — ranks update instantly using dense ranking (ties share position).
          </span>
        </div>
      </div>
    </div>
  );
}
