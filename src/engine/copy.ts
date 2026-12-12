import type { CustomerStats, Persona, Settings, SlideId, SlideText, WrapContext } from './types';

// All user-facing copy and display formats live here.
export const UI = {
  appTitle: 'Rewrapkit',
  darkMode: 'Dark mode',
  loading: 'Loading…',
  loadFailed: 'Could not open {path}. Check that the file exists and is a Rewrapkit package.',
  lightMode: 'Light mode',
  uploadTitle: 'Upload customer activity (CSV)',
  uploadHint: 'Drop a file here or click to choose. One row per visit, order or booking.',
  examplesLabel: 'Or try a sample:',
  exampleGym: 'Gym',
  exampleWebshop: 'Webshop',
  exampleSimracing: 'Sim racing',
  privacy: 'Your data stays in this browser. Nothing is uploaded.',
  mappingTitle: 'Check the detected columns',
  roleCustomerKey: 'Customer ID',
  roleCustomerName: 'Name',
  roleDate: 'Date',
  roleTime: 'Time',
  roleItem: 'Product or activity',
  roleAmount: 'Amount',
  none: '(none)',
  confirmMapping: 'Continue',
  mappingRequired: 'Choose a customer and a date column',
  mappingRole: 'Role',
  mappingColumn: 'Column',
  mappingSample: 'Sample values',
  settings: 'Settings',
  businessName: 'Business name',
  businessType: 'Type',
  typeVisits: 'Visits',
  typeOrders: 'Orders',
  typeBookings: 'Bookings',
  reward: 'Customer reward',
  rewardDefault: '10% off your next visit in January',
  brandColor: 'Brand colour',
  customers: 'Customers',
  viewWrapped: 'View Wrapped',
  skippedRows: '{n} rows skipped (unreadable date)',
  wrapTitle: 'Your Wrapped',
  editorTitle: 'Customise your Wrapped',
  rewardTitle: 'Your reward',
  unknownRoute: 'Page not found',
  backToUpload: 'Back to upload',
  csvLineCount: '{n} rows',
  searchPlaceholder: 'Search customers',
  activityCount: '{n}',
  noCustomers: 'No customers found',
  noCustomersMatch: 'No customers match "{q}"',
  customerResults: '{n} of {total} customers',
  rankColumn: '#',
  customerColumn: 'Customer',
  personaColumn: 'Persona',
  favouriteColumn: 'Favourite',
  actionsColumn: 'Actions',
  noFavourite: '—',
  progressLabel: 'Setup progress',
  stepUpload: 'Upload',
  stepColumns: 'Columns',
  personaLabels: {
    vroegeVogel: 'Early bird',
    nachtuil: 'Night owl',
    weekendStrijder: 'Weekend warrior',
    nietTeStoppen: 'Unstoppable',
    trouweFan: 'True regular',
  },
  exampleBusinessNames: {
    gym: 'FitLab Hasselt',
    webshop: 'Koffiebar Bonen',
    simracing: 'Apex Simracing',
  },
  uploadWrongType: 'Choose a file with a .csv extension.',
  uploadEmpty: 'This CSV has no activity rows. Choose a file with customer activity.',
  uploadError: 'This file could not be read. Choose another CSV file.',
} as const;

export const PLAYER = {
  start: 'Tap to start',
  close: 'Close',
  mute: 'Mute',
  unmute: 'Unmute',
  top: 'Top {top}%',
  noSlides: 'No slides to show',
} as const;

export const EDITOR = {
  title: 'Customise Wrapped',
  slides: 'Slides',
  brand: 'Brand',
  previewAs: 'Preview as',
  reset: 'Reset',
  showSlide: 'Show slide',
  moveUp: 'Move up',
  moveDown: 'Move down',
  dragToReorder: 'Drag to reorder',
  titleLabel: 'Title',
  subtitle: 'Subtitle',
  variables: 'Variables',
  logo: 'Logo',
  uploadLogo: 'Upload logo',
  removeLogo: 'Remove logo',
  logoRequirements: 'Use a PNG, JPG or SVG under 1 MB',
  unknownVariable: 'Unknown variable {x} will show as text',
  exportSettings: 'Export settings',
  importSettings: 'Import settings',
  invalidSettings: 'That file is not a valid settings file',
  generateAutomatically: 'Generate automatically',
  customise: 'Customise',
  backToCustomers: 'Back to customers',
} as const;

