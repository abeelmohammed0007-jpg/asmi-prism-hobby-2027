"use client";

import {
  DEFAULT_CERTIFICATE_TEMPLATES,
  formatPositionForCertificate,
} from "@/lib/constants";
import type {
  CertificateTemplates,
  PrintCalibration,
  RankedParticipant,
} from "@/lib/types";

interface CertificateContentProps {
  participant: RankedParticipant;
  calibration: PrintCalibration;
  templates?: CertificateTemplates;
  showTestFrame?: boolean;
  guideImageDataUrl?: string | null;
  showGuideImage?: boolean;
  showScreenGrid?: boolean;
}

/**
 * Safely renders inline **bold** segments without using dangerouslySetInnerHTML.
 */
function renderBoldSegments(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*\n]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-slate-950">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function replacePlaceholders(
  raw: string,
  values: Record<string, string>
): string {
  return raw.replace(
    /\{(NAME|INSTITUTION|UNIT|POSITION|HOBBY_AREA|CATEGORY)\}/g,
    (match) => values[match] ?? match
  );
}

export function CertificateContent({
  participant,
  calibration,
  templates = DEFAULT_CERTIFICATE_TEMPLATES,
  showTestFrame = false,
  guideImageDataUrl = null,
  showGuideImage = false,
  showScreenGrid = false,
}: CertificateContentProps) {
  const fontClass =
    calibration.fontFamily === "neulis"
      ? "font-neulis"
      : calibration.fontFamily === "quicksand"
        ? "cert-font-quicksand"
        : calibration.fontFamily === "georgia"
          ? "cert-font-georgia"
          : calibration.fontFamily === "times"
            ? "cert-font-times"
            : "cert-font-playfair";

  const inlineFontFamily =
    calibration.fontFamily === "neulis"
      ? '"Neulis", "Neulis Sans", "Neulis Alt", var(--font-quicksand), sans-serif'
      : calibration.fontFamily === "quicksand"
        ? 'var(--font-quicksand), "Quicksand", sans-serif'
        : undefined;

  const scale = calibration.fontSizeScale / 100;
  const isChess = participant.competition === "Mind Master Chess Competition";
  const positionLabel = participant.position
    ? formatPositionForCertificate(
        participant.position,
        calibration.positionLabelStyle
      )
    : "Participation";

  const alignClass =
    calibration.textAlign === "left" ? "text-left" : "text-center";

  return (
    <div
      className="certificate-print-page relative bg-white overflow-hidden select-none"
      style={{ width: "297mm", height: "210mm" }}
    >
      {/* Screen-only Alignment Guide Image (NEVER prints) */}
      {showGuideImage && guideImageDataUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={guideImageDataUrl}
          alt="Pre-printed certificate alignment guide"
          className="cert-guide-image pointer-events-none absolute inset-0 h-full w-full object-fill"
          style={{ opacity: calibration.guideOpacity / 100 }}
        />
      )}

      {/* Screen-only Millimeter Grid Overlay (NEVER prints) */}
      {showScreenGrid && (
        <div
          className="cert-screen-only pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(79, 70, 229, 0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(79, 70, 229, 0.14) 1px, transparent 1px), linear-gradient(to right, rgba(79, 70, 229, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(79, 70, 229, 0.06) 1px, transparent 1px)",
            backgroundSize: "10mm 10mm, 10mm 10mm, 5mm 5mm, 5mm 5mm",
          }}
        />
      )}

      {/* Optional corner registration marks for Test Alignment Page ONLY */}
      {showTestFrame && (
        <div className="test-alignment-only pointer-events-none absolute inset-0">
          {/* Top-left registration */}
          <div className="absolute left-[5mm] top-[5mm] h-[10mm] w-[10mm] border-l border-t border-slate-500" />
          {/* Top-right registration */}
          <div className="absolute right-[5mm] top-[5mm] h-[10mm] w-[10mm] border-r border-t border-slate-500" />
          {/* Bottom-left registration */}
          <div className="absolute bottom-[5mm] left-[5mm] h-[10mm] w-[10mm] border-b border-l border-slate-500" />
          {/* Bottom-right registration */}
          <div className="absolute bottom-[5mm] right-[5mm] h-[10mm] w-[10mm] border-b border-r border-slate-500" />
          {/* Vertical center hairline */}
          <div className="absolute bottom-0 left-1/2 top-0 w-0 border-l border-dashed border-slate-300" />
          {/* Calibration info stamp */}
          <div
            className="absolute bottom-[6mm] left-1/2 -translate-x-1/2 font-mono text-slate-600 whitespace-nowrap"
            style={{ fontSize: "2.8mm" }}
          >
            TEST ALIGNMENT · A4 LANDSCAPE (297 × 210 mm) · Top: {calibration.topOffsetMm}mm · Left: {calibration.leftOffsetMm}mm · Width: {calibration.widthMm}mm · Scale: {calibration.fontSizeScale}% · Line Height: {calibration.lineHeight}
          </div>
          {/* Offset crosshair arrows from top & left edges */}
          <div
            className="absolute border-l border-dashed border-indigo-400"
            style={{
              left: `${calibration.leftOffsetMm}mm`,
              top: 0,
              height: `${calibration.topOffsetMm}mm`,
            }}
          />
          <div
            className="absolute border-t border-dashed border-indigo-400"
            style={{
              top: `${calibration.topOffsetMm}mm`,
              left: 0,
              width: `${calibration.leftOffsetMm}mm`,
            }}
          />
        </div>
      )}

      {/* Calibrated Certificate Text Block (No pre-printed headings) */}
      <div
        className={`${fontClass} ${alignClass} ${
          calibration.uppercaseFullText ? "uppercase" : ""
        } absolute text-slate-950 ${
          showTestFrame ? "outline-1 outline-dashed outline-indigo-500" : ""
        }`}
        style={{
          top: `${calibration.topOffsetMm}mm`,
          left: `${calibration.leftOffsetMm}mm`,
          width: `${calibration.widthMm}mm`,
          lineHeight: calibration.lineHeight,
          ...(inlineFontFamily ? { fontFamily: inlineFontFamily } : {}),
        }}
      >
        {/* Editable Certificate Matter (Placeholders + **bold** syntax) */}
        {(() => {
          const activeTemplate = isChess ? templates.chess : templates.hobby;
          const placeholderValues: Record<string, string> = {
            "{NAME}": participant.name.toUpperCase(),
            "{INSTITUTION}": participant.institution.toUpperCase(),
            "{UNIT}": participant.unitNumber.toUpperCase(),
            "{POSITION}": positionLabel.toUpperCase(),
            "{HOBBY_AREA}": (participant.hobbyArea || "").toUpperCase(),
            "{CATEGORY}": participant.category.toUpperCase(),
          };

          const rawLines = activeTemplate.replace(/\r\n/g, "\n").split("\n");

          return rawLines.map((rawLine, idx) => {
            const trimmed = rawLine.trim();
            if (!trimmed) {
              return null;
            }

            const nextLine = rawLines[idx + 1];
            const hasBlankAfter = nextLine !== undefined && nextLine.trim() === "";
            const isLastNonEmpty = rawLines
              .slice(idx + 1)
              .every((l) => l.trim() === "");

            const isNameLine =
              trimmed === "{NAME}" || trimmed === "**{NAME}**";
            const isStandaloneIntro =
              trimmed.length <= 40 && /^this is to proudly certify/i.test(trimmed);
            const isCongratsLine = /^we congratulate/i.test(trimmed);

            const resolved = replacePlaceholders(trimmed, placeholderValues);

            let fontSizeMm = 4.35 * scale;
            let extraClass = "text-slate-900";
            let marginBottomMm = hasBlankAfter ? 4.8 * scale : 3.6 * scale;
            let lineHeightVal: number | undefined = undefined;

            if (isNameLine) {
              fontSizeMm = 7.4 * scale;
              extraClass = "font-bold text-slate-950 tracking-[0.03em]";
              lineHeightVal = 1.2;
              marginBottomMm = hasBlankAfter ? 4.0 * scale : 2.5 * scale;
            } else if (isStandaloneIntro) {
              fontSizeMm = 4.2 * scale;
              extraClass = "italic text-slate-800";
              marginBottomMm = hasBlankAfter ? 3.8 * scale : 2.4 * scale;
            } else if (isCongratsLine) {
              fontSizeMm = 4.1 * scale;
              extraClass = "italic text-slate-800";
              marginBottomMm = hasBlankAfter ? 3.6 * scale : 2.6 * scale;
            }

            if (isLastNonEmpty) {
              marginBottomMm = 0;
            }

            return (
              <p
                key={idx}
                className={extraClass}
                style={{
                  fontSize: `${fontSizeMm}mm`,
                  lineHeight: lineHeightVal,
                  marginBottom: `${marginBottomMm}mm`,
                }}
              >
                {renderBoldSegments(resolved)}
              </p>
            );
          });
        })()}
      </div>
    </div>
  );
}
