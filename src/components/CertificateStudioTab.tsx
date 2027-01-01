"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  Bold,
  Crosshair,
  Eye,
  EyeOff,
  FileText,
  Grid,
  Image as ImageIcon,
  Layers,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import {
  CATEGORIES,
  CERTIFICATE_PLACEHOLDERS,
  COMPETITIONS,
  DEFAULT_CALIBRATION,
  DEFAULT_CERTIFICATE_TEMPLATES,
  HOBBY_AREAS,
} from "@/lib/constants";
import { formatMarks } from "@/lib/ranking";
import type {
  Category,
  CertificateFontFamily,
  CertificateTemplates,
  Competition,
  HobbyArea,
  PositionLabelStyle,
  PrintCalibration,
  RankedParticipant,
} from "@/lib/types";
import { CertificateContent } from "./CertificateContent";
import { RankBadge } from "./RankBadge";

interface CertificateStudioTabProps {
  meritWinners: RankedParticipant[];
  selectedWinnerId: string | null;
  onSelectWinner: (id: string) => void;
  calibration: PrintCalibration;
  onCalibrationChange: (next: PrintCalibration) => void;
  templates: CertificateTemplates;
  onTemplatesChange: (next: CertificateTemplates) => void;
  guideImageDataUrl: string | null;
  guideStorageWarning: boolean;
  onGuideImageChange: (dataUrl: string | null) => void;
  onPrintSingle: (winner: RankedParticipant) => void;
  onPrintTestAlignment: (winner: RankedParticipant) => void;
  onPrintBatch: (winners: RankedParticipant[]) => void;
  filterCategory: Category | "All";
  onFilterCategoryChange: (value: Category | "All") => void;
  filterCompetition: Competition | "All";
  onFilterCompetitionChange: (value: Competition | "All") => void;
  filterHobbyArea: HobbyArea | "All";
  onFilterHobbyAreaChange: (value: HobbyArea | "All") => void;
}

// 1mm = 96 / 25.4 px at standard CSS 96dpi
const A4_LANDSCAPE_WIDTH_PX = (297 * 96) / 25.4;
const A4_LANDSCAPE_HEIGHT_PX = (210 * 96) / 25.4;

