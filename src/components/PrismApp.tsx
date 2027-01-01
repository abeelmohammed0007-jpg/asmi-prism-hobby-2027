"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Database,
  Download,
  FileJson,
  Printer,
  RotateCcw,
  Trash2,
  Trophy,
  Upload,
  Users,
} from "lucide-react";
import {
  APP_TITLE,
  DEFAULT_CALIBRATION,
  DEFAULT_CERTIFICATE_TEMPLATES,
  MAX_MARK,
} from "@/lib/constants";
import { computeRankings } from "@/lib/ranking";
import { SAMPLE_PARTICIPANTS } from "@/lib/sample-data";
import {
  createId,
  exportJsonBackup,
  loadCalibration,
  loadGuideImage,
  loadParticipants,
  loadTemplates,
  parseJsonBackup,
  saveCalibration,
  saveGuideImage,
  saveParticipants,
  saveTemplates,
} from "@/lib/storage";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  clearAllParticipantsRemote,
  deleteParticipantsRemote,
  fetchRemoteSnapshot,
  normalizeCalibrationValue,
  normalizeParticipantData,
  normalizeTemplatesValue,
  upsertParticipantsRemote,
  upsertSettingRemote,
  type SyncStatus,
} from "@/lib/supabase-sync";
import type {
  ActiveTab,
  Category,
  CertificateTemplates,
  Competition,
  HobbyArea,
  MeritGroup,
  Participant,
  PrintCalibration,
  PrintMode,
  RankedParticipant,
} from "@/lib/types";
import { CertificateContent } from "./CertificateContent";
import { CertificateStudioTab } from "./CertificateStudioTab";
import { ImportModal } from "./ImportModal";
import { MeritListTab } from "./MeritListTab";
import { MeritReportPrint } from "./MeritReportPrint";
import { ParticipantModal } from "./ParticipantModal";
import { ParticipantsTab } from "./ParticipantsTab";

