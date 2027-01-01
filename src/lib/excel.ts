import * as XLSX from "xlsx";
import {
  CATEGORIES,
  HOBBY_AREAS,
  MAX_MARK,
  normalizeCompetitionForCategory,
} from "./constants";
import { computeRankings, formatMarks, parseMarkValue } from "./ranking";
import { createId } from "./storage";
import type {
  Category,
  ColumnMapping,
  Competition,
  HobbyArea,
  Participant,
} from "./types";

export interface ParsedSheet {
  name: string;
  headers: string[];
  rows: Record<string, unknown>[];
  detectedCategory: Category | null;
}

export interface ParsedWorkbook {
  fileName: string;
  sheets: ParsedSheet[];
  categorySheets: { sheet: ParsedSheet; category: Category }[];
}

export function matchCategoryName(raw: string): Category | null {
  const cleaned = raw.trim().toLowerCase();
  for (const cat of CATEGORIES) {
    if (cleaned === cat.toLowerCase()) return cat;
  }
  for (const cat of CATEGORIES) {
    if (cleaned.includes(cat.toLowerCase())) return cat;
  }
  return null;
}

export function matchCompetition(
  raw: unknown,
  category: Category,
  fallback: Competition
): Competition {
  if (category === "Mentor") return "Mind Master Chess Competition";
  const str = String(raw ?? "").trim().toLowerCase();
  if (!str) return fallback;
  if (str.includes("chess") || str.includes("mind master")) {
    return "Mind Master Chess Competition";
  }
  if (str.includes("hobby")) {
    return "Hobby Challenge";
  }
  return fallback;
}

export function matchHobbyArea(
  raw: unknown,
  competition: Competition
): HobbyArea | "" {
  if (competition === "Mind Master Chess Competition") return "";
  const str = String(raw ?? "").trim().toLowerCase();
  if (!str) return "";
  for (const area of HOBBY_AREAS) {
    if (str === area.toLowerCase()) return area;
  }
  if (str.includes("collect")) return "Collection";
  if (str.includes("creative") || str.includes("art") || str.includes("craft")) {
    return "Creative Arts";
  }
  if (str.includes("nature") || str.includes("eco") || str.includes("plant") || str.includes("green")) {
    return "Nature Related";
  }
  if (str.includes("life") || str.includes("skill") || str.includes("cook") || str.includes("stitch")) {
    return "Life Skill";
  }
  return "";
}