export const BUILDER = {
  save: 'Save',
  saved: 'All changes saved',
  viewLabel: 'Preview',
  view3d: '3D',
  viewFlat: 'Flat',
  wrapSection: 'Wrap settings',
  examplesSection: 'Example values',
  examplesHint: 'The preview uses these values. Every customer sees their own.',
  presetsSection: 'Presets',
  useStandard: 'Use the standard story',
  useStandardConfirm: 'Replace all slides with the standard story?',
  slideN: 'Slide {n}',
  addSlide: 'Add slide',
  deleteSlide: 'Delete slide',
  duplicateSlide: 'Duplicate slide',
  slideName: 'Name',
  theme: 'Background',
  themes: { ink: 'Dark', brand: 'Brand colour', tint: 'Light' },
  show: 'Show to',
  shows: { always: 'Everyone', regulars: 'Regulars (5+ times)', top: 'Top 30%', hasItem: 'Customers with a favourite' },
  addBlock: 'Add block',
  blockKinds: { text: 'Text', number: 'Big number', chart: 'Chart', image: 'Image', qr: 'QR code', icon: 'Persona icon', share: 'Share button', shape: 'Shape' },
  chartTypes: { bar: 'Bars', line: 'Line', area: 'Area', donut: 'Donut' },
  chartDatas: { months: 'Visits per month', weekdays: 'Visits per weekday', dayparts: 'Morning, day, evening' },
  chartType: 'Chart type',
  chartData: 'Data',
  chartValues: 'Show values',
  chartLabels: 'Show labels',
  animMs: 'Duration (ms)',
  animDelay: 'Delay (ms)',
  animHintCount: 'Numbers count up and charts grow over the duration.',
  dayparts: { early: 'Before 9', day: '9 to 19', late: 'After 19' },
  emptySlide: 'This slide is empty. Add a block.',
  content: 'Text',
  qrContent: 'QR link or text',
  qrHint: 'Empty: the customer\'s reward link. Variables work, e.g. https://example.com/{code}',
  qrColor: 'QR colour',
  qrBackground: 'QR background',
  buttonText: 'Button text',
  insertVariable: 'Insert variable',
  positionSize: 'Position and size',
  x: 'X', y: 'Y', w: 'Width', h: 'Height',
  textStyle: 'Text style',
  size: 'Size',
  weight: 'Weight',
  weights: { 400: 'Regular', 500: 'Medium', 700: 'Bold', 800: 'Extra bold', 900: 'Black' },
  align: 'Align',
  aligns: { left: 'Left', center: 'Centre', right: 'Right' },
  color: 'Colour',
  themeColor: 'Theme colour',
  italic: 'Italic',
  uppercase: 'Uppercase',
  uploadImage: 'Upload image',
  useLogo: 'Use logo',
  deleteBlock: 'Delete block',
  noSlidesShown: 'No slide to show',
  valuesSection: 'Values',
  valuesHint: 'Use them in any text as {name}. Customer data like {firstName} fills in by itself.',
  colorsSection: 'Colours',
  imagesSection: 'Images',
  itemName: 'Name',
  itemValue: 'Value',
  addValue: 'Add value',
  addColor: 'Add colour',
  addImage: 'Add image',
  deleteItem: 'Delete',
  newValueName: 'value{n}',
  newColorName: 'Colour {n}',
  newImageName: 'Image {n}',
  noImage: 'No image',
  flow: 'Moving background',
  flowNone: 'None',
  flowColor: 'Colour {n}',
  flowSpeed: 'Speed',
  flows: {
    waves: 'Waves', silk: 'Silk', aurora: 'Aurora', mesh: 'Mesh', dunes: 'Dunes',
    lava: 'Lava', ripple: 'Ripple', nebula: 'Nebula', ribbons: 'Ribbons', sunset: 'Sunset',
  },
  addMenu: { text: 'Text', image: 'Image', visuals: 'Visuals' },
  layout: 'Layout',
  layoutNone: 'Choose a layout',
  layouts: { center: 'Centred', top: 'Title on top', bottom: 'Title at the bottom', stat: 'Big number', imageTop: 'Image on top', imageFull: 'Full image', chart: 'Chart' },
  alignTitle: 'Align',
  alignHint: 'Shift-click blocks to align them to each other.',
  alignModes: { left: 'Align left', hcenter: 'Align centre', right: 'Align right', top: 'Align top', vcenter: 'Align middle', bottom: 'Align bottom', distributeH: 'Spread across', distributeV: 'Spread down' },
  onlyShowWhen: 'Only show when',
  formulaPlaceholder: '{n} >= 5',
  formulaHint: 'Maths and comparisons with values, e.g. {n} >= 5 && {top} <= 30. True shows the slide, false hides it.',
  formulaShown: 'Example customer: shown',
  formulaHidden: 'Example customer: hidden',
  formulaError: 'Cannot read this: {error}. The slide shows until it is fixed.',
  panelTabs: 'Editor sections',
  slidesTab: 'Slides',
  generalTab: 'General data',
  backgroundsSection: 'Backgrounds',
  backgroundsHint: 'Images or GIFs that fill a whole slide. Pick one in a slide\'s settings.',
  backgroundImage: 'Background image',
  addBackground: 'Add background',
  newBackgroundName: 'Background {n}',
  audioSection: 'Audio',
  addAudio: 'Add audio',
  newAudioName: 'Audio {n}',
  music: 'Story music',
  noMusic: 'None',
  fileTooBig: 'This file is bigger than 1 MB. Use a smaller file.',
  animation: 'Animation',
  anims: { none: 'None', fade: 'Fade in', rise: 'Rise', pop: 'Pop', slide: 'Slide in', zoom: 'Zoom in', wipe: 'Wipe' },
  transition: 'Transition',
  transitions: { none: 'None', fade: 'Fade', slide: 'Slide', zoom: 'Zoom' },
  shapeSection: 'Shape',
  shapeKind: 'Shape',
  shapes: { rect: 'Rectangle', ellipse: 'Ellipse', triangle: 'Triangle', line: 'Line' },
  fill: 'Fill',
  stroke: 'Border',
  strokeWidth: 'Border width',
  radius: 'Corners',
  rotation: 'Rotation',
  opacity: 'Opacity',
  outline: 'Outline',
  outlineWidth: 'Outline width',
  boxSection: 'Background box',
  boxFill: 'Box colour',
  boxOpacity: 'Box opacity %',
  boxRadius: 'Corners',
  boxSoft: 'Soft edges',
  boxPad: 'Padding',
  noColor: 'None',
  closeSlide: 'Close slide',
  openSlide: 'Open slide',
} as const;

