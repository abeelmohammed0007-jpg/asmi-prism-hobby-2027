import type {
  Category,
  CertificateTemplates,
  Competition,
  HobbyArea,
  PositionLabelStyle,
  PrintCalibration,
  RankPosition,
} from "./types";

export const APP_TITLE = "ASMI Prism Hobby Challenge – 2027";
export const MAX_MARK = 100;

export const CATEGORIES: readonly Category[] = [
  "Buds",
  "Butterfly",
  "Flower",
  "Junior",
  "Mentor",
] as const;

export const COMPETITIONS: readonly Competition[] = [
  "Hobby Challenge",
  "Mind Master Chess Competition",
] as const;

export const HOBBY_AREAS: readonly HobbyArea[] = [
  "Collection",
  "Creative Arts",
  "Nature Related",
  "Life Skill",
] as const;

export const POSITIONS: readonly RankPosition[] = [
  "First",
  "Second",
  "Third",
] as const;

export const CATEGORY_STYLES: Record<
  Category,
  { badge: string; dot: string; activePill: string; border: string }
> = {
  Buds: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
    activePill: "bg-emerald-600 text-white border-emerald-600 shadow-sm",
    border: "border-emerald-200",
  },
  Butterfly: {
    badge: "bg-sky-50 text-sky-700 border-sky-200",
    dot: "bg-sky-500",
    activePill: "bg-sky-600 text-white border-sky-600 shadow-sm",
    border: "border-sky-200",
  },
  Flower: {
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-500",
    activePill: "bg-rose-600 text-white border-rose-600 shadow-sm",
    border: "border-rose-200",
  },
  Junior: {
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
    dot: "bg-indigo-500",
    activePill: "bg-indigo-600 text-white border-indigo-600 shadow-sm",
    border: "border-indigo-200",
  },
  Mentor: {
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
    activePill: "bg-amber-600 text-white border-amber-600 shadow-sm",
    border: "border-amber-200",
  },
};

export const POSITION_STYLES: Record<
  RankPosition,
  { badge: string; iconColor: string; rowBg: string; label: string }
> = {
  First: {
    badge:
      "bg-gradient-to-r from-amber-100 to-yellow-100 text-amber-900 border-amber-300",
    iconColor: "text-amber-600",
    rowBg: "bg-amber-50/40",
    label: "1st · First",
  },
  Second: {
    badge:
      "bg-gradient-to-r from-slate-100 to-zinc-100 text-slate-800 border-slate-300",
    iconColor: "text-slate-500",
    rowBg: "bg-slate-50/60",
    label: "2nd · Second",
  },
  Third: {
    badge:
      "bg-gradient-to-r from-orange-100 to-amber-50 text-orange-900 border-orange-300",
    iconColor: "text-orange-600",
    rowBg: "bg-orange-50/30",
    label: "3rd · Third",
  },
};

export const CALIBRATION_VERSION = 2;

export const DEFAULT_CALIBRATION: PrintCalibration = {
  calibrationVersion: CALIBRATION_VERSION,
  topOffsetMm: 56,
  leftOffsetMm: 44,
  widthMm: 200,
  fontSizeScale: 100,
  lineHeight: 1.45,
  textAlign: "center",
  fontFamily: "neulis",
  positionLabelStyle: "place",
  uppercaseFullText: false,
  guideOpacity: 45,
};

/**
 * Ensures outdated saved calibration (calibrationVersion < 2) automatically
 * upgrades to the compact default geometry while preserving font/style choices.
 */