export function autoDetectColumns(headers: string[]): ColumnMapping {
  const find = (patterns: RegExp[]) => {
    for (const pattern of patterns) {
      const match = headers.find((h) => pattern.test(h.trim()));
      if (match) return match;
    }
    return "";
  };

  return {
    chestNumber: find([
      /^chest\s*(no\.?|number|#)?$/i,
      /chest\s*(no\.?|number|#)/i,
      /reg\.?\s*(no\.?|number|#)/i,
      /roll\.?\s*(no\.?|number|#)/i,
      /\bchest\b/i,
      /\bcode\b/i,
    ]),
    name: find([
      /^(cadet\s*)?name$/i,
      /name\s*of\s*(the\s*)?(cadet|student|participant)/i,
      /participant/i,
      /student/i,
      /cadet/i,
      /name/i,
    ]),
    institution: find([
      /^(name\s*of\s*(the\s*)?)?institution$/i,
      /school/i,
      /college/i,
      /madrasa/i,
      /institution/i,
    ]),
    unitNumber: find([
      /prism\s*unit/i,
      /unit\s*(no\.?|number|#)/i,
      /^unit$/i,
      /unit/i,
    ]),
    category: find([
      /^category$/i,
      /^(cadet\s*)?category$/i,
      /\bcategory\b(?!.*sub)/i,
      /^section$/i,
      /^group$/i,
    ]),
    competition: find([/competition/i, /event/i, /contest/i, /programme|program/i]),
    hobbyArea: find([
      /hobby\s*area/i,
      /hobby/i,
      /area/i,
      /sub[\s-]*category/i,
      /item/i,
      /discipline/i,
    ]),
    marks: find([
      /marks?\s*(\/\s*100)?/i,
      /score/i,
      /point/i,
      /total/i,
      /grade/i,
    ]),
  };
}

export async function parseSpreadsheetFile(file: File): Promise<ParsedWorkbook> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });

  const sheets: ParsedSheet[] = [];
  for (const sheetName of workbook.SheetNames) {
    const ws = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
      defval: "",
      raw: false,
    });
    // Collect headers preserving order from the sheet itself
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: "",
    });
    const headerRow = (matrix[0] ?? [])
      .map((cell) => String(cell ?? "").trim())
      .filter((h) => h.length > 0);
    const derivedHeaders =
      headerRow.length > 0
        ? headerRow
        : rows.length > 0
          ? Object.keys(rows[0])
          : [];

    // Filter completely empty rows
    const nonEmptyRows = rows.filter((row) =>
      Object.values(row).some((val) => String(val ?? "").trim() !== "")
    );

    sheets.push({
      name: sheetName,
      headers: derivedHeaders,
      rows: nonEmptyRows,
      detectedCategory: matchCategoryName(sheetName),
    });
  }

  const categorySheets: { sheet: ParsedSheet; category: Category }[] = [];
  for (const sheet of sheets) {
    if (sheet.detectedCategory && sheet.rows.length > 0) {
      categorySheets.push({ sheet, category: sheet.detectedCategory });
    }
  }

  return {
    fileName: file.name,
    sheets,
    categorySheets,
  };
}

export function mapRowsToParticipants(
  rows: Record<string, unknown>[],
  mapping: ColumnMapping,
  targetCategory: Category,
  defaultCompetition: Competition,
  defaultHobbyArea: HobbyArea | ""
): Participant[] {
  const now = Date.now();
  const result: Participant[] = [];

  for (const row of rows) {
    const name = mapping.name ? String(row[mapping.name] ?? "").trim() : "";
    if (!name) continue;

    const chestNumber = mapping.chestNumber
      ? String(row[mapping.chestNumber] ?? "").trim()
      : "";
    const institution = mapping.institution
      ? String(row[mapping.institution] ?? "").trim()
      : "";
    const unitNumber = mapping.unitNumber
      ? String(row[mapping.unitNumber] ?? "").trim()
      : "";

    const rawCategory = mapping.category ? String(row[mapping.category] ?? "") : "";
    const category: Category = matchCategoryName(rawCategory) ?? targetCategory;

    const rawComp = mapping.competition ? row[mapping.competition] : "";
    const competition = normalizeCompetitionForCategory(
      category,
      matchCompetition(rawComp, category, defaultCompetition)
    );

    let hobbyArea: HobbyArea | "" = "";
    if (competition === "Hobby Challenge") {
      const rawHobby = mapping.hobbyArea ? row[mapping.hobbyArea] : "";
      hobbyArea =
        matchHobbyArea(rawHobby, competition) || defaultHobbyArea || "Collection";
    }

    const marks = mapping.marks ? parseMarkValue(row[mapping.marks]) : null;

    result.push({
      id: createId(),
      chestNumber,
      name,
      institution,
      unitNumber,
      category,
      competition,
      hobbyArea,
      marks,
      createdAt: now,
      updatedAt: now,
    });
  }

  return result;
}