export const WORKSPACE = {
  wraps: 'Wraps',
  newWrap: 'New Wrap',
  newWrapHint: 'Start from a CSV or a sample',
  import: 'Import',
  openFile: 'Open Wrap file',
  openFileHint: 'A .json package exported from Rewrapkit',
  recent: 'Recent',
  showAll: 'Show all {n}',
  showRecent: 'Show recent only',
  homeTitle: 'Your Wraps',
  name: 'Name',
  business: 'Business',
  updated: 'Updated',
  tabLabel: 'Wrap sections',
  design: 'Design',
  export: 'Export',
  open: 'Open',
  duplicate: 'Duplicate',
  delete: 'Delete',
  cancel: 'Cancel',
  deleteConfirm: 'Delete "{name}"? This removes it from this browser.',
  duplicateName: '{name} copy',
  sampleName: '{name} sample',
  untitled: 'Untitled Wrap',
  loadedName: 'AI · {file}',
  data: 'Data',
  dataTitle: 'Customer data',
  dataSample: 'This Wrap shows sample customers. Upload your own CSV to make it yours. Your design and texts stay.',
  dataFile: 'Source: {name} · {customers} customers',
  sampleBanner: 'These are sample customers.',
  sampleBannerLink: 'Add your own CSV',
  empty: 'No Wraps yet. Start with a CSV or a sample.',
  storageError: "This browser's storage is full. Export your Wraps to keep them.",
  importNoSource: "This package has no source CSV. Import it into a Wrap's Design tab as settings instead.",
  importInvalid: 'That file is not a valid Wrap package.',
  back: 'Back to Wraps',
  justNow: 'Just now',
  timeAgo: '{n} {unit} ago',
  minute: 'min',
  hour: 'h',
  day: 'd',
  packageTitle: 'Wrap package (JSON)',
  packageDescription: 'Everything a developer or AI agent needs to render these Wraps in another app.',
  includeSource: 'Include the source CSV',
  customersTitle: 'Customer list (CSV)',
  customersDescription: 'Names, reward codes and links for an email campaign or CRM.',
  settingsTitle: 'Settings (JSON)',
  settingsDescription: 'Design and texts to reuse with another CSV.',
  download: 'Download',
  useInCode: 'Use it in code',
  codeDescription: 'Build a package with the TypeScript engine or connect an AI agent through MCP.',
  engineSample: [
    "import { buildPackage, DEFAULT_SETTINGS, loadDataset } from './src/engine';",
    "import { readFileSync } from 'node:fs';",
    "const csv = readFileSync('activity.csv', 'utf8');",
    'const dataset = loadDataset(csv);',
    'const pkg = buildPackage(dataset, DEFAULT_SETTINGS);',
    'console.log(JSON.stringify(pkg, null, 2));',
  ].join('\n'),
  mcpCommand: 'claude mcp add rewrapkit -- node <path>/mcp/dist/mcp/src/index.js',
  copy: 'Copy',
  copied: 'Copied',
  copyError: 'The clipboard is unavailable. Select and copy the code.',
} as const;

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

