"use client";

import { formatMarks } from "@/lib/ranking";
import type { MeritGroup } from "@/lib/types";

interface MeritReportPrintProps {
  groups: MeritGroup[];
  totalParticipants: number;
  marksEnteredCount: number;
  totalWinners: number;
}

export function MeritReportPrint({
  groups,
  totalParticipants,
  marksEnteredCount,
  totalWinners,
}: MeritReportPrintProps) {
  const populatedGroups = groups.filter((g) => g.winners.length > 0);
  const generatedDate = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="merit-report-print-root text-slate-900 bg-white">
      <div className="border-b-2 border-slate-900 pb-3 mb-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-600">
              Official Merit List — Summary Report
            </p>
            <h1 className="text-xl font-bold text-slate-950 mt-0.5">
              ASMI Prism Hobby Challenge – 2027
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Held on 02 January 2027 · Govt UP School, Thiruvannur, Kozhikode
            </p>
          </div>
          <div className="text-right text-[11px] text-slate-600 shrink-0">
            <p>
              Generated: <strong className="text-slate-900">{generatedDate}</strong>
            </p>
            <p className="mt-0.5">
              Participants: <strong className="text-slate-900">{totalParticipants}</strong> ·
              Marked: <strong className="text-slate-900">{marksEnteredCount}</strong> ·
              Winners: <strong className="text-slate-900">{totalWinners}</strong>
            </p>
            <p className="mt-0.5 font-medium text-slate-700">
              Dense Ranking · Max Mark: 100
            </p>
          </div>
        </div>
      </div>

      {populatedGroups.length === 0 ? (
        <p className="text-sm text-slate-500 py-8 text-center">
          No merit winners available yet. Enter marks (greater than 0) to generate the merit list.
        </p>
      ) : (
        <div className="space-y-4">
          {populatedGroups.map((group) => (
            <section
              key={group.groupKey}
              className="merit-report-group border border-slate-300 rounded-md overflow-hidden"
            >
              <div className="bg-slate-100 border-b border-slate-300 px-3 py-1.5 flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                  {group.competition === "Mind Master Chess Competition"
                    ? `${group.category} — Mind Master Chess Competition`
                    : `${group.category} — Hobby Challenge (${group.hobbyArea})`}
                </h2>
                <span className="text-[10px] font-medium text-slate-600">
                  {group.winners.length} winner{group.winners.length === 1 ? "" : "s"} ·{" "}
                  {group.marksEnteredCount}/{group.totalParticipants} marked
                </span>
              </div>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-700 border-b border-slate-200">
                    <th className="py-1.5 px-2.5 text-left font-semibold w-20">Position</th>
                    <th className="py-1.5 px-2.5 text-left font-semibold w-20">Chest No.</th>
                    <th className="py-1.5 px-2.5 text-left font-semibold">Name of the Cadet</th>
                    <th className="py-1.5 px-2.5 text-left font-semibold">Institution</th>
                    <th className="py-1.5 px-2.5 text-left font-semibold w-24">Unit No.</th>
                    <th className="py-1.5 px-2.5 text-right font-semibold w-24">Marks</th>
                  </tr>
                </thead>
                <tbody>
                  {group.winners.map((winner) => (
                    <tr
                      key={winner.id}
                      className="border-b last:border-b-0 border-slate-200"
                    >
                      <td className="py-1.5 px-2.5 font-bold text-slate-900">
                        {winner.position}
                        {winner.isTied ? " (T)" : ""}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono font-semibold text-slate-800 whitespace-nowrap">
                        {winner.chestNumber || "—"}
                      </td>
                      <td className="py-1.5 px-2.5 font-semibold text-slate-950">
                        {winner.name}
                      </td>
                      <td className="py-1.5 px-2.5 text-slate-700">
                        {winner.institution}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono text-slate-700">
                        {winner.unitNumber}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-semibold text-slate-900">
                        {formatMarks(winner.marks)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      )}

      <div className="mt-10 pt-4 border-t border-slate-300 grid grid-cols-3 gap-6 text-[11px] text-slate-600">
        <div>
          <div className="h-8 border-b border-dashed border-slate-400 mb-1" />
          <p className="font-medium text-slate-700">Prepared By</p>
        </div>
        <div>
          <div className="h-8 border-b border-dashed border-slate-400 mb-1" />
          <p className="font-medium text-slate-700">Convener / Coordinator</p>
        </div>
        <div>
          <div className="h-8 border-b border-dashed border-slate-400 mb-1" />
          <p className="font-medium text-slate-700">Principal / Chief Guest</p>
        </div>
      </div>
    </div>
  );
}
