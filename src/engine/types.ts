// Shared contract for every workstream (AGENTS.md sections 6, 7, 12). Owned by the lead: do not edit in a workstream.

/** Raw CSV after parsing: header row + string cells. */
export interface Table {
  headers: string[];
  rows: string[][];
}

export type Role = 'customerKey' | 'customerName' | 'date' | 'time' | 'item' | 'amount';

/** Role -> header name (exactly as in Table.headers), or null when the role has no column. */
export type Mapping = Record<Role, string | null>;

export type Confidence = 'high' | 'medium';

/** Canonical row (AGENTS.md section 6). */
export interface Row {
  customerKey: string;
  customerName?: string;
  timestamp: Date; // local time
  hasTime: boolean;
  item?: string;
  amount?: number;
}

export type Persona = 'vroegeVogel' | 'nachtuil' | 'weekendStrijder' | 'nietTeStoppen' | 'trouweFan';

/** Per-customer stats for the chosen year (AGENTS.md section 7). */
export interface CustomerStats {
  customerKey: string;
  name: string; // customerName if present, else customerKey
  firstName: string; // first word of name (for "{voornaam}")
  count: number;
  perWeek: number; // count / 52, rounded to one decimal
  totalAmount: number | null; // null when there is no amount column
  topItem: string | null;
  topItemCount: number;
  topMonth: number; // 0 = January
  topMonthCount: number;
  months: number[]; // length 12, rows per month
  topWeekday: number; // 0 = Monday ... 6 = Sunday
  longestWeekStreak: number;
  earlyShare: number | null; // null when < 80% of rows have a real time
  lateShare: number | null; // same rule
  weekendShare: number; // 0..1
  rank: number;
  topPercent: number;
  persona: Persona;
  lowActivity: boolean; // count < 5
  rewardCode: string; // "WRAP26-XXXX"
}

export type BusinessType = 'visits' | 'orders' | 'bookings';

export type SlideId = 'intro' | 'totaal' | 'favoriet' | 'ritme' | 'topmaand' | 'rang' | 'cadeau' | 'deelkaart';

/** Editor override for one slide; title/subtitle may contain {variables}. */
export interface SlideOverride {
  enabled?: boolean;
  title?: string;
  subtitle?: string;
}

/** Owner settings (mapping screen + lite editor). */
export interface Settings {
  businessName: string;
  businessType: BusinessType;
  reward: string;
  brandColor: string; // hex, e.g. "#7c3aed"
  logo?: string; // data URL, memory only
  slides?: Partial<Record<SlideId, SlideOverride>>;
  slideOrder?: SlideId[]; // editor order; missing ids keep default order at the end
  /** Block-built slides from the constructor. When present, the player shows these instead of the standard story. */
  customSlides?: CustomSlide[];
  /** Example values for {variables}, used only by the editor preview. */
  examples?: Record<string, string>;
  colors?: NamedColor[];
  images?: NamedImage[];
  values?: NamedValue[];
}

export type BlockKind = 'text' | 'number' | 'chart' | 'image' | 'qr' | 'icon' | 'share';
export type SlideTheme = 'ink' | 'brand' | 'tint';
/** Which customers see a slide: everyone, regulars (5+ visits), top 30%, or customers with a favourite item. */
export type SlideShow = 'always' | 'regulars' | 'top' | 'hasItem';

/** One element on a slide. Position and size are % of the 9:16 slide. */
export interface Block {
  id: string;
  kind: BlockKind;
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string; // text and number blocks; may contain {variables}
  size?: number; // font size, % of slide width
  weight?: number; // 400..900
  align?: 'left' | 'center' | 'right';
  color?: string; // hex; empty = theme text colour
  italic?: boolean;
  uppercase?: boolean;
  src?: string; // image data URL; empty = the business logo
  colorId?: string; // NamedColor id for the text; wins over color
  imageId?: string; // NamedImage id for image blocks; wins over src
}

/** A named colour of the Wrap, picked by slides and text blocks. */
export interface NamedColor { id: string; name: string; value: string } // value: #rrggbb
/** A named image of the Wrap (data URL), picked by image blocks. */
export interface NamedImage { id: string; name: string; src: string }
/** A named constant, used as {name} in block text (e.g. {business}). */
export interface NamedValue { id: string; name: string; value: string }

/** Layout presets: they place the blocks already on a slide and pick colours. */
export type SlideLayout = 'center' | 'top' | 'bottom' | 'stat' | 'imageTop' | 'imageFull' | 'chart';
/** Photoshop-style alignment: one block aligns to the slide, several to their shared box. */
export type AlignMode = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom' | 'distributeH' | 'distributeV';

export interface CustomSlide {
  id: string;
  name: string;
  theme: SlideTheme;
  bgColorId?: string; // NamedColor id; wins over theme
  show?: SlideShow; // older Wraps; `when` replaces it
  when?: string; // formula: the slide shows only when it is true, e.g. {n} >= 5
  layout?: SlideLayout; // last layout preset applied (only a label)
  blocks: Block[];
}

/** Final texts for one slide, variables already filled in. */
export interface SlideText {
  id: SlideId;
  title: string;
  subtitle: string;
}

// Engine API results (AGENTS.md section 12)
export interface DetectResult {
  mapping: Mapping;
  confidence: Confidence;
}

export interface NormalizeResult {
  rows: Row[];
  skipped: number;
  year: number;
  hasAmount: boolean;
}

export interface StatsResult {
  customers: CustomerStats[]; // sorted by count desc
  totalCustomers: number;
}

/** Everything the UI needs after loading one CSV. */
export interface Dataset {
  table: Table;
  detect: DetectResult;
  mapping: Mapping; // confirmed by the owner
  normalized: NormalizeResult;
  stats: StatsResult;
}

/** Dataset-level facts slideTexts needs besides one customer's stats. */
export interface WrapContext {
  year: number;
  hasAmount: boolean;
  totalCustomers: number;
}

/** Portable export of one Wrap: what developers and AI agents consume (docs/FORMAT.md). */
export interface WrapPackageCustomer {
  key: string;
  name: string;
  stats: CustomerStats;
  slides: SlideText[];
  rewardCode: string;
  rewardUrl: string | null; // null when no origin was given
}

export interface WrapPackage {
  format: 'rewrap/1';
  generatedAt: string; // ISO time
  year: number;
  settings: Settings;
  mapping: Mapping;
  totalCustomers: number;
  skippedRows: number;
  customers: WrapPackageCustomer[];
  source?: { name: string; csv: string }; // only when the owner chose to include the raw CSV
}

/** One saved Wrap in the browser workspace (localStorage only, never uploaded). */
export interface SavedWrap {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  csvName: string;
  csvText: string;
  mapping: Mapping;
  settings: Settings;
}
