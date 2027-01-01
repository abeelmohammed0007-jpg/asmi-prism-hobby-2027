"use client";

import { Award, Medal, Trophy } from "lucide-react";
import { POSITION_STYLES } from "@/lib/constants";
import type { RankPosition } from "@/lib/types";

interface RankBadgeProps {
  position: RankPosition | null;
  isTied?: boolean;
  compact?: boolean;
}

export function RankBadge({ position, isTied = false, compact = false }: RankBadgeProps) {
  if (!position) {
    return (
      <span className="inline-flex items-center rounded-full border border-dashed border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-400">
        —
      </span>
    );
  }

  const style = POSITION_STYLES[position];
  const Icon = position === "First" ? Trophy : position === "Second" ? Medal : Award;

  return (
    <span className="inline-flex items-center gap-1">
      <span
        className={`inline-flex items-center gap-1 rounded-full border font-semibold whitespace-nowrap ${
          style.badge
        } ${compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"}`}
      >
        <Icon className={`${compact ? "h-3 w-3" : "h-3.5 w-3.5"} ${style.iconColor}`} />
        {position}
      </span>
      {isTied && (
        <span
          title="Dense ranking tie — shares position with another participant having the same mark"
          className="inline-flex items-center rounded-full bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700"
        >
          Tie
        </span>
      )}
    </span>
  );
}
