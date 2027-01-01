import {
  DEFAULT_CALIBRATION,
  DEFAULT_CERTIFICATE_TEMPLATES,
  STORAGE_KEYS,
  normalizeCompetitionForCategory,
} from "./constants";
import type {
  AppBackupData,
  CertificateTemplates,
  Participant,
  PrintCalibration,
} from "./types";

export function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `p_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function loadParticipants(): Participant[] | null {
  if (typeof window === "undefined") return null;
  try {
    const initialized = window.localStorage.getItem(STORAGE_KEYS.initialized);
    const raw = window.localStorage.getItem(STORAGE_KEYS.participants);
    if (!raw) {
      return initialized ? [] : null;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => {
      const comp = normalizeCompetitionForCategory(
        item.category,
        item.competition
      );
      return {
        id: String(item.id || createId()),
        chestNumber: String(item.chestNumber || "").trim(),
        name: String(item.name || ""),
        institution: String(item.institution || ""),
        unitNumber: String(item.unitNumber || ""),
        category: item.category,
        competition: comp,
        hobbyArea: comp === "Mind Master Chess Competition" ? "" : item.hobbyArea || "",
        marks:
          item.marks === null || item.marks === undefined || item.marks === ""
            ? null
            : Number(item.marks),
        createdAt: Number(item.createdAt || Date.now()),
        updatedAt: Number(item.updatedAt || Date.now()),
      };
    });
  } catch {
    return [];
  }
}

export function saveParticipants(participants: Participant[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.initialized, "1");
    window.localStorage.setItem(
      STORAGE_KEYS.participants,
      JSON.stringify(participants)
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadCalibration(): PrintCalibration {
  if (typeof window === "undefined") return { ...DEFAULT_CALIBRATION };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.calibration);
    if (!raw) return { ...DEFAULT_CALIBRATION };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_CALIBRATION,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_CALIBRATION };
  }
}

export function saveCalibration(calibration: PrintCalibration): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.calibration,
      JSON.stringify(calibration)
    );
  } catch {
    // Ignore storage errors gracefully
  }
}

export function loadTemplates(): CertificateTemplates {
  if (typeof window === "undefined") return { ...DEFAULT_CERTIFICATE_TEMPLATES };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.templates);
    if (!raw) return { ...DEFAULT_CERTIFICATE_TEMPLATES };
    const parsed = JSON.parse(raw);
    return {
      hobby:
        typeof parsed?.hobby === "string"
          ? parsed.hobby
          : DEFAULT_CERTIFICATE_TEMPLATES.hobby,
      chess:
        typeof parsed?.chess === "string"
          ? parsed.chess
          : DEFAULT_CERTIFICATE_TEMPLATES.chess,
    };
  } catch {
    return { ...DEFAULT_CERTIFICATE_TEMPLATES };
  }
}

export function saveTemplates(templates: CertificateTemplates): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.templates,
      JSON.stringify(templates)
    );
  } catch {
    // Ignore storage errors gracefully
  }
}

export function loadGuideImage(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(STORAGE_KEYS.guideImage);
  } catch {
    return null;
  }
}

export function saveGuideImage(dataUrl: string | null): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (!dataUrl) {
      window.localStorage.removeItem(STORAGE_KEYS.guideImage);
      return true;
    }
    window.localStorage.setItem(STORAGE_KEYS.guideImage, dataUrl);
    return true;
  } catch {
    // Image too large for localStorage; caller keeps it in memory
    return false;
  }
}

export function exportJsonBackup(
  participants: Participant[],
  calibration: PrintCalibration,
  templates: CertificateTemplates
): void {
  const payload: AppBackupData = {
    version: 1,
    exportedAt: new Date().toISOString(),
    event: "ASMI Prism Hobby Challenge – 2027",
    participants,
    calibration,
    templates,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `asmi-prism-2027-backup-${new Date()
    .toISOString()
    .slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseJsonBackup(text: string): {
  participants: Participant[];
  calibration?: PrintCalibration;
  templates?: CertificateTemplates;
} {
  const parsed = JSON.parse(text);
  const rawParticipants = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.participants)
      ? parsed.participants
      : null;

  if (!rawParticipants) {
    throw new Error("Invalid backup file: missing participants array.");
  }

  const participants: Participant[] = rawParticipants.map((item: Record<string, unknown>) => {
    const category = String(item.category || "Buds") as Participant["category"];
    const comp = normalizeCompetitionForCategory(
      category,
      String(item.competition || "Hobby Challenge") as Participant["competition"]
    );
    return {
      id: String(item.id || createId()),
      chestNumber: String(item.chestNumber || "").trim(),
      name: String(item.name || "").trim(),
      institution: String(item.institution || "").trim(),
      unitNumber: String(item.unitNumber || "").trim(),
      category,
      competition: comp,
      hobbyArea:
        comp === "Mind Master Chess Competition"
          ? ""
          : (String(item.hobbyArea || "") as Participant["hobbyArea"] | ""),
      marks:
        item.marks === null || item.marks === undefined || item.marks === ""
          ? null
          : Number(item.marks),
      createdAt: Number(item.createdAt || Date.now()),
      updatedAt: Number(item.updatedAt || Date.now()),
    };
  });

  const calibration =
    parsed && typeof parsed.calibration === "object" && parsed.calibration !== null
      ? { ...DEFAULT_CALIBRATION, ...parsed.calibration }
      : undefined;

  const templates =
    parsed && typeof parsed.templates === "object" && parsed.templates !== null
      ? {
          hobby:
            typeof parsed.templates.hobby === "string"
              ? parsed.templates.hobby
              : DEFAULT_CERTIFICATE_TEMPLATES.hobby,
          chess:
            typeof parsed.templates.chess === "string"
              ? parsed.templates.chess
              : DEFAULT_CERTIFICATE_TEMPLATES.chess,
        }
      : undefined;

  return { participants, calibration, templates };
}
