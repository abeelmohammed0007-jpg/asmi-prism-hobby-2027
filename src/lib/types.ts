export type Category = "Buds" | "Butterfly" | "Flower" | "Junior" | "Mentor";

export type Competition = "Hobby Challenge" | "Mind Master Chess Competition";

export type HobbyArea =
  | "Collection"
  | "Creative Arts"
  | "Nature Related"
  | "Life Skill";

export type RankPosition = "First" | "Second" | "Third";

export interface Participant {
  id: string;
  chestNumber: string;
  name: string;
  institution: string;
  unitNumber: string;
  category: Category;
  competition: Competition;
  hobbyArea: HobbyArea | "";
  marks: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface RankedParticipant extends Participant {
  position: RankPosition | null;
  groupKey: string;
  isTied: boolean;
}

export interface MeritGroup {
  groupKey: string;
  category: Category;
  competition: Competition;
  hobbyArea: HobbyArea | "";
  title: string;
  winners: RankedParticipant[];
  totalParticipants: number;
  marksEnteredCount: number;
}

export type CertificateFontFamily =
  | "neulis"
  | "quicksand"
  | "playfair"
  | "georgia"
  | "times";

export type PositionLabelStyle = "place" | "prize" | "position" | "plain";

export interface PrintCalibration {
  calibrationVersion?: number;
  topOffsetMm: number;
  leftOffsetMm: number;
  widthMm: number;
  fontSizeScale: number;
  lineHeight: number;
  textAlign: "center" | "left";
  fontFamily: CertificateFontFamily;
  positionLabelStyle: PositionLabelStyle;
  uppercaseFullText?: boolean;
  guideOpacity: number;
}

export interface CertificateTemplates {
  hobby: string;
  chess: string;
}

export interface AppBackupData {
  version: 1;
  exportedAt: string;
  event: string;
  participants: Participant[];
  calibration: PrintCalibration;
  templates?: CertificateTemplates;
}

export type ActiveTab = "participants" | "merit" | "certificates";

export type PrintMode = "none" | "certificate-single" | "certificate-batch" | "certificate-test" | "merit-report";

export interface ColumnMapping {
  chestNumber: string;
  name: string;
  institution: string;
  unitNumber: string;
  category: string;
  competition: string;
  hobbyArea: string;
  marks: string;
}
