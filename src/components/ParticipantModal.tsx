"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Lock, X } from "lucide-react";
import {
  CATEGORIES,
  COMPETITIONS,
  HOBBY_AREAS,
  MAX_MARK,
  isHobbyAllowedForCategory,
  normalizeCompetitionForCategory,
} from "@/lib/constants";
import type { Category, Competition, HobbyArea, Participant } from "@/lib/types";

interface ParticipantModalProps {
  isOpen: boolean;
  editingParticipant: Participant | null;
  defaultCategory?: Category;
  onClose: () => void;
  onSave: (data: Omit<Participant, "id" | "createdAt" | "updatedAt">, editId?: string) => void;
}

export function ParticipantModal({
  isOpen,
  editingParticipant,
  defaultCategory = "Buds",
  onClose,
  onSave,
}: ParticipantModalProps) {
  const [chestNumber, setChestNumber] = useState("");
  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const [unitNumber, setUnitNumber] = useState("");
  const [category, setCategory] = useState<Category>(defaultCategory);
  const [competition, setCompetition] = useState<Competition>(
    normalizeCompetitionForCategory(defaultCategory, "Hobby Challenge")
  );
  const [hobbyArea, setHobbyArea] = useState<HobbyArea | "">("Collection");
  const [marksInput, setMarksInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingParticipant) {
      setChestNumber(editingParticipant.chestNumber || "");
      setName(editingParticipant.name);
      setInstitution(editingParticipant.institution);
      setUnitNumber(editingParticipant.unitNumber);
      setCategory(editingParticipant.category);
      const normComp = normalizeCompetitionForCategory(
        editingParticipant.category,
        editingParticipant.competition
      );
      setCompetition(normComp);
      setHobbyArea(
        normComp === "Mind Master Chess Competition"
          ? ""
          : editingParticipant.hobbyArea || "Collection"
      );
      setMarksInput(
        editingParticipant.marks === null || editingParticipant.marks === undefined
          ? ""
          : String(editingParticipant.marks)
      );
    } else {
      const normComp = normalizeCompetitionForCategory(
        defaultCategory,
        "Hobby Challenge"
      );
      setChestNumber("");
      setName("");
      setInstitution("");
      setUnitNumber("");
      setCategory(defaultCategory);
      setCompetition(normComp);
      setHobbyArea(normComp === "Hobby Challenge" ? "Collection" : "");
      setMarksInput("");
    }
  }, [isOpen, editingParticipant, defaultCategory]);

  if (!isOpen) return null;

  const hobbyAllowed = isHobbyAllowedForCategory(category);
  const isHobbySelected = competition === "Hobby Challenge" && hobbyAllowed;

  const handleCategoryChange = (nextCategory: Category) => {
    setCategory(nextCategory);
    if (nextCategory === "Mentor") {
      // Mentor ONLY allows Mind Master Chess Competition
      setCompetition("Mind Master Chess Competition");
      setHobbyArea("");
    } else if (competition === "Hobby Challenge" && !hobbyArea) {
      setHobbyArea("Collection");
    }
  };

  const handleCompetitionChange = (nextComp: Competition) => {
    if (category === "Mentor") return;
    setCompetition(nextComp);
    if (nextComp === "Mind Master Chess Competition") {
      setHobbyArea("");
    } else if (!hobbyArea) {
      setHobbyArea("Collection");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Please enter the Name of the Cadet.");
      return;
    }
    if (!institution.trim()) {
      setError("Please enter the Name of the Institution.");
      return;
    }
    if (!unitNumber.trim()) {
      setError("Please enter the Prism Unit Number.");
      return;
    }

    const finalComp = normalizeCompetitionForCategory(category, competition);
    const finalHobby: HobbyArea | "" =
      finalComp === "Hobby Challenge" ? hobbyArea || "Collection" : "";

    let parsedMarks: number | null = null;
    if (marksInput.trim() !== "") {
      const num = Number(marksInput);
      if (Number.isNaN(num) || num < 0 || num > MAX_MARK) {
        setError(`Marks must be a number between 0 and ${MAX_MARK}.`);
        return;
      }
      parsedMarks = Math.round(num * 100) / 100;
    }

    onSave(
      {
        chestNumber: chestNumber.trim(),
        name: name.trim(),
        institution: institution.trim(),
        unitNumber: unitNumber.trim(),
        category,
        competition: finalComp,
        hobbyArea: finalHobby,
        marks: parsedMarks,
      },
      editingParticipant?.id
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 no-print">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50/60">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {editingParticipant ? "Edit Participant" : "Add Participant"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Rank positions are calculated 100% automatically from marks (Max: {MAX_MARK}).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                Chest No.
              </label>
              <input
                type="text"
                value={chestNumber}
                onChange={(e) => setChestNumber(e.target.value)}
                placeholder="e.g., B-101"
                autoFocus
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                Name of the Cadet <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Aadhya Krishnan"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                Name of the Institution <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="e.g., Govt UP School, Thiruvannur"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                Prism Unit No. <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={unitNumber}
                onChange={(e) => setUnitNumber(e.target.value)}
                placeholder="e.g., PU-101"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as Category)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                Competition
              </label>
              <select
                value={competition}
                disabled={!hobbyAllowed}
                onChange={(e) => handleCompetitionChange(e.target.value as Competition)}
                className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
                  !hobbyAllowed
                    ? "border-amber-300 bg-amber-50 text-amber-900 cursor-not-allowed font-medium"
                    : "border-slate-300 bg-white text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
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
          </div>

          {!hobbyAllowed && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>
                <strong>Mentor</strong> category allows only{" "}
                <strong>Mind Master Chess Competition</strong>. Hobby Challenge is automatically disabled.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {isHobbySelected ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                  Hobby Area
                </label>
                <select
                  value={hobbyArea}
                  onChange={(e) => setHobbyArea(e.target.value as HobbyArea)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  {HOBBY_AREAS.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex flex-col justify-end">
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
                  No Hobby Area for Chess Competition
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                Marks <span className="text-slate-400 font-normal">(0–{MAX_MARK})</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  max={MAX_MARK}
                  step="any"
                  value={marksInput}
                  onChange={(e) => setMarksInput(e.target.value)}
                  placeholder="Optional"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-14 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">
                  / {MAX_MARK}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 shadow-sm transition"
            >
              {editingParticipant ? "Save Changes" : "Add Participant"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