export function CertificateStudioTab({
  meritWinners,
  selectedWinnerId,
  onSelectWinner,
  calibration,
  onCalibrationChange,
  templates,
  onTemplatesChange,
  guideImageDataUrl,
  guideStorageWarning,
  onGuideImageChange,
  onPrintSingle,
  onPrintTestAlignment,
  onPrintBatch,
  filterCategory,
  onFilterCategoryChange,
  filterCompetition,
  onFilterCompetitionChange,
  filterHobbyArea,
  onFilterHobbyAreaChange,
}: CertificateStudioTabProps) {
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const guideInputRef = useRef<HTMLInputElement>(null);
  const templateTextareaRef = useRef<HTMLTextAreaElement>(null);
  const [previewScale, setPreviewScale] = useState(0.75);
  const [showGuideImage, setShowGuideImage] = useState(true);
  const [showScreenGrid, setShowScreenGrid] = useState(true);
  const [showTestBoundsPreview, setShowTestBoundsPreview] = useState(false);
  const [editorTemplateKey, setEditorTemplateKey] = useState<"hobby" | "chess">("hobby");

  const filteredWinners = useMemo(() => {
    return meritWinners.filter((w) => {
      if (filterCategory !== "All" && w.category !== filterCategory) return false;
      if (filterCompetition !== "All" && w.competition !== filterCompetition)
        return false;
      if (
        filterHobbyArea !== "All" &&
        filterCompetition !== "Mind Master Chess Competition" &&
        w.hobbyArea !== filterHobbyArea
      ) {
        return false;
      }
      return true;
    });
  }, [meritWinners, filterCategory, filterCompetition, filterHobbyArea]);

  const activeWinner = useMemo(() => {
    if (selectedWinnerId) {
      const exact = filteredWinners.find((w) => w.id === selectedWinnerId);
      if (exact) return exact;
      const anyWinner = meritWinners.find((w) => w.id === selectedWinnerId);
      if (anyWinner) return anyWinner;
    }
    return filteredWinners[0] ?? meritWinners[0] ?? null;
  }, [filteredWinners, meritWinners, selectedWinnerId]);

  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el) return;
    const updateScale = () => {
      const availableWidth = el.clientWidth - 32;
      if (availableWidth <= 0) return;
      const next = Math.min(1, availableWidth / A4_LANDSCAPE_WIDTH_PX);
      setPreviewScale(Math.max(0.25, next));
    };
    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const updateCal = <K extends keyof PrintCalibration>(
    key: K,
    value: PrintCalibration[K]
  ) => {
    onCalibrationChange({ ...calibration, [key]: value });
  };

  const handleGuideUpload = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onGuideImageChange(reader.result);
        setShowGuideImage(true);
      }
    };
    reader.readAsDataURL(file);
  };

  // Keep template editor tab aligned with the selected winner's competition
  useEffect(() => {
    if (!activeWinner) return;
    setEditorTemplateKey(
      activeWinner.competition === "Mind Master Chess Competition"
        ? "chess"
        : "hobby"
    );
  }, [activeWinner?.id, activeWinner?.competition]);

  const insertAtCursor = (snippet: string, wrapSelection = false) => {
    const el = templateTextareaRef.current;
    const current = templates[editorTemplateKey];
    if (!el) {
      onTemplatesChange({
        ...templates,
        [editorTemplateKey]: `${current}${current.endsWith(" ") || current.endsWith("\n") ? "" : " "}${snippet}`,
      });
      return;
    }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const selected = current.slice(start, end);
    const inserted = wrapSelection
      ? `**${selected || "bold text"}**`
      : snippet;
    const nextValue =
      current.slice(0, start) + inserted + current.slice(end);
    onTemplatesChange({
      ...templates,
      [editorTemplateKey]: nextValue,
    });
    requestAnimationFrame(() => {
      el.focus();
      const nextCursor = start + inserted.length;
      el.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const handleResetTemplate = () => {
    onTemplatesChange({
      ...templates,
      [editorTemplateKey]: DEFAULT_CERTIFICATE_TEMPLATES[editorTemplateKey],
    });
  };

  const isTemplateModified =
    templates[editorTemplateKey] !==
    DEFAULT_CERTIFICATE_TEMPLATES[editorTemplateKey];

  const previewPlaceholder: RankedParticipant = activeWinner ?? {
    id: "preview-placeholder",
    chestNumber: "B-101",
    name: "AADHYA KRISHNAN",
    institution: "Govt UP School, Thiruvannur",
    unitNumber: "PU-101",
    category: "Buds",
    competition: "Hobby Challenge",
    hobbyArea: "Collection",
    marks: 95,
    position: "First",
    groupKey: "Buds::HOBBY::Collection",
    isTied: false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left Panel: Selection + Calibration Controls */}
      <div className="xl:col-span-4 space-y-4">
        {/* Recipient Filter & Selection */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              1. Select Merit Winner
            </h2>
            <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-full px-2 py-0.5">
              {filteredWinners.length} ready
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={filterCategory}
              onChange={(e) => {
                const next = e.target.value as Category | "All";
                onFilterCategoryChange(next);
                if (next === "Mentor") onFilterHobbyAreaChange("All");
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={filterCompetition}
              onChange={(e) => {
                const next = e.target.value as Competition | "All";
                onFilterCompetitionChange(next);
                if (next === "Mind Master Chess Competition") {
                  onFilterHobbyAreaChange("All");
                }
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="All">All Competitions</option>
              {COMPETITIONS.map((comp) => (
                <option key={comp} value={comp}>
                  {comp === "Mind Master Chess Competition"
                    ? "Chess Competition"
                    : "Hobby Challenge"}
                </option>
              ))}
            </select>
          </div>

          {filterCompetition !== "Mind Master Chess Competition" &&
            filterCategory !== "Mentor" && (
              <select
                value={filterHobbyArea}
                onChange={(e) =>
                  onFilterHobbyAreaChange(e.target.value as HobbyArea | "All")
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="All">All Hobby Areas</option>
                {HOBBY_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            )}

          {filteredWinners.length > 0 ? (
            <select
              value={activeWinner?.id ?? ""}
              onChange={(e) => onSelectWinner(e.target.value)}
              className="w-full rounded-lg border border-indigo-200 bg-indigo-50/40 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {filteredWinners.map((w) => (
                <option key={w.id} value={w.id}>
                  [{w.position}] {w.chestNumber ? `${w.chestNumber} · ` : ""}{w.name} — {w.category} (
                  {w.competition === "Mind Master Chess Competition"
                    ? "Chess"
                    : w.hobbyArea}
                  ) · {formatMarks(w.marks)}
                </option>
              ))}
            </select>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
              No merit winners match the filter. Enter marks above 0 to unlock certificates.
            </div>
          )}

          {activeWinner && (
            <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  {activeWinner.chestNumber && (
                    <span className="shrink-0 inline-flex items-center rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-700">
                      {activeWinner.chestNumber}
                    </span>
                  )}
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {activeWinner.name}
                  </p>
                </div>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">
                  {activeWinner.institution} · {activeWinner.unitNumber}
                </p>
              </div>
              <RankBadge position={activeWinner.position} isTied={activeWinner.isTied} compact />
            </div>
          )}

          {/* Print Action Buttons */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              disabled={!activeWinner}
              onClick={() => activeWinner && onPrintSingle(activeWinner)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40 shadow-sm transition"
            >
              <Printer className="h-4 w-4" />
              Print Single Certificate
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onPrintTestAlignment(previewPlaceholder)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                <Crosshair className="h-3.5 w-3.5 text-indigo-600" />
                Test Alignment Page
              </button>

              <button
                type="button"
                disabled={filteredWinners.length === 0}
                onClick={() => onPrintBatch(filteredWinners)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 transition"
              >
                <Layers className="h-3.5 w-3.5" />
                Batch Print ({filteredWinners.length})
              </button>
            </div>
          </div>
        </div>

        {/* Print Calibration Panel */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">
                2. Print Calibration (Auto-Saved)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onCalibrationChange({ ...DEFAULT_CALIBRATION })}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-indigo-700 transition"
              title="Reset calibration to defaults"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>

          <div className="space-y-3.5">
            {/* Top Offset */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label className="font-semibold text-slate-700">Top Offset (mm)</label>
                <input
                  type="number"
                  min={0}
                  max={160}
                  step={0.5}
                  value={calibration.topOffsetMm}
                  onChange={(e) =>
                    updateCal("topOffsetMm", Number(e.target.value) || 0)
                  }
                  className="w-16 rounded border border-slate-200 px-1.5 py-0.5 text-right text-xs font-mono font-semibold"
                />
              </div>
              <input
                type="range"
                min={0}
                max={140}
                step={0.5}
                value={calibration.topOffsetMm}
                onChange={(e) => updateCal("topOffsetMm", Number(e.target.value))}
                className="w-full"
              />
            </div>

            {/* Left Offset */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label className="font-semibold text-slate-700">Left Offset (mm)</label>
                <input
                  type="number"
                  min={0}
                  max={150}
                  step={0.5}
                  value={calibration.leftOffsetMm}
                  onChange={(e) =>
                    updateCal("leftOffsetMm", Number(e.target.value) || 0)
                  }
                  className="w-16 rounded border border-slate-200 px-1.5 py-0.5 text-right text-xs font-mono font-semibold"
                />
              </div>
              <input
                type="range"
                min={0}
                max={120}
                step={0.5}
                value={calibration.leftOffsetMm}
                onChange={(e) => updateCal("leftOffsetMm", Number(e.target.value))}
                className="w-full"
              />
            </div>

            {/* Text Block Width */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label className="font-semibold text-slate-700">
                  Text Block Width (mm)
                </label>
                <input
                  type="number"
                  min={80}
                  max={297}
                  step={1}
                  value={calibration.widthMm}
                  onChange={(e) =>
                    updateCal("widthMm", Number(e.target.value) || 120)
                  }
                  className="w-16 rounded border border-slate-200 px-1.5 py-0.5 text-right text-xs font-mono font-semibold"
                />
              </div>
              <input
                type="range"
                min={100}
                max={280}
                step={1}
                value={calibration.widthMm}
                onChange={(e) => updateCal("widthMm", Number(e.target.value))}
                className="w-full"
              />
            </div>

            {/* Font Size Scale */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label className="font-semibold text-slate-700">
                  Font Size Scale (%)
                </label>
                <input
                  type="number"
                  min={60}
                  max={160}
                  step={1}
                  value={calibration.fontSizeScale}
                  onChange={(e) =>
                    updateCal("fontSizeScale", Number(e.target.value) || 100)
                  }
                  className="w-16 rounded border border-slate-200 px-1.5 py-0.5 text-right text-xs font-mono font-semibold"
                />
              </div>
              <input
                type="range"
                min={60}
                max={150}
                step={1}
                value={calibration.fontSizeScale}
                onChange={(e) => updateCal("fontSizeScale", Number(e.target.value))}
                className="w-full"
              />
            </div>

            {/* Line Height */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label className="font-semibold text-slate-700">Line Height</label>
                <input
                  type="number"
                  min={1.0}
                  max={2.4}
                  step={0.05}
                  value={calibration.lineHeight}
                  onChange={(e) =>
                    updateCal("lineHeight", Number(e.target.value) || 1.55)
                  }
                  className="w-16 rounded border border-slate-200 px-1.5 py-0.5 text-right text-xs font-mono font-semibold"
                />
              </div>
              <input
                type="range"
                min={1.1}
                max={2.3}
                step={0.05}
                value={calibration.lineHeight}
                onChange={(e) => updateCal("lineHeight", Number(e.target.value))}
                className="w-full"
              />
            </div>

            {/* Text Alignment + Serif Font */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Text Alignment
                </label>
                <div className="grid grid-cols-2 rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                  <button
                    type="button"
                    onClick={() => updateCal("textAlign", "center")}
                    className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-semibold transition ${
                      calibration.textAlign === "center"
                        ? "bg-white text-indigo-700 shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <AlignCenter className="h-3.5 w-3.5" />
                    Center
                  </button>
                  <button
                    type="button"
                    onClick={() => updateCal("textAlign", "left")}
                    className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-semibold transition ${
                      calibration.textAlign === "left"
                        ? "bg-white text-indigo-700 shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <AlignLeft className="h-3.5 w-3.5" />
                    Left
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Certificate Font
                </label>
                <select
                  value={calibration.fontFamily}
                  onChange={(e) =>
                    updateCal(
                      "fontFamily",
                      e.target.value as CertificateFontFamily
                    )
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                >
                  <option value="neulis">Neulis</option>
                  <option value="quicksand">Quicksand</option>
                  <option value="playfair">Playfair Display</option>
                  <option value="georgia">Georgia</option>
                  <option value="times">Times New Roman</option>
                </select>
              </div>
            </div>

            {/* Position text wording format (strictly formatting, NOT manual rank override) */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Position Wording Style (Auto-Rank Kept Locked)
              </label>
              <select
                value={calibration.positionLabelStyle}
                onChange={(e) =>
                  updateCal(
                    "positionLabelStyle",
                    e.target.value as PositionLabelStyle
                  )
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
              >
                <option value="place">First Place / Second Place / Third Place</option>
                <option value="prize">First Prize / Second Prize / Third Prize</option>
                <option value="position">First Position / Second Position / Third Position</option>
                <option value="plain">First / Second / Third</option>
              </select>
            </div>

            {/* Optional Full-Certificate Uppercase Toggle */}
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer select-none hover:bg-slate-100 transition">
              <input
                type="checkbox"
                checked={Boolean(calibration.uppercaseFullText)}
                onChange={(e) =>
                  updateCal("uppercaseFullText", e.target.checked)
                }
                className="rounded accent-indigo-600"
              />
              <span>Uppercase Full Certificate Text</span>
            </label>
          </div>
        </div>

        {/* Screen-Only Alignment Guide Image */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">
                3. Screen-Only Alignment Guide
              </h2>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wide text-rose-700 bg-rose-50 border border-rose-200 rounded-full px-2 py-0.5">
              Never Prints
            </span>
          </div>

          <p className="text-xs text-slate-500">
            Upload a scan or photo of your blank pre-printed A4 landscape certificate to align text visually.
          </p>

          <input
            ref={guideInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleGuideUpload(file);
              e.target.value = "";
            }}
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => guideInputRef.current?.click()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              {guideImageDataUrl ? "Replace Blank Scan" : "Upload Blank Certificate"}
            </button>

            {guideImageDataUrl && (
              <>
                <button
                  type="button"
                  onClick={() => setShowGuideImage((v) => !v)}
                  className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
                  title={showGuideImage ? "Hide guide image" : "Show guide image"}
                >
                  {showGuideImage ? (
                    <Eye className="h-4 w-4" />
                  ) : (
                    <EyeOff className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onGuideImageChange(null)}
                  className="rounded-lg border border-red-200 bg-white p-2 text-red-600 hover:bg-red-50"
                  title="Remove guide image"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          {guideImageDataUrl && (
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label className="font-semibold text-slate-700">Guide Opacity</label>
                <span className="font-mono font-semibold text-slate-700">
                  {calibration.guideOpacity}%
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                step={5}
                value={calibration.guideOpacity}
                onChange={(e) => updateCal("guideOpacity", Number(e.target.value))}
                className="w-full"
              />
            </div>
          )}

          {guideStorageWarning && (
            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              This image is large and will stay active for this session only (browser localStorage quota exceeded).
            </p>
          )}
        </div>
      </div>

      {/* Right Panel: Live A4 Landscape 1:1 Scaled Preview */}
      <div className="xl:col-span-8 space-y-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="inline-flex items-center rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">
              A4 LANDSCAPE
            </span>
            <span className="font-mono text-slate-700">297 × 210 mm</span>
            <span className="hidden sm:inline text-slate-400">·</span>
            <span className="hidden sm:inline">
              Zoom: <strong>{Math.round(previewScale * 100)}%</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowScreenGrid((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                showScreenGrid
                  ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Grid className="h-3.5 w-3.5" />
              mm Grid
            </button>
            <button
              type="button"
              onClick={() => setShowTestBoundsPreview((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                showTestBoundsPreview
                  ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              Offset Guides
            </button>
          </div>
        </div>

        {/* Scaled Canvas Wrapper */}
        <div
          ref={previewContainerRef}
          className="rounded-2xl border border-slate-300/80 bg-slate-200/70 p-4 overflow-hidden flex items-center justify-center min-h-[300px]"
        >
          <div
            style={{
              width: `${A4_LANDSCAPE_WIDTH_PX * previewScale}px`,
              height: `${A4_LANDSCAPE_HEIGHT_PX * previewScale}px`,
              position: "relative",
            }}
            className="shadow-2xl ring-1 ring-slate-900/10 bg-white"
          >
            <div
              style={{
                width: `${A4_LANDSCAPE_WIDTH_PX}px`,
                height: `${A4_LANDSCAPE_HEIGHT_PX}px`,
                transform: `scale(${previewScale})`,
                transformOrigin: "top left",
              }}
            >
              <CertificateContent
                participant={previewPlaceholder}
                calibration={calibration}
                templates={templates}
                showTestFrame={showTestBoundsPreview}
                guideImageDataUrl={guideImageDataUrl}
                showGuideImage={showGuideImage}
                showScreenGrid={showScreenGrid}
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
          <p>
            <strong>Print tip:</strong> In the browser print dialog, set{" "}
            <strong>Scale: 100% (Default)</strong>,{" "}
            <strong>Margins: None</strong>, and disable{" "}
            <strong>Headers and footers</strong>.
          </p>
          <p className="text-slate-400">
            Grid, guide photo & UI are automatically stripped during print.
          </p>
        </div>

        {/* Certificate Matter Template Editor */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Certificate Matter Template Editor (Auto-Saved)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Edit the exact certificate wording live. Wrap any text in{" "}
                  <code className="rounded bg-slate-100 px-1 font-mono text-slate-700">
                    **bold**
                  </code>{" "}
                  to emphasize it on screen & print.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleResetTemplate}
              disabled={!isTemplateModified}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Matter to Default
            </button>
          </div>

          {/* Competition Template Switcher */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 pb-2.5">
            <button
              type="button"
              onClick={() => setEditorTemplateKey("hobby")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                editorTemplateKey === "hobby"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
              }`}
            >
              Hobby Challenge
              {templates.hobby !== DEFAULT_CERTIFICATE_TEMPLATES.hobby && (
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    editorTemplateKey === "hobby" ? "bg-amber-300" : "bg-amber-500"
                  }`}
                  title="Customized"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => setEditorTemplateKey("chess")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                editorTemplateKey === "chess"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
              }`}
            >
              Mind Master Chess Competition
              {templates.chess !== DEFAULT_CERTIFICATE_TEMPLATES.chess && (
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    editorTemplateKey === "chess" ? "bg-amber-300" : "bg-amber-500"
                  }`}
                  title="Customized"
                />
              )}
            </button>
          </div>

          {/* Editable Textarea */}
          <textarea
            ref={templateTextareaRef}
            rows={8}
            value={templates[editorTemplateKey]}
            onChange={(e) =>
              onTemplatesChange({
                ...templates,
                [editorTemplateKey]: e.target.value,
              })
            }
            placeholder="Enter certificate body matter..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50/40 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />

          {/* Click-to-Insert Placeholder Chips + Bold helper */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500 mr-1">
                Insert:
              </span>
              {CERTIFICATE_PLACEHOLDERS.map((token) => (
                <button
                  key={token}
                  type="button"
                  onClick={() => insertAtCursor(token)}
                  className="inline-flex items-center rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 font-mono text-[11px] font-semibold text-indigo-700 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition"
                >
                  {token}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => insertAtCursor("", true)}
              title="Wrap selected text in **bold**"
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-800 hover:bg-slate-100 transition"
            >
              <Bold className="h-3 w-3" />
              Bold
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