export function PrismApp() {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("participants");
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [calibration, setCalibration] = useState<PrintCalibration>({
    ...DEFAULT_CALIBRATION,
  });
  const [templates, setTemplates] = useState<CertificateTemplates>({
    ...DEFAULT_CERTIFICATE_TEMPLATES,
  });
  const [guideImageDataUrl, setGuideImageDataUrl] = useState<string | null>(null);
  const [guideStorageWarning, setGuideStorageWarning] = useState(false);

  // Modals & menus
  const [participantModalOpen, setParticipantModalOpen] = useState(false);
  const [editingParticipant, setEditingParticipant] = useState<Participant | null>(null);
  const [modalDefaultCategory, setModalDefaultCategory] = useState<Category>("Buds");
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importDefaultCategory, setImportDefaultCategory] = useState<Category>("Buds");
  const [dataMenuOpen, setDataMenuOpen] = useState(false);

  // Certificate Print Studio state
  const [selectedWinnerId, setSelectedWinnerId] = useState<string | null>(null);
  const [certFilterCategory, setCertFilterCategory] = useState<Category | "All">("All");
  const [certFilterCompetition, setCertFilterCompetition] = useState<Competition | "All">("All");
  const [certFilterHobbyArea, setCertFilterHobbyArea] = useState<HobbyArea | "All">("All");

  // Print payload state
  const [printMode, setPrintMode] = useState<PrintMode>("none");
  const [printCertificates, setPrintCertificates] = useState<RankedParticipant[]>([]);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const jsonRestoreInputRef = useRef<HTMLInputElement>(null);

  // Supabase Realtime Sync state & echo-guard refs
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isSupabaseConfigured ? "connecting" : "local"
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const remoteReadyRef = useRef(false);
  const realtimeSubscribedRef = useRef(false);
  const markSyncTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );
  const calSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tplSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRemoteCalJsonRef = useRef<string>("");
  const lastRemoteTplJsonRef = useRef<string>("");
  const participantsRef = useRef<Participant[]>([]);

  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  };

  // Load persisted data from localStorage immediately, then sync & subscribe to Supabase
  useEffect(() => {
    const stored = loadParticipants();
    const localCal = loadCalibration();
    const localTpl = loadTemplates();

    if (stored === null) {
      // First run: start clean with no auto-seeded sample participants
      setParticipants([]);
      saveParticipants([]);
    } else {
      setParticipants(stored);
    }
    setCalibration(localCal);
    setTemplates(localTpl);
    setGuideImageDataUrl(loadGuideImage());
    lastRemoteCalJsonRef.current = JSON.stringify(localCal);
    lastRemoteTplJsonRef.current = JSON.stringify(localTpl);
    setHydrated(true);

    const client = getSupabaseClient();
    if (!client) {
      setSyncStatus("local");
      return;
    }

    let cancelled = false;
    setSyncStatus("connecting");

    const initRemote = async () => {
      const snapshot = await fetchRemoteSnapshot();
      if (cancelled) return;

      if (snapshot.ok) {
        remoteReadyRef.current = true;
        setSyncError(null);
        if (realtimeSubscribedRef.current) {
          setSyncStatus("live");
        }

        // If Supabase has participants, treat remote as authoritative
        if (snapshot.participants.length > 0) {
          setParticipants(snapshot.participants);
        }

        if (snapshot.calibration) {
          if (snapshot.calibrationMigrated) {
            // Clear echo guard so the upgraded v2 calibration syncs back to Supabase
            lastRemoteCalJsonRef.current = "";
          } else {
            lastRemoteCalJsonRef.current = JSON.stringify(snapshot.calibration);
          }
          setCalibration(snapshot.calibration);
        }

        if (snapshot.templates) {
          if (snapshot.templatesMigrated) {
            // Clear echo guard so the upgraded **CHESS TOURNAMENT** template syncs back to Supabase
            lastRemoteTplJsonRef.current = "";
          } else {
            lastRemoteTplJsonRef.current = JSON.stringify(snapshot.templates);
          }
          setTemplates(snapshot.templates);
        }
      } else {
        remoteReadyRef.current = false;
        setSyncError(snapshot.error ?? "Supabase query failed");
        setSyncStatus("local");
      }
    };

    void initRemote();

    // Realtime subscription across both tables
    const channel = client
      .channel("asmi-prism-2027-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "participants" },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const oldId = String(
              (payload.old as Record<string, unknown> | null)?.id ?? ""
            );
            if (!oldId) return;
            setParticipants((prev) =>
              prev.some((p) => p.id === oldId)
                ? prev.filter((p) => p.id !== oldId)
                : prev
            );
            return;
          }

          const newRow = payload.new as Record<string, unknown> | null;
          if (!newRow) return;
          const incoming = normalizeParticipantData(
            newRow.data,
            newRow.id ? String(newRow.id) : undefined
          );
          if (!incoming || !incoming.name) return;

          setParticipants((prev) => {
            const idx = prev.findIndex((p) => p.id === incoming.id);
            if (idx === -1) {
              return [incoming, ...prev];
            }
            const existing = prev[idx];
            if (
              existing.updatedAt === incoming.updatedAt &&
              existing.marks === incoming.marks &&
              existing.name === incoming.name &&
              existing.chestNumber === incoming.chestNumber &&
              existing.institution === incoming.institution &&
              existing.unitNumber === incoming.unitNumber &&
              existing.category === incoming.category &&
              existing.competition === incoming.competition &&
              existing.hobbyArea === incoming.hobbyArea
            ) {
              return prev;
            }
            const next = [...prev];
            next[idx] = incoming;
            return next;
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "app_settings" },
        (payload) => {
          if (payload.eventType === "DELETE") return;
          const newRow = payload.new as Record<string, unknown> | null;
          if (!newRow) return;
          if (newRow.key === "calibration") {
            const incoming = normalizeCalibrationValue(newRow.value);
            if (incoming) {
              const json = JSON.stringify(incoming);
              if (json !== lastRemoteCalJsonRef.current) {
                lastRemoteCalJsonRef.current = json;
                setCalibration(incoming);
              }
            }
          } else if (newRow.key === "templates") {
            const incoming = normalizeTemplatesValue(newRow.value);
            if (incoming) {
              const json = JSON.stringify(incoming);
              if (json !== lastRemoteTplJsonRef.current) {
                lastRemoteTplJsonRef.current = json;
                setTemplates(incoming);
              }
            }
          }
        }
      )
      .subscribe((status, err) => {
        if (cancelled) return;
        if (status === "SUBSCRIBED") {
          realtimeSubscribedRef.current = true;
          if (remoteReadyRef.current) {
            setSyncStatus("live");
            setSyncError(null);
          }
        } else if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          realtimeSubscribedRef.current = false;
          if (err) {
            console.error(`[Supabase Sync] Realtime channel ${status}:`, err);
            setSyncError(err.message || `Realtime ${status}`);
          } else {
            console.error(`[Supabase Sync] Realtime channel ${status}`);
          }
          setSyncStatus("local");
        }
      });

    const handleOnline = () => {
      void initRemote();
    };
    const handleOffline = () => {
      setSyncStatus("local");
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const markTimers = markSyncTimersRef.current;

    return () => {
      cancelled = true;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      for (const t of markTimers.values()) clearTimeout(t);
      markTimers.clear();
      if (calSyncTimerRef.current) clearTimeout(calSyncTimerRef.current);
      if (tplSyncTimerRef.current) clearTimeout(tplSyncTimerRef.current);
      void client.removeChannel(channel);
    };
  }, []);

  // Auto-save participants to localStorage cache
  useEffect(() => {
    if (!hydrated) return;
    saveParticipants(participants);
  }, [participants, hydrated]);

  // Auto-save calibration settings locally + debounced Supabase sync
  useEffect(() => {
    if (!hydrated) return;
    saveCalibration(calibration);
    if (!isSupabaseConfigured || !remoteReadyRef.current) return;

    const json = JSON.stringify(calibration);
    if (json === lastRemoteCalJsonRef.current) return;

    if (calSyncTimerRef.current) clearTimeout(calSyncTimerRef.current);
    calSyncTimerRef.current = setTimeout(() => {
      lastRemoteCalJsonRef.current = json;
      void upsertSettingRemote("calibration", calibration);
    }, 250);
  }, [calibration, hydrated]);

  // Auto-save certificate matter templates locally + debounced Supabase sync
  useEffect(() => {
    if (!hydrated) return;
    saveTemplates(templates);
    if (!isSupabaseConfigured || !remoteReadyRef.current) return;

    const json = JSON.stringify(templates);
    if (json === lastRemoteTplJsonRef.current) return;

    if (tplSyncTimerRef.current) clearTimeout(tplSyncTimerRef.current);
    tplSyncTimerRef.current = setTimeout(() => {
      lastRemoteTplJsonRef.current = json;
      void upsertSettingRemote("templates", templates);
    }, 250);
  }, [templates, hydrated]);

  // Clear printMode when browser finishes print dialog
  useEffect(() => {
    const handleAfterPrint = () => {
      setPrintMode("none");
      setPrintCertificates([]);
    };
    window.addEventListener("afterprint", handleAfterPrint);
    return () => window.removeEventListener("afterprint", handleAfterPrint);
  }, []);

  // 100% Automatic dense ranking computed in real time
  const { rankedParticipants, meritGroups, meritWinners } = useMemo(
    () => computeRankings(participants),
    [participants]
  );

  const marksEnteredCount = useMemo(
    () =>
      participants.filter(
        (p) => p.marks !== null && p.marks !== undefined && !Number.isNaN(p.marks)
      ).length,
    [participants]
  );

  // Helper to trigger window.print() after React renders the exact print-only DOM & @page style
  const triggerPrint = (mode: PrintMode, winners: RankedParticipant[] = []) => {
    setPrintMode(mode);
    setPrintCertificates(winners);
    // Double RAF ensures DOM + injected @page rule have flushed before browser opens print preview
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
  };

  // CRUD handlers (update local state immediately + sync to Supabase)
  const handleSaveParticipant = (
    data: Omit<Participant, "id" | "createdAt" | "updatedAt">,
    editId?: string
  ) => {
    const now = Date.now();
    if (editId) {
      const existing = participantsRef.current.find((p) => p.id === editId);
      const updated: Participant = {
        id: editId,
        createdAt: existing?.createdAt ?? now,
        ...data,
        updatedAt: now,
      };
      setParticipants((prev) =>
        prev.map((p) => (p.id === editId ? updated : p))
      );
      void upsertParticipantsRemote([updated]);
      showToast(`Updated ${data.name}`);
    } else {
      const next: Participant = {
        id: createId(),
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      setParticipants((prev) => [next, ...prev]);
      void upsertParticipantsRemote([next]);
      showToast(`Added ${data.name} (${data.category})`);
    }
  };

  const handleDeleteParticipant = (participant: Participant) => {
    const ok = window.confirm(
      `Delete "${participant.name}" (${participant.category})? Ranks will automatically recalculate.`
    );
    if (!ok) return;
    const pendingTimer = markSyncTimersRef.current.get(participant.id);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      markSyncTimersRef.current.delete(participant.id);
    }
    setParticipants((prev) => prev.filter((p) => p.id !== participant.id));
    if (selectedWinnerId === participant.id) setSelectedWinnerId(null);
    void deleteParticipantsRemote([participant.id]);
    showToast(`Deleted ${participant.name}`);
  };

  const handleInlineMarkChange = (id: string, nextMark: number | null) => {
    const now = Date.now();
    let updatedRecord: Participant | null = null;
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        updatedRecord = { ...p, marks: nextMark, updatedAt: now };
        return updatedRecord;
      })
    );

    // Light per-row debounce keeps typing snappy while syncing live to Supabase
    const existingTimer = markSyncTimersRef.current.get(id);
    if (existingTimer) clearTimeout(existingTimer);
    const timer = setTimeout(() => {
      markSyncTimersRef.current.delete(id);
      const latest =
        updatedRecord ?? participantsRef.current.find((p) => p.id === id);
      if (latest) {
        void upsertParticipantsRemote([latest]).then((ok) => {
          if (isSupabaseConfigured && !ok) setSyncStatus("local");
        });
      }
    }, 180);
    markSyncTimersRef.current.set(id, timer);
  };

  const handleImport = (
    imported: Participant[],
    mode: "append" | "replace-categories",
    categoriesToReplace: Category[],
    summaryMessage: string
  ) => {
    if (mode === "replace-categories") {
      const replaceSet = new Set(categoriesToReplace);
      const idsToDelete = participantsRef.current
        .filter((p) => replaceSet.has(p.category))
        .map((p) => p.id);
      setParticipants((prev) => [
        ...prev.filter((p) => !replaceSet.has(p.category)),
        ...imported,
      ]);
      void (async () => {
        if (idsToDelete.length > 0) {
          await deleteParticipantsRemote(idsToDelete);
        }
        await upsertParticipantsRemote(imported);
      })();
    } else {
      setParticipants((prev) => [...prev, ...imported]);
      void upsertParticipantsRemote(imported);
    }
    showToast(summaryMessage);
  };

  const handleGuideImageChange = (dataUrl: string | null) => {
    setGuideImageDataUrl(dataUrl);
    if (!dataUrl) {
      saveGuideImage(null);
      setGuideStorageWarning(false);
      return;
    }
    const saved = saveGuideImage(dataUrl);
    setGuideStorageWarning(!saved);
    showToast(
      saved
        ? "Alignment guide saved (screen-only, never prints)."
        : "Alignment guide loaded for this session (too large for localStorage)."
    );
  };

  const handleOpenWinnerInStudio = (winner: RankedParticipant) => {
    setSelectedWinnerId(winner.id);
    setCertFilterCategory("All");
    setCertFilterCompetition("All");
    setCertFilterHobbyArea("All");
    setActiveTab("certificates");
  };

  const handleBatchPrintGroup = (group: MeritGroup) => {
    if (group.winners.length === 0) return;
    triggerPrint("certificate-batch", group.winners);
  };

  const handleRestoreJson = async (file: File) => {
    try {
      const text = await file.text();
      const restored = parseJsonBackup(text);
      const oldIds = participantsRef.current.map((p) => p.id);
      const nextIds = new Set(restored.participants.map((p) => p.id));
      const removedIds = oldIds.filter((id) => !nextIds.has(id));

      setParticipants(restored.participants);
      if (restored.calibration) {
        setCalibration(restored.calibration);
      }
      if (restored.templates) {
        setTemplates(restored.templates);
      }
      void (async () => {
        if (removedIds.length > 0) {
          await deleteParticipantsRemote(removedIds);
        }
        await upsertParticipantsRemote(restored.participants);
      })();
      showToast(
        `Restored ${restored.participants.length} participants from JSON backup.`
      );
    } catch (err) {
      window.alert(
        err instanceof Error
          ? err.message
          : "Could not read backup file. Please upload a valid JSON backup."
      );
    }
  };

  const handleLoadSampleData = () => {
    const ok = window.confirm(
      "Load sample demo dataset? This will replace the current participants list."
    );
    if (!ok) return;
    const oldIds = participantsRef.current.map((p) => p.id);
    const sampleIds = new Set(SAMPLE_PARTICIPANTS.map((p) => p.id));
    const removedIds = oldIds.filter((id) => !sampleIds.has(id));

    setParticipants(SAMPLE_PARTICIPANTS);
    void (async () => {
      if (removedIds.length > 0) {
        await deleteParticipantsRemote(removedIds);
      }
      await upsertParticipantsRemote(SAMPLE_PARTICIPANTS);
    })();
    showToast("Sample demo dataset loaded.");
    setDataMenuOpen(false);
  };

  const handleClearAllData = () => {
    const ok = window.confirm(
      "Clear ALL participants and marks? (Calibration settings will be kept.)"
    );
    if (!ok) return;
    const oldIds = participantsRef.current.map((p) => p.id);
    setParticipants([]);
    setSelectedWinnerId(null);
    void clearAllParticipantsRemote(oldIds);
    showToast("All participants cleared.");
    setDataMenuOpen(false);
  };

  const isPortraitPrint = printMode === "merit-report";

  return (
    <>
      {/* Dynamic @page rule matching the active print job */}
      <style>{`
        @media print {
          @page {
            size: ${isPortraitPrint ? "A4 portrait" : "A4 landscape"};
            margin: ${isPortraitPrint ? "12mm" : "0"};
          }
        }
      `}</style>

      {/* Main Screen UI (100% hidden during print) */}
      <div className="no-print min-h-screen flex flex-col bg-slate-50">
        {/* Top App Header */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/prism-emblem.png"
                  alt="PRISM Cadet Logo"
                  className="h-11 w-11 shrink-0 rounded-full object-contain drop-shadow-xs"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 truncate">
                      {APP_TITLE}
                    </h1>
                    <span className="hidden md:inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                      Max Mark: {MAX_MARK}
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                    02 January 2027 · Govt UP School, Thiruvannur, Kozhikode · Auto-saved locally
                  </p>
                </div>
              </div>

              {/* Sync Status Badge + Backup / Data Menu */}
              <div className="flex items-center gap-2">
                <span
                  title={
                    syncStatus === "live"
                      ? "Connected to Supabase Realtime — changes sync automatically across all open computers."
                      : syncStatus === "connecting"
                        ? "Connecting to Supabase Realtime..."
                        : syncError
                          ? `Local Only — ${syncError} (check browser console for details)`
                          : "Running offline or without Supabase connection — changes are saved in localStorage."
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                    syncStatus === "live"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : syncStatus === "connecting"
                        ? "border-sky-200 bg-sky-50 text-sky-700"
                        : "border-slate-200 bg-slate-100 text-slate-600"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      syncStatus === "live"
                        ? "bg-emerald-500"
                        : syncStatus === "connecting"
                          ? "bg-sky-500 animate-pulse"
                          : "bg-slate-400"
                    }`}
                  />
                  {syncStatus === "live"
                    ? "Live Synced"
                    : syncStatus === "connecting"
                      ? "Connecting…"
                      : "Local Only"}
                </span>

                <input
                  ref={jsonRestoreInputRef}
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleRestoreJson(file);
                    e.target.value = "";
                  }}
                />
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setDataMenuOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    <Database className="h-3.5 w-3.5 text-slate-500" />
                    Backup / Data
                  </button>

                  {dataMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setDataMenuOpen(false)}
                      />
                      <div className="absolute right-0 mt-1.5 z-20 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                        <button
                          type="button"
                          onClick={() => {
                            exportJsonBackup(participants, calibration, templates);
                            showToast("JSON backup downloaded.");
                            setDataMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Download className="h-4 w-4 text-indigo-600" />
                          Download JSON Backup
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            jsonRestoreInputRef.current?.click();
                            setDataMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Upload className="h-4 w-4 text-emerald-600" />
                          Restore JSON Backup
                        </button>
                        <div className="my-1 border-t border-slate-100" />
                        <button
                          type="button"
                          onClick={handleLoadSampleData}
                          className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <RotateCcw className="h-4 w-4 text-amber-600" />
                          Load Sample Demo Data
                        </button>
                        <button
                          type="button"
                          onClick={handleClearAllData}
                          className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                          Clear All Participants
                        </button>
                        <div className="mt-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10px] text-slate-500 flex items-center gap-1.5">
                          <FileJson className="h-3 w-3 shrink-0" />
                          Saved automatically in browser localStorage
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <nav className="mt-3 flex gap-1 overflow-x-auto pb-0.5" aria-label="Main Tabs">
              <button
                type="button"
                onClick={() => setActiveTab("participants")}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition ${
                  activeTab === "participants"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Users className="h-4 w-4" />
                Participants & Marks Entry
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    activeTab === "participants"
                      ? "bg-white/20 text-white"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {participants.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("merit")}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition ${
                  activeTab === "merit"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Trophy className="h-4 w-4" />
                Merit List (Auto-Ranked)
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    activeTab === "merit"
                      ? "bg-white/20 text-white"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {meritWinners.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("certificates")}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition ${
                  activeTab === "certificates"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Printer className="h-4 w-4" />
                Certificate Print Studio
              </button>
            </nav>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 py-5">
          {!hydrated ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Loading event workspace…
            </div>
          ) : (
            <>
              {activeTab === "participants" && (
                <ParticipantsTab
                  participants={participants}
                  rankedParticipants={rankedParticipants}
                  totalMeritWinners={meritWinners.length}
                  marksEnteredCount={marksEnteredCount}
                  onAddClick={(cat) => {
                    setEditingParticipant(null);
                    setModalDefaultCategory(cat);
                    setParticipantModalOpen(true);
                  }}
                  onEditClick={(participant) => {
                    setEditingParticipant(participant);
                    setModalDefaultCategory(participant.category);
                    setParticipantModalOpen(true);
                  }}
                  onDeleteClick={handleDeleteParticipant}
                  onInlineMarkChange={handleInlineMarkChange}
                  onOpenImport={(cat) => {
                    setImportDefaultCategory(cat);
                    setImportModalOpen(true);
                  }}
                  onPrintWinnerCertificate={handleOpenWinnerInStudio}
                />
              )}

              {activeTab === "merit" && (
                <MeritListTab
                  participants={participants}
                  meritGroups={meritGroups}
                  onPrintMeritReport={() => triggerPrint("merit-report")}
                  onPrintWinnerCertificate={handleOpenWinnerInStudio}
                  onBatchPrintGroup={handleBatchPrintGroup}
                />
              )}

              {activeTab === "certificates" && (
                <CertificateStudioTab
                  meritWinners={meritWinners}
                  selectedWinnerId={selectedWinnerId}
                  onSelectWinner={setSelectedWinnerId}
                  calibration={calibration}
                  onCalibrationChange={setCalibration}
                  templates={templates}
                  onTemplatesChange={setTemplates}
                  guideImageDataUrl={guideImageDataUrl}
                  guideStorageWarning={guideStorageWarning}
                  onGuideImageChange={handleGuideImageChange}
                  onPrintSingle={(winner) =>
                    triggerPrint("certificate-single", [winner])
                  }
                  onPrintTestAlignment={(winner) =>
                    triggerPrint("certificate-test", [winner])
                  }
                  onPrintBatch={(winners) =>
                    triggerPrint("certificate-batch", winners)
                  }
                  filterCategory={certFilterCategory}
                  onFilterCategoryChange={setCertFilterCategory}
                  filterCompetition={certFilterCompetition}
                  onFilterCompetitionChange={setCertFilterCompetition}
                  filterHobbyArea={certFilterHobbyArea}
                  onFilterHobbyAreaChange={setCertFilterHobbyArea}
                />
              )}
            </>
          )}
        </main>

        {/* Modals */}
        <ParticipantModal
          isOpen={participantModalOpen}
          editingParticipant={editingParticipant}
          defaultCategory={modalDefaultCategory}
          onClose={() => setParticipantModalOpen(false)}
          onSave={handleSaveParticipant}
        />

        <ImportModal
          isOpen={importModalOpen}
          defaultCategory={importDefaultCategory}
          onClose={() => setImportModalOpen(false)}
          onImport={handleImport}
        />

        {/* Toast Notification */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs sm:text-sm font-medium text-white shadow-xl">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>{toast}</span>
          </div>
        )}
      </div>

      {/* Dedicated Print-Only Output Container */}
      <div className="print-only-container">
        {(printMode === "certificate-single" ||
          printMode === "certificate-batch" ||
          printMode === "certificate-test") && (
          <div className="certificate-print-batch">
            {printCertificates.map((winner) => (
              <CertificateContent
                key={winner.id}
                participant={winner}
                calibration={calibration}
                templates={templates}
                showTestFrame={printMode === "certificate-test"}
                showGuideImage={false}
                showScreenGrid={false}
              />
            ))}
          </div>
        )}

        {printMode === "merit-report" && (
          <MeritReportPrint
            groups={meritGroups}
            totalParticipants={participants.length}
            marksEnteredCount={marksEnteredCount}
            totalWinners={meritWinners.length}
          />
        )}
      </div>
    </>
  );
}
