"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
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

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  };

  // Load persisted data from localStorage on mount
  useEffect(() => {
    const stored = loadParticipants();
    if (stored === null) {
      // First run: seed rich sample dataset so app works immediately
      setParticipants(SAMPLE_PARTICIPANTS);
      saveParticipants(SAMPLE_PARTICIPANTS);
    } else {
      setParticipants(stored);
    }
    setCalibration(loadCalibration());
    setTemplates(loadTemplates());
    setGuideImageDataUrl(loadGuideImage());
    setHydrated(true);
  }, []);

  // Auto-save participants
  useEffect(() => {
    if (!hydrated) return;
    saveParticipants(participants);
  }, [participants, hydrated]);

  // Auto-save calibration settings
  useEffect(() => {
    if (!hydrated) return;
    saveCalibration(calibration);
  }, [calibration, hydrated]);

  // Auto-save certificate matter templates
  useEffect(() => {
    if (!hydrated) return;
    saveTemplates(templates);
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

  // CRUD handlers
  const handleSaveParticipant = (
    data: Omit<Participant, "id" | "createdAt" | "updatedAt">,
    editId?: string
  ) => {
    const now = Date.now();
    if (editId) {
      setParticipants((prev) =>
        prev.map((p) =>
          p.id === editId ? { ...p, ...data, updatedAt: now } : p
        )
      );
      showToast(`Updated ${data.name}`);
    } else {
      const next: Participant = {
        id: createId(),
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      setParticipants((prev) => [next, ...prev]);
      showToast(`Added ${data.name} (${data.category})`);
    }
  };

  const handleDeleteParticipant = (participant: Participant) => {
    const ok = window.confirm(
      `Delete "${participant.name}" (${participant.category})? Ranks will automatically recalculate.`
    );
    if (!ok) return;
    setParticipants((prev) => prev.filter((p) => p.id !== participant.id));
    if (selectedWinnerId === participant.id) setSelectedWinnerId(null);
    showToast(`Deleted ${participant.name}`);
  };

  const handleInlineMarkChange = (id: string, nextMark: number | null) => {
    const now = Date.now();
    setParticipants((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, marks: nextMark, updatedAt: now } : p
      )
    );
  };

  const handleImport = (
    imported: Participant[],
    mode: "append" | "replace-categories",
    categoriesToReplace: Category[],
    summaryMessage: string
  ) => {
    if (mode === "replace-categories") {
      const replaceSet = new Set(categoriesToReplace);
      setParticipants((prev) => [
        ...prev.filter((p) => !replaceSet.has(p.category)),
        ...imported,
      ]);
    } else {
      setParticipants((prev) => [...prev, ...imported]);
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
      setParticipants(restored.participants);
      if (restored.calibration) {
        setCalibration(restored.calibration);
      }
      if (restored.templates) {
        setTemplates(restored.templates);
      }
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
    setParticipants(SAMPLE_PARTICIPANTS);
    showToast("Sample demo dataset loaded.");
    setDataMenuOpen(false);
  };

  const handleClearAllData = () => {
    const ok = window.confirm(
      "Clear ALL participants and marks? (Calibration settings will be kept.)"
    );
    if (!ok) return;
    setParticipants([]);
    setSelectedWinnerId(null);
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
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
                  <Award className="h-5 w-5" />
                </div>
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

              {/* Backup / Data Menu */}
              <div className="flex items-center gap-2">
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
