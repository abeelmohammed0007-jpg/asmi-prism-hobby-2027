import {
  CALIBRATION_VERSION,
  migrateCalibration,
  migrateTemplates,
  normalizeCompetitionForCategory,
  upgradeChessTemplateHighlight,
} from "./constants";
import { createId } from "./storage";
import { getSupabaseClient } from "./supabase";
import type {
  Category,
  CertificateTemplates,
  Competition,
  HobbyArea,
  Participant,
  PrintCalibration,
} from "./types";

const CHUNK_SIZE = 200;

export type SyncStatus = "connecting" | "live" | "local";

export function normalizeParticipantData(
  raw: unknown,
  fallbackId?: string
): Participant | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  const category = String(item.category || "Buds") as Category;
  const competition = normalizeCompetitionForCategory(
    category,
    String(item.competition || "Hobby Challenge") as Competition
  );
  const marksRaw = item.marks;
  const marks =
    marksRaw === null || marksRaw === undefined || marksRaw === ""
      ? null
      : Number(marksRaw);

  return {
    id: String(fallbackId || item.id || createId()),
    chestNumber: String(item.chestNumber || "").trim(),
    name: String(item.name || "").trim(),
    institution: String(item.institution || "").trim(),
    unitNumber: String(item.unitNumber || "").trim(),
    category,
    competition,
    hobbyArea:
      competition === "Mind Master Chess Competition"
        ? ""
        : (String(item.hobbyArea || "") as HobbyArea | ""),
    marks: marks !== null && Number.isNaN(marks) ? null : marks,
    createdAt: Number(item.createdAt || Date.now()),
    updatedAt: Number(item.updatedAt || Date.now()),
  };
}

export function normalizeCalibrationValue(raw: unknown): PrintCalibration | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  return migrateCalibration(raw);
}

export function isCalibrationOutdated(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const version = Number(
    (raw as Partial<PrintCalibration>).calibrationVersion ?? 1
  );
  return Number.isNaN(version) || version < CALIBRATION_VERSION;
}

export function normalizeTemplatesValue(raw: unknown): CertificateTemplates | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  return migrateTemplates(raw);
}

export function isChessTemplateOutdated(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const chess = (raw as Record<string, unknown>).chess;
  return (
    typeof chess === "string" &&
    upgradeChessTemplateHighlight(chess) !== chess
  );
}

export interface RemoteSnapshot {
  ok: boolean;
  participants: Participant[];
  calibration?: PrintCalibration;
  calibrationMigrated?: boolean;
  templates?: CertificateTemplates;
  templatesMigrated?: boolean;
  error?: string;
}

export async function fetchRemoteSnapshot(): Promise<RemoteSnapshot> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, participants: [], error: "Supabase not configured" };
  }

  try {
    const [participantsRes, settingsRes] = await Promise.all([
      client.from("participants").select("id, data"),
      client.from("app_settings").select("key, value"),
    ]);

    if (participantsRes.error) {
      console.error("[Supabase Sync] Failed to load participants:", participantsRes.error);
      return {
        ok: false,
        participants: [],
        error: participantsRes.error.message,
      };
    }

    if (settingsRes.error) {
      console.error("[Supabase Sync] Failed to load app_settings:", settingsRes.error);
    }

    const participants: Participant[] = [];
    for (const row of participantsRes.data ?? []) {
      const normalized = normalizeParticipantData(row.data, String(row.id));
      if (normalized && normalized.name) {
        participants.push(normalized);
      }
    }

    let calibration: PrintCalibration | undefined;
    let calibrationMigrated = false;
    let templates: CertificateTemplates | undefined;
    let templatesMigrated = false;

    if (!settingsRes.error && Array.isArray(settingsRes.data)) {
      for (const row of settingsRes.data) {
        if (row.key === "calibration") {
          calibrationMigrated = isCalibrationOutdated(row.value);
          calibration = normalizeCalibrationValue(row.value);
        } else if (row.key === "templates") {
          templatesMigrated = isChessTemplateOutdated(row.value);
          templates = normalizeTemplatesValue(row.value);
        }
      }
    }

    return {
      ok: true,
      participants,
      calibration,
      calibrationMigrated,
      templates,
      templatesMigrated,
    };
  } catch (err) {
    console.error("[Supabase Sync] Unexpected error loading snapshot:", err);
    return {
      ok: false,
      participants: [],
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

export async function upsertParticipantsRemote(
  list: Participant[]
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || list.length === 0) return false;

  try {
    for (let i = 0; i < list.length; i += CHUNK_SIZE) {
      const chunk = list.slice(i, i + CHUNK_SIZE).map((p) => ({
        id: p.id,
        data: p,
      }));
      const { error } = await client
        .from("participants")
        .upsert(chunk, { onConflict: "id" });
      if (error) {
        console.error("[Supabase Sync] Failed to upsert participants:", error);
        return false;
      }
    }
    return true;
  } catch (err) {
    console.error("[Supabase Sync] Unexpected error upserting participants:", err);
    return false;
  }
}

export async function deleteParticipantsRemote(ids: string[]): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || ids.length === 0) return false;

  try {
    for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
      const chunk = ids.slice(i, i + CHUNK_SIZE);
      const { error } = await client.from("participants").delete().in("id", chunk);
      if (error) {
        console.error("[Supabase Sync] Failed to delete participants:", error);
        return false;
      }
    }
    return true;
  } catch (err) {
    console.error("[Supabase Sync] Unexpected error deleting participants:", err);
    return false;
  }
}

export async function clearAllParticipantsRemote(
  knownIds: string[]
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    if (knownIds.length > 0) {
      return await deleteParticipantsRemote(knownIds);
    }
    const { error } = await client
      .from("participants")
      .delete()
      .neq("id", "__keep_none__");
    if (error) {
      console.error("[Supabase Sync] Failed to clear participants:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[Supabase Sync] Unexpected error clearing participants:", err);
    return false;
  }
}

export async function upsertSettingRemote(
  key: "calibration" | "templates",
  value: PrintCalibration | CertificateTemplates
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const { error } = await client
      .from("app_settings")
      .upsert({ key, value }, { onConflict: "key" });
    if (error) {
      console.error(`[Supabase Sync] Failed to upsert app_settings("${key}"):`, error);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`[Supabase Sync] Unexpected error upserting app_settings("${key}"):`, err);
    return false;
  }
}
