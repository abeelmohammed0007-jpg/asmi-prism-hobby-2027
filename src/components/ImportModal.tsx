"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import {
  CATEGORIES,
  COMPETITIONS,
  HOBBY_AREAS,
  isHobbyAllowedForCategory,
  normalizeCompetitionForCategory,
} from "@/lib/constants";
import {
  autoDetectColumns,
  downloadSampleCsv,
  downloadSampleExcel,
  mapRowsToParticipants,
  parseSpreadsheetFile,
  type ParsedWorkbook,
} from "@/lib/excel";
import type {
  Category,
  ColumnMapping,
  Competition,
  HobbyArea,
  Participant,
} from "@/lib/types";

interface ImportModalProps {
  isOpen: boolean;
  defaultCategory?: Category;
  onClose: () => void;
  onImport: (
    participants: Participant[],
    mode: "append" | "replace-categories",
    categoriesToReplace: Category[],
    summaryMessage: string
  ) => void;
}

const EMPTY_MAPPING: ColumnMapping = {
  chestNumber: "",
  name: "",
  institution: "",
  unitNumber: "",
  category: "",
  competition: "",
  hobbyArea: "",
  marks: "",
};

export function ImportModal({
  isOpen,
  defaultCategory = "Buds",
  onClose,
  onImport,
}: ImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [workbook, setWorkbook] = useState<ParsedWorkbook | null>(null);
  const [selectedSheetIndex, setSelectedSheetIndex] = useState(0);
  const [targetCategory, setTargetCategory] = useState<Category>(defaultCategory);
  const [defaultCompetition, setDefaultCompetition] = useState<Competition>(
    normalizeCompetitionForCategory(defaultCategory, "Hobby Challenge")
  );
  const [defaultHobbyArea, setDefaultHobbyArea] = useState<HobbyArea>("Collection");
  const [mapping, setMapping] = useState<ColumnMapping>(EMPTY_MAPPING);
  const [importMode, setImportMode] = useState<"append" | "replace">("append");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setWorkbook(null);
    setSelectedSheetIndex(0);
    setTargetCategory(defaultCategory);
    setDefaultCompetition(
      normalizeCompetitionForCategory(defaultCategory, "Hobby Challenge")
    );
    setDefaultHobbyArea("Collection");
    setMapping(EMPTY_MAPPING);
    setImportMode("append");
  }, [isOpen, defaultCategory]);

  if (!isOpen) return null;

  const activeSheet = workbook?.sheets[selectedSheetIndex] ?? null;
  const hobbyAllowed = isHobbyAllowedForCategory(targetCategory);

  const handleFileSelected = async (file: File) => {
    setError(null);
    setIsLoading(true);
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (parsed.sheets.length === 0) {
        setError("The uploaded file contains no readable sheets.");
        return;
      }
      setWorkbook(parsed);
      setSelectedSheetIndex(0);

      const firstSheet = parsed.sheets[0];
      if (firstSheet.detectedCategory) {
        setTargetCategory(firstSheet.detectedCategory);
        if (firstSheet.detectedCategory === "Mentor") {
          setDefaultCompetition("Mind Master Chess Competition");
        }
      }
      setMapping(autoDetectColumns(firstSheet.headers));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not read the spreadsheet file. Please upload a valid .xlsx, .xls, or .csv file."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSheetChange = (index: number) => {
    setSelectedSheetIndex(index);
    const sheet = workbook?.sheets[index];
    if (!sheet) return;
    setMapping(autoDetectColumns(sheet.headers));
    if (sheet.detectedCategory) {
      setTargetCategory(sheet.detectedCategory);
      if (sheet.detectedCategory === "Mentor") {
        setDefaultCompetition("Mind Master Chess Competition");
      }
    }
  };

  const handleTargetCategoryChange = (cat: Category) => {
    setTargetCategory(cat);
    if (cat === "Mentor") {
      setDefaultCompetition("Mind Master Chess Competition");
    }
  };

  const handleSingleSheetImport = () => {
    if (!activeSheet) return;
    if (!mapping.name) {
      setError("Please map the 'Name of the Cadet' column before importing.");
      return;
    }

    const items = mapRowsToParticipants(
      activeSheet.rows,
      mapping,
      targetCategory,
      normalizeCompetitionForCategory(targetCategory, defaultCompetition),
      defaultHobbyArea
    );

    if (items.length === 0) {
      setError("No valid participant rows found in the selected sheet.");
      return;
    }

    const msg =
      importMode === "replace"
        ? `Replaced ${targetCategory} with ${items.length} imported participant${items.length === 1 ? "" : "s"}.`
        : `Imported ${items.length} participant${items.length === 1 ? "" : "s"} into ${targetCategory}.`;

    onImport(
      items,
      importMode === "replace" ? "replace-categories" : "append",
      [targetCategory],
      msg
    );
    onClose();
  };

  const handleMultiSheetAutoImport = () => {
    if (!workbook || workbook.categorySheets.length === 0) return;
    const allItems: Participant[] = [];
    const replacedCategories: Category[] = [];
    const breakdown: string[] = [];

    for (const { sheet, category } of workbook.categorySheets) {
      const autoMap = autoDetectColumns(sheet.headers);
      if (!autoMap.name) continue;
      const fallbackComp = normalizeCompetitionForCategory(
        category,
        category === "Mentor" ? "Mind Master Chess Competition" : "Hobby Challenge"
      );
      const items = mapRowsToParticipants(
        sheet.rows,
        autoMap,
        category,
        fallbackComp,
        defaultHobbyArea
      );
      if (items.length > 0) {
        allItems.push(...items);
        replacedCategories.push(category);
        breakdown.push(`${category}: ${items.length}`);
      }
    }

    if (allItems.length === 0) {
      setError(
        "Could not auto-detect a 'Name' column in the category-named sheets. Please import each sheet manually below."
      );
      return;
    }

    const actionWord = importMode === "replace" ? "Replaced & imported" : "Auto-imported";
    onImport(
      allItems,
      importMode === "replace" ? "replace-categories" : "append",
      replacedCategories,
      `${actionWord} ${allItems.length} participants across ${replacedCategories.length} sheets (${breakdown.join(", ")}).`
    );
    onClose();
  };

  const previewRows = activeSheet
    ? mapRowsToParticipants(
        activeSheet.rows.slice(0, 5),
        mapping,
        targetCategory,
        normalizeCompetitionForCategory(targetCategory, defaultCompetition),
        defaultHobbyArea
      )
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 no-print">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Import Excel / CSV Participants
              </h2>
              <p className="text-xs text-slate-500">
                Supports `.xlsx`, `.xls`, `.csv`, column mapping, 5-row preview, and 1-click multi-sheet auto-import.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition"
            aria-label="Close import modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Upload Zone + Sample Templates */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) void handleFileSelected(dropped);
              }}
              className="lg:col-span-2 cursor-pointer rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 hover:bg-indigo-50 hover:border-indigo-400 transition p-5 flex flex-col items-center justify-center text-center"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileSelected(file);
                  e.target.value = "";
                }}
              />
              <Upload className="h-7 w-7 text-indigo-600 mb-2" />
              <p className="text-sm font-semibold text-slate-900">
                {workbook
                  ? `Loaded: ${workbook.fileName} (click to replace)`
                  : "Click to choose or drag & drop Excel / CSV file"}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Tip: Name Excel sheets <span className="font-medium">Buds, Butterfly, Flower, Junior, Mentor</span> for 1-click import
              </p>
              {isLoading && (
                <p className="text-xs font-medium text-indigo-700 mt-2">
                  Reading spreadsheet…
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Sample Templates
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Download ready-made templates with the exact columns and category sheets.
                </p>
              </div>
              <div className="space-y-2 mt-3">
                <button
                  type="button"
                  onClick={downloadSampleExcel}
                  className="w-full flex items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  Sample Multi-Sheet (.xlsx)
                </button>
                <button
                  type="button"
                  onClick={downloadSampleCsv}
                  className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  Sample Sheet (.csv)
                </button>
              </div>
            </div>
          </div>

          {/* 1-Click Multi-Sheet Auto-Import Banner */}
          {workbook && workbook.categorySheets.length > 0 && (
            <div className="rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-emerald-600 p-2 text-white shrink-0">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-emerald-950">
                    Multi-Sheet Auto-Import Detected ({workbook.categorySheets.length} category sheets)
                  </h3>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {workbook.categorySheets.map(({ sheet, category }) => (
                      <span
                        key={sheet.name}
                        className="inline-flex items-center gap-1 rounded-full bg-white border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800"
                      >
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        {category} ({sheet.rows.length} rows)
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleMultiSheetAutoImport}
                className="shrink-0 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 shadow-sm transition"
              >
                <Sparkles className="h-4 w-4" />
                1-Click Import All Sheets
              </button>
            </div>
          )}

          {/* Import Mode */}
          {workbook && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Import Behavior
              </span>
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === "append"}
                    onChange={() => setImportMode("append")}
                    className="accent-indigo-600"
                  />
                  <span className="text-slate-800 font-medium">
                    Append to existing participants
                  </span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === "replace"}
                    onChange={() => setImportMode("replace")}
                    className="accent-indigo-600"
                  />
                  <span className="text-slate-800 font-medium">
                    Replace only the selected category ({targetCategory})
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* Single-Sheet Configuration & Column Mapping */}
          {activeSheet && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {workbook && workbook.sheets.length > 1 && (
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
                      Worksheet
                    </label>
                    <select
                      value={selectedSheetIndex}
                      onChange={(e) => handleSheetChange(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      {workbook.sheets.map((s, idx) => (
                        <option key={s.name} value={idx}>
                          {s.name} ({s.rows.length} rows)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
                    Target Category
                  </label>
                  <select
                    value={targetCategory}
                    onChange={(e) =>
                      handleTargetCategoryChange(e.target.value as Category)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
                    Default Competition
                  </label>
                  <select
                    value={
                      hobbyAllowed
                        ? defaultCompetition
                        : "Mind Master Chess Competition"
                    }
                    disabled={!hobbyAllowed}
                    onChange={(e) =>
                      setDefaultCompetition(e.target.value as Competition)
                    }
                    className={`w-full rounded-lg border px-3 py-2 text-sm ${
                      !hobbyAllowed
                        ? "border-amber-300 bg-amber-50 text-amber-900 cursor-not-allowed font-medium"
                        : "border-slate-300 bg-white text-slate-900"
                    }`}
                  >
                    {COMPETITIONS.map((comp) => (
                      <option
                        key={comp}
                        value={comp}
                        disabled={!hobbyAllowed && comp === "Hobby Challenge"}
                      >
                        {comp}
                      </option>
                    ))}
                  </select>
                </div>

                {hobbyAllowed && defaultCompetition === "Hobby Challenge" && (
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
                      Fallback Hobby Area
                    </label>
                    <select
                      value={defaultHobbyArea}
                      onChange={(e) =>
                        setDefaultHobbyArea(e.target.value as HobbyArea)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      {HOBBY_AREAS.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {!hobbyAllowed && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span>
                    All rows imported into <strong>Mentor</strong> will be automatically assigned to{" "}
                    <strong>Mind Master Chess Competition</strong> (Hobby Area cleared).
                  </span>
                </div>
              )}

              {/* Column Mapping Grid */}
              <div className="rounded-xl border border-slate-200 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 mb-3">
                  Column Mapping (Auto-Detected from &ldquo;{activeSheet.name}&rdquo;)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {(
                    [
                      { key: "chestNumber", label: "Chest No." },
                      { key: "name", label: "Name of the Cadet *", required: true },
                      { key: "institution", label: "Name of the Institution" },
                      { key: "unitNumber", label: "Prism Unit No." },
                      { key: "category", label: "Category (optional)" },
                      { key: "competition", label: "Competition (optional)" },
                      { key: "hobbyArea", label: "Hobby Area (optional)" },
                      { key: "marks", label: "Marks (optional)" },
                    ] as const
                  ).map((field) => (
                    <div key={field.key}>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {field.label}
                      </label>
                      <select
                        value={mapping[field.key]}
                        onChange={(e) =>
                          setMapping((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        className={`w-full rounded-lg border px-2.5 py-1.5 text-sm bg-white ${
                          field.key === "name" && !mapping.name
                            ? "border-amber-400 bg-amber-50/40"
                            : "border-slate-300"
                        }`}
                      >
                        <option value="">— Not mapped —</option>
                        {activeSheet.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* 5-Row Preview */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                    Preview (First {Math.min(5, activeSheet.rows.length)} of{" "}
                    {activeSheet.rows.length} rows)
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    Marks outside 0–100 are skipped cleanly
                  </span>
                </div>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <th className="py-2 px-3 text-left font-semibold">Chest No.</th>
                        <th className="py-2 px-3 text-left font-semibold">Cadet Name</th>
                        <th className="py-2 px-3 text-left font-semibold">Institution</th>
                        <th className="py-2 px-3 text-left font-semibold">Unit</th>
                        <th className="py-2 px-3 text-left font-semibold">Category</th>
                        <th className="py-2 px-3 text-left font-semibold">Competition</th>
                        <th className="py-2 px-3 text-left font-semibold">Hobby Area</th>
                        <th className="py-2 px-3 text-right font-semibold">Marks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={8}
                            className="py-6 text-center text-slate-400"
                          >
                            Map the &ldquo;Name of the Cadet&rdquo; column to preview rows.
                          </td>
                        </tr>
                      ) : (
                        previewRows.map((row, idx) => (
                          <tr
                            key={idx}
                            className="border-b last:border-b-0 border-slate-100"
                          >
                            <td className="py-2 px-3 font-mono font-semibold text-slate-700 whitespace-nowrap">
                              {row.chestNumber || "—"}
                            </td>
                            <td className="py-2 px-3 font-medium text-slate-900">
                              {row.name}
                            </td>
                            <td className="py-2 px-3 text-slate-600">
                              {row.institution || "—"}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-600">
                              {row.unitNumber || "—"}
                            </td>
                            <td className="py-2 px-3 text-slate-700">
                              {row.category}
                            </td>
                            <td className="py-2 px-3 text-slate-700">
                              {row.competition === "Mind Master Chess Competition"
                                ? "Chess"
                                : "Hobby Challenge"}
                            </td>
                            <td className="py-2 px-3 text-slate-600">
                              {row.hobbyArea || "—"}
                            </td>
                            <td className="py-2 px-3 text-right font-semibold text-slate-800">
                              {row.marks !== null ? `${row.marks} / 100` : "—"}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!activeSheet || !mapping.name}
            onClick={handleSingleSheetImport}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm transition"
          >
            {activeSheet
              ? `Import "${activeSheet.name}" (${activeSheet.rows.length} rows)`
              : "Import Selected Sheet"}
          </button>
        </div>
      </div>
    </div>
  );
}