export function migrateCalibration(raw: unknown): PrintCalibration {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_CALIBRATION };
  }
  const obj = raw as Partial<PrintCalibration>;
  const version = Number(obj.calibrationVersion ?? 1);
  if (Number.isNaN(version) || version < CALIBRATION_VERSION) {
    return {
      ...DEFAULT_CALIBRATION,
      fontFamily: obj.fontFamily ?? DEFAULT_CALIBRATION.fontFamily,
      textAlign: obj.textAlign ?? DEFAULT_CALIBRATION.textAlign,
      positionLabelStyle:
        obj.positionLabelStyle ?? DEFAULT_CALIBRATION.positionLabelStyle,
      uppercaseFullText:
        obj.uppercaseFullText ?? DEFAULT_CALIBRATION.uppercaseFullText,
      guideOpacity: obj.guideOpacity ?? DEFAULT_CALIBRATION.guideOpacity,
      fontSizeScale: obj.fontSizeScale ?? DEFAULT_CALIBRATION.fontSizeScale,
      // Force compact balanced geometry for pre-printed A4 stationery
      topOffsetMm: DEFAULT_CALIBRATION.topOffsetMm,
      leftOffsetMm: DEFAULT_CALIBRATION.leftOffsetMm,
      widthMm: DEFAULT_CALIBRATION.widthMm,
      lineHeight: DEFAULT_CALIBRATION.lineHeight,
      calibrationVersion: CALIBRATION_VERSION,
    };
  }
  return {
    ...DEFAULT_CALIBRATION,
    ...obj,
    calibrationVersion: CALIBRATION_VERSION,
  };
}

export function isHobbyAllowedForCategory(category: Category): boolean {
  return category !== "Mentor";
}

export function normalizeCompetitionForCategory(
  category: Category,
  competition: Competition
): Competition {
  if (category === "Mentor") {
    return "Mind Master Chess Competition";
  }
  return competition;
}

export function formatPositionForCertificate(
  position: RankPosition,
  style: PositionLabelStyle
): string {
  switch (style) {
    case "place":
      return `${position} Place`;
    case "prize":
      return `${position} Prize`;
    case "position":
      return `${position} Position`;
    case "plain":
    default:
      return position;
  }
}

export const DEFAULT_CERTIFICATE_TEMPLATES: CertificateTemplates = {
  hobby:
    "This is to proudly certify that **{NAME}** of **{INSTITUTION}** Prism Unit **{UNIT}** has secured **{POSITION}** in the **{HOBBY_AREA}** under the **{CATEGORY}** category in the **PRISM CADET HOBBY CHALLENGE**, held on **02 JANUARY 2027** at Govt UP School, Thiruvannur, Kozhikode. This achievement reflects the cadet's creativity, dedication, enthusiasm and commitment to nurturing personal talents and exploring new horizons.\nWe congratulate the cadet and wish continued success in the journey of learning and discovery.",
  chess:
    "This is to proudly certify that **{NAME}** of **{INSTITUTION}** Prism Unit **{UNIT}** has secured **{POSITION}** in the **CHESS TOURNAMENT** for Cadets under the **{CATEGORY}** category, held on **02 JANUARY 2027** at Govt UP School, Thiruvannur, Kozhikode, as part of **PRISM CADET HOBBY CHALLENGE 2027**. This achievement reflects the cadet's creativity, dedication, enthusiasm and commitment to nurturing personal talents and exploring new horizons.\nWe congratulate the cadet and wish continued success in the journey of learning and discovery.",
};

/**
 * Upgrades any saved Chess template where "Chess Tournament" is not yet
 * wrapped as "**CHESS TOURNAMENT**" so it renders bold in royal blue (#233793).
 */
export function upgradeChessTemplateHighlight(chessText: string): string {
  return chessText.replace(
    /(?<!\*\*)Chess Tournament(?!\*\*)/gi,
    "**CHESS TOURNAMENT**"
  );
}

export function migrateTemplates(raw: unknown): CertificateTemplates {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_CERTIFICATE_TEMPLATES };
  }
  const obj = raw as Record<string, unknown>;
  const hobby =
    typeof obj.hobby === "string"
      ? obj.hobby
      : DEFAULT_CERTIFICATE_TEMPLATES.hobby;
  const chessRaw =
    typeof obj.chess === "string"
      ? obj.chess
      : DEFAULT_CERTIFICATE_TEMPLATES.chess;
  return {
    hobby,
    chess: upgradeChessTemplateHighlight(chessRaw),
  };
}

export const CERTIFICATE_PLACEHOLDERS = [
  "{NAME}",
  "{INSTITUTION}",
  "{UNIT}",
  "{POSITION}",
  "{HOBBY_AREA}",
  "{CATEGORY}",
] as const;

export const STORAGE_KEYS = {
  participants: "asmi_prism_2027_participants_v1",
  calibration: "asmi_prism_2027_calibration_v1",
  templates: "asmi_prism_2027_templates_v2",
  guideImage: "asmi_prism_2027_guide_image_v1",
  initialized: "asmi_prism_2027_initialized_v1",
} as const;