export function exportAllToExcel(participants: Participant[]): void {
  const { rankedMap, meritWinners } = computeRankings(participants);
  const wb = XLSX.utils.book_new();

  // Sheet 1: Merit List summary
  const meritRows = meritWinners.map((w, idx) => ({
    "Sl No": idx + 1,
    "Chest No": w.chestNumber || "",
    Category: w.category,
    Competition: w.competition,
    "Hobby Area": w.hobbyArea || "—",
    Position: w.position || "",
    Tied: w.isTied ? "Yes" : "No",
    "Name of the Cadet": w.name,
    Institution: w.institution,
    "Prism Unit Number": w.unitNumber,
    "Marks (Out of 100)": w.marks ?? "",
    "Score Display": formatMarks(w.marks),
  }));
  const meritWs = XLSX.utils.json_to_sheet(meritRows);
  XLSX.utils.book_append_sheet(wb, meritWs, "Merit List");

  // Sheet 2: All Participants
  const allRows = participants.map((p, idx) => {
    const ranked = rankedMap.get(p.id);
    return {
      "Sl No": idx + 1,
      "Chest No": p.chestNumber || "",
      "Name of the Cadet": p.name,
      Institution: p.institution,
      "Prism Unit Number": p.unitNumber,
      Category: p.category,
      Competition: p.competition,
      "Hobby Area": p.hobbyArea || "",
      "Marks / 100": p.marks ?? "",
      "Auto Position": ranked?.position || "",
    };
  });
  const allWs = XLSX.utils.json_to_sheet(allRows);
  XLSX.utils.book_append_sheet(wb, allWs, "All Participants");

  // Per-category sheets for easy re-import & printing
  for (const cat of CATEGORIES) {
    const catRows = participants
      .filter((p) => p.category === cat)
      .map((p) => {
        const ranked = rankedMap.get(p.id);
        return {
          "Chest No": p.chestNumber || "",
          "Name of the Cadet": p.name,
          Institution: p.institution,
          "Prism Unit Number": p.unitNumber,
          Competition: p.competition,
          "Hobby Area": p.hobbyArea || "",
          [`Marks (Max ${MAX_MARK})`]: p.marks ?? "",
          "Auto Position": ranked?.position || "",
        };
      });
    const ws = XLSX.utils.json_to_sheet(
      catRows.length > 0
        ? catRows
        : [
            {
              "Chest No": "",
              "Name of the Cadet": "",
              Institution: "",
              "Prism Unit Number": "",
              Competition:
                cat === "Mentor"
                  ? "Mind Master Chess Competition"
                  : "Hobby Challenge",
              "Hobby Area": "",
              [`Marks (Max ${MAX_MARK})`]: "",
              "Auto Position": "",
            },
          ]
    );
    XLSX.utils.book_append_sheet(wb, ws, cat);
  }

  XLSX.writeFile(
    wb,
    `ASMI-Prism-Hobby-Challenge-2027-${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}

export function downloadSampleExcel(): void {
  const wb = XLSX.utils.book_new();

  const sampleByCategory: Record<Category, Record<string, string>[]> = {
    Buds: [
      {
        "Chest No.": "B-101",
        "Name of the Cadet": "Aadhya Krishnan",
        "Name of the Institution": "Govt UP School, Thiruvannur",
        "Prism Unit No.": "PU-101",
        Category: "Buds",
        Competition: "Hobby Challenge",
        "Hobby Area": "Collection",
        Marks: "",
      },
      {
        "Chest No.": "B-102",
        "Name of the Cadet": "Riyan Fathima",
        "Name of the Institution": "ALPS Kozhikode South",
        "Prism Unit No.": "PU-104",
        Category: "Buds",
        Competition: "Hobby Challenge",
        "Hobby Area": "Creative Arts",
        Marks: "",
      },
      {
        "Chest No.": "B-103",
        "Name of the Cadet": "Dev Narayan",
        "Name of the Institution": "GUPS Kallai",
        "Prism Unit No.": "PU-108",
        Category: "Buds",
        Competition: "Mind Master Chess Competition",
        "Hobby Area": "",
        Marks: "",
      },
    ],
    Butterfly: [
      {
        "Chest No.": "BT-201",
        "Name of the Cadet": "Hana Mariyam",
        "Name of the Institution": "Govt HSS Meenchanda",
        "Prism Unit No.": "PU-202",
        Category: "Butterfly",
        Competition: "Hobby Challenge",
        "Hobby Area": "Nature Related",
        Marks: "",
      },
      {
        "Chest No.": "BT-202",
        "Name of the Cadet": "Karthik Suresh",
        "Name of the Institution": "BEMUP School, Kozhikode",
        "Prism Unit No.": "PU-205",
        Category: "Butterfly",
        Competition: "Mind Master Chess Competition",
        "Hobby Area": "",
        Marks: "",
      },
    ],
    Flower: [
      {
        "Chest No.": "F-301",
        "Name of the Cadet": "Neha Lakshmi",
        "Name of the Institution": "Govt UP School, Thiruvannur",
        "Prism Unit No.": "PU-301",
        Category: "Flower",
        Competition: "Hobby Challenge",
        "Hobby Area": "Life Skill",
        Marks: "",
      },
      {
        "Chest No.": "F-302",
        "Name of the Cadet": "Ameen Rashid",
        "Name of the Institution": "GHSS Karaparamba",
        "Prism Unit No.": "PU-307",
        Category: "Flower",
        Competition: "Mind Master Chess Competition",
        "Hobby Area": "",
        Marks: "",
      },
    ],
    Junior: [
      {
        "Chest No.": "J-401",
        "Name of the Cadet": "Sreehari Menon",
        "Name of the Institution": "Govt Model HSS, Kozhikode",
        "Prism Unit No.": "PU-401",
        Category: "Junior",
        Competition: "Hobby Challenge",
        "Hobby Area": "Creative Arts",
        Marks: "",
      },
      {
        "Chest No.": "J-402",
        "Name of the Cadet": "Fida Nasreen",
        "Name of the Institution": "CHMKM HSS, Koduvally",
        "Prism Unit No.": "PU-409",
        Category: "Junior",
        Competition: "Mind Master Chess Competition",
        "Hobby Area": "",
        Marks: "",
      },
    ],
    Mentor: [
      {
        "Chest No.": "M-501",
        "Name of the Cadet": "Arjun Vijayan",
        "Name of the Institution": "Govt UP School, Thiruvannur",
        "Prism Unit No.": "PU-501",
        Category: "Mentor",
        Competition: "Mind Master Chess Competition",
        "Hobby Area": "",
        Marks: "",
      },
      {
        "Chest No.": "M-502",
        "Name of the Cadet": "Salma Banu",
        "Name of the Institution": "GHSS Medical College Campus",
        "Prism Unit No.": "PU-504",
        Category: "Mentor",
        Competition: "Mind Master Chess Competition",
        "Hobby Area": "",
        Marks: "",
      },
    ],
  };

  for (const cat of CATEGORIES) {
    const ws = XLSX.utils.json_to_sheet(sampleByCategory[cat]);
    XLSX.utils.book_append_sheet(wb, ws, cat);
  }

  XLSX.writeFile(wb, "ASMI-Prism-2027-Sample-MultiSheet.xlsx");
}

export function downloadSampleCsv(): void {
  const rows = [
    [
      "Chest No.",
      "Name of the Cadet",
      "Name of the Institution",
      "Prism Unit No.",
      "Category",
      "Competition",
      "Hobby Area",
      "Marks",
    ],
    [
      "B-101",
      "Aadhya Krishnan",
      "Govt UP School, Thiruvannur",
      "PU-101",
      "Buds",
      "Hobby Challenge",
      "Collection",
      "",
    ],
    [
      "B-102",
      "Riyan Fathima",
      "ALPS Kozhikode South",
      "PU-104",
      "Butterfly",
      "Hobby Challenge",
      "Creative Arts",
      "",
    ],
    [
      "M-501",
      "Arjun Vijayan",
      "Govt UP School, Thiruvannur",
      "PU-501",
      "Mentor",
      "Mind Master Chess Competition",
      "",
      "",
    ],
  ];
  const csv = rows
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "ASMI-Prism-2027-Sample.csv";
  a.click();
  URL.revokeObjectURL(url);
}