export function formatNumber(value: number, decimals = 1): string {
  return new Intl.NumberFormat('en-IE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

const moneyFormat = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });

export function formatMoney(value: number): string {
  return moneyFormat.format(value);
}

export function formatPercent(share: number): string {
  return String(Math.round(share * 100));
}

type TextTemplate = Omit<SlideText, 'id'>;

export const PERSONA_TEXT: Record<Persona, TextTemplate> = {
  vroegeVogel: { title: "You're an early bird", subtitle: '{pct}% of your visits were before 9 am' },
  nachtuil: { title: "You're a night owl", subtitle: '{pct}% of your visits were after 7 pm' },
  weekendStrijder: { title: "You're a weekend warrior", subtitle: '{pct}% of your visits were on a weekend' },
  nietTeStoppen: { title: 'Unstoppable', subtitle: '{streak} weeks in a row' },
  trouweFan: { title: 'A true regular', subtitle: 'Your favourite day was {weekday}' },
};

const unitTitles = {
  visits: 'You visited {n} times',
  orders: 'You ordered {n} times',
  bookings: 'You booked {n} times',
};

export const DEFAULT_SLIDES: Record<SlideId, TextTemplate> = {
  intro: { title: '{firstName}, this was your {year} at {business}', subtitle: PLAYER.start },
  totaal: { title: unitTitles.visits, subtitle: "That's {perWeek} times a week on average" },
  favoriet: { title: 'Your favourite: {item}', subtitle: 'Chosen {count} times' },
  ritme: PERSONA_TEXT.trouweFan,
  topmaand: { title: '{month} was your month', subtitle: '{count} times in one month' },
  rang: { title: 'Top {top}% of all our customers', subtitle: "You're part of the core of {business}" },
  cadeau: { title: 'Thanks for a great year', subtitle: '{reward}' },
  deelkaart: { title: '{firstName} x {business} {year}', subtitle: '' },
};

export const SLIDE_IDS = [
  'intro', 'totaal', 'favoriet', 'ritme', 'topmaand', 'rang', 'cadeau', 'deelkaart',
] as const satisfies readonly SlideId[];

export const SLIDE_LABELS: Record<SlideId, string> = {
  intro: 'Intro',
  totaal: 'Total',
  favoriet: 'Favourite',
  ritme: 'Rhythm',
  topmaand: 'Top month',
  rang: 'Rank',
  cadeau: 'Reward',
  deelkaart: 'Share card',
};

const suggestedVariables: Record<SlideId, readonly string[]> = {
  intro: ['firstName', 'year', 'business'],
  totaal: ['n', 'perWeek', 'amount', 'count'],
  favoriet: ['item', 'count', 'topItemCount'],
  ritme: ['pct', 'streak', 'weekday'],
  topmaand: ['month', 'count', 'topMonthCount'],
  rang: ['top', 'rank', 'totalCustomers', 'business'],
  cadeau: ['reward', 'code'],
  deelkaart: ['firstName', 'business', 'year'],
};

export function slideVariables(id: SlideId): string[] {
  return [...suggestedVariables[id]];
}

