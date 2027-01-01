"use client";

import { useMemo, useState } from "react";
import {
  FileSpreadsheet,
  Printer,
  Search,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { CATEGORIES, CATEGORY_STYLES, COMPETITIONS } from "@/lib/constants";
import { exportAllToExcel } from "@/lib/excel";
import { formatMarks } from "@/lib/ranking";
import type {
  Category,
  Competition,
  MeritGroup,
  Participant,
  RankedParticipant,
} from "@/lib/types";
import { RankBadge } from "./RankBadge";

interface MeritListTabProps {
  participants: Participant[];
  meritGroups: MeritGroup[];
  onPrintMeritReport: () => void;
  onPrintWinnerCertificate: (winner: RankedParticipant) => void;
  onBatchPrintGroup: (group: MeritGroup) => void;
}

export function MeritListTab({
  participants,
  meritGroups,
  onPrintMeritReport,
  onPrintWinnerCertificate,
  onBatchPrintGroup,
}: MeritListTabProps) {
  const [categoryFilter, setCategoryFilter] = useState<Category | "All">("All");
  const [competitionFilter, setCompetitionFilter] = useState<Competition | "All">("All");
  const [hideEmptyGroups, setHideEmptyGroups] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return meritGroups
      .filter((g) => {
        if (categoryFilter !== "All" && g.category !== categoryFilter) return false;
        if (competitionFilter !== "All" && g.competition !== competitionFilter)
          return false;
        if (hideEmptyGroups && g.winners.length === 0) return false;
        if (q) {
          const matchesGroup = g.title.toLowerCase().includes(q);
          const matchesWinner = g.winners.some((w) =>
            `${w.chestNumber} ${w.name} ${w.institution} ${w.unitNumber}`
              .toLowerCase()
              .includes(q)
          );
          if (!matchesGroup && !matchesWinner) return false;
        }
        return true;
      })
      .map((g) => {
        if (!q) return g;
        const matchesGroup = g.title.toLowerCase().includes(q);
        if (matchesGroup) return g;
        return {
          ...g,
          winners: g.winners.filter((w) =>
            `${w.chestNumber} ${w.name} ${w.institution} ${w.unitNumber}`
              .toLowerCase()
              .includes(q)
          ),
        };
      });
  }, [meritGroups, categoryFilter, competitionFilter, hideEmptyGroups, searchQuery]);

  const totalDisplayedWinners = filteredGroups.reduce(
    (sum, g) => sum + g.winners.length,
    0
  );

  return (
    <div className="space-y-5">
      {/* Header Control Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Automatic Merit List (Dense Ranking)
              </h2>
              <p className="text-xs text-slate-500">
                Calculated automatically from marks out of 100 · Ties share rank · Empty/0 marks ignored
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportAllToExcel(participants)}
              disabled={participants.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-40 transition"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export Excel
            </button>
            <button
              type="button"
              onClick={onPrintMeritReport}
              disabled={totalDisplayedWinners === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 shadow-sm transition"
            >
              <Printer className="h-4 w-4" />
              Print Merit List (Summary Report)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          <div className="relative lg:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chest number, winner, institution, unit, or group..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-8 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="lg:col-span-2">
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as Category | "All")
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <select
              value={competitionFilter}
              onChange={(e) =>
                setCompetitionFilter(e.target.value as Competition | "All")
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="All">All Competitions</option>
              {COMPETITIONS.map((comp) => (
                <option key={comp} value={comp}>
                  {comp}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2 flex items-center justify-end">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hideEmptyGroups}
                onChange={(e) => setHideEmptyGroups(e.target.checked)}
                className="rounded accent-indigo-600"
              />
              Hide pending groups
            </label>
          </div>
        </div>
      </div>

      {/* Info Banner about Dense Ranking */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-2.5 text-xs text-indigo-900">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
          Dense Ranking Active: If two cadets tie for highest mark, both receive{" "}
          <strong>First</strong> and the next unique mark receives{" "}
          <strong>Second</strong>.
        </span>
        <span className="font-semibold">
          Showing {filteredGroups.length} group{filteredGroups.length === 1 ? "" : "s"} ·{" "}
          {totalDisplayedWinners} merit winner{totalDisplayedWinners === 1 ? "" : "s"}
        </span>
      </div>

      {/* Groups */}
      {filteredGroups.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs">
          <Trophy className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-700">
            No merit winners match your current filters
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Enter marks greater than 0 in the Participants & Marks Entry tab to generate winners automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredGroups.map((group) => {
            const catStyle = CATEGORY_STYLES[group.category];
            const isChess =
              group.competition === "Mind Master Chess Competition";

            return (
              <div
                key={group.groupKey}
                className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden flex flex-col"
              >
                <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${catStyle.badge}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${catStyle.dot}`} />
                        {group.category}
                      </span>
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {isChess
                          ? "Mind Master Chess Competition"
                          : `Hobby Challenge · ${group.hobbyArea}`}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {group.marksEnteredCount} of {group.totalParticipants} marked ·{" "}
                      {group.winners.length} winner{group.winners.length === 1 ? "" : "s"}
                    </p>
                  </div>

                  {group.winners.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onBatchPrintGroup(group)}
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 transition"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Batch Print
                    </button>
                  )}
                </div>

                {group.winners.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No marks greater than 0 entered yet for this group.
                  </div>
                ) : (
                  <div className="overflow-x-auto flex-1">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-400 text-left">
                          <th className="py-2 pl-4 pr-2">Position</th>
                          <th className="py-2 px-2">Cadet</th>
                          <th className="py-2 px-2 text-right">Marks</th>
                          <th className="py-2 pl-2 pr-4 text-right">Certificate</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {group.winners.map((winner) => (
                          <tr key={winner.id} className="hover:bg-slate-50/70 transition">
                            <td className="py-2.5 pl-4 pr-2 align-middle">
                              <RankBadge
                                position={winner.position}
                                isTied={winner.isTied}
                                compact
                              />
                            </td>
                            <td className="py-2.5 px-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {winner.chestNumber && (
                                  <span className="inline-flex items-center rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                                    {winner.chestNumber}
                                  </span>
                                )}
                                <p className="font-semibold text-slate-900 leading-snug">
                                  {winner.name}
                                </p>
                              </div>
                              <p className="text-[11px] text-slate-500 leading-snug">
                                {winner.institution} ·{" "}
                                <span className="font-mono">{winner.unitNumber}</span>
                              </p>
                            </td>
                            <td className="py-2.5 px-2 text-right whitespace-nowrap">
                              <span className="font-bold text-slate-900">
                                {formatMarks(winner.marks)}
                              </span>
                            </td>
                            <td className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => onPrintWinnerCertificate(winner)}
                                className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 border border-indigo-200 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition"
                              >
                                <Printer className="h-3.5 w-3.5" />
                                Print Certificate
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