export function orderedSlideIds(order?: readonly unknown[]): SlideId[] {
  const valid = Array.isArray(order)
    ? order.filter((id): id is SlideId => SLIDE_IDS.some((slideId) => slideId === id))
    : [];
  return [...new Set([...valid, ...SLIDE_IDS])];
}

export const SHARE_COPY = {
  code: 'Code: {code}',
  share: 'Share as story',
  download: 'Download image',
} as const;

const templateVariable = /\{(\w+)\}/g;

export function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(templateVariable, (original, key: string) =>
    Object.hasOwn(vars, key) ? vars[key] : original,
  );
}

export function unknownVariables(template: string, known: readonly string[]): string[] {
  const names = Array.from(template.matchAll(templateVariable), ([, name]) => name);
  return [...new Set(names.filter((name) => !known.includes(name)))];
}

export function slideVars(stats: CustomerStats, settings: Settings, ctx: WrapContext): Record<string, string> {
  const personaShare = {
    vroegeVogel: stats.earlyShare,
    nachtuil: stats.lateShare,
    weekendStrijder: stats.weekendShare,
    nietTeStoppen: null,
    trouweFan: null,
  }[stats.persona];
  return {
    firstName: stats.firstName,
    year: String(ctx.year),
    business: settings.businessName,
    n: formatNumber(stats.count, 0),
    perWeek: formatNumber(stats.perWeek),
    amount: ctx.hasAmount ? formatMoney(stats.totalAmount ?? 0) : '',
    item: stats.topItem ?? '',
    count: formatNumber(stats.count, 0),
    month: MONTHS[stats.topMonth] ?? '',
    top: String(stats.topPercent),
    reward: settings.reward,
    code: stats.rewardCode,
    pct: personaShare === null ? '' : formatPercent(personaShare),
    streak: String(stats.longestWeekStreak),
    weekday: WEEKDAYS[stats.topWeekday] ?? '',
    rank: String(stats.rank),
    totalCustomers: String(ctx.totalCustomers),
    topItemCount: formatNumber(stats.topItemCount, 0),
    topMonthCount: formatNumber(stats.topMonthCount, 0),
  };
}

function capitalizeTitle(title: string): string {
  return title.replace(/^(\s*)(\p{L})/u, (_, space: string, letter: string) => space + letter.toLocaleUpperCase('nl-BE'));
}

export function slideTexts(stats: CustomerStats, settings: Settings, ctx: WrapContext): SlideText[] {
  const vars = slideVars(stats, settings, ctx);
  const slides: SlideText[] = [];
  for (const id of orderedSlideIds(settings.slideOrder)) {
    const override = settings.slides?.[id];
    if (override?.enabled === false) continue;
    if (id === 'favoriet' && stats.topItem === null) continue;
    if (id === 'ritme' && stats.lowActivity) continue;
    if (id === 'rang' && (stats.lowActivity || stats.topPercent > 30)) continue;

    let { title, subtitle } = DEFAULT_SLIDES[id];
    let count = vars.count;
    switch (id) {
      case 'totaal':
        title = unitTitles[settings.businessType];
        if (stats.lowActivity) subtitle = 'Every visit counts. See you next year';
        else if (settings.businessType === 'orders' && ctx.hasAmount) subtitle = 'Worth {amount} in total';
        break;
      case 'favoriet':
        count = vars.topItemCount;
        break;
      case 'ritme':
        ({ title, subtitle } = PERSONA_TEXT[stats.persona]);
        break;
      case 'topmaand':
        count = vars.topMonthCount;
        break;
      case 'rang':
        if (stats.rank === 1) title = 'Number 1 of all our customers';
        break;
    }
    const slideVariables = { ...vars, count };
    slides.push({
      id,
      title: capitalizeTitle(fillTemplate(override?.title ?? title, slideVariables)),
      subtitle: fillTemplate(override?.subtitle ?? subtitle, slideVariables),
    });
  }
  return slides;
}

export const SHARE = {
  juryTitle: 'Scan for the live demo',
  juryHint: "Opens Lotte's Wrapped on your phone",
  rewardValid: 'Valid',
  rewardInstruction: 'Show this at the counter',
} as const;

export const EMBED = {
  missingPackage: 'Provide a Wrap package or a source URL.',
  fetchFailed: 'The Wrap package could not be loaded.',
  invalidPackage: 'This is not a valid Wrap package.',
  customerNotFound: 'The customer was not found in this Wrap package.',
} as const;
