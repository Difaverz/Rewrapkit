import { formulaShows } from './formula';
// Constructor model: slides built from positioned blocks (types.ts Block, CustomSlide).
import { DEFAULT_SLIDES, fillTemplate, PERSONA_TEXT, SHARE_COPY } from './copy';
import type { Block, BlockKind, CustomerStats, CustomSlide, Settings, SlideId, SlideShow, SlideTheme } from './types';

let counter = 0;
export function newId(prefix: string): string {
  counter += 1;
  return `${prefix}${Date.now().toString(36)}${counter.toString(36)}`;
}

const blockDefaults: Record<BlockKind, Omit<Block, 'id' | 'kind'>> = {
  text: { x: 8, y: 56, w: 84, h: 14, text: 'New text', size: 8, weight: 700, align: 'left' },
  number: { x: 8, y: 22, w: 84, h: 26, text: '{n}', size: 32, weight: 900, align: 'left' },
  chart: { x: 8, y: 20, w: 84, h: 30 },
  image: { x: 30, y: 20, w: 40, h: 22 },
  qr: { x: 25, y: 18, w: 50, h: 30 },
  icon: { x: 8, y: 18, w: 40, h: 24 },
  share: { x: 18, y: 12, w: 64, h: 62 },
  shape: { x: 30, y: 30, w: 40, h: 22, shape: 'rect', fill: '#ffffff', stroke: '', strokeWidth: 1, radius: 8 },
};

export function newBlock(kind: BlockKind, patch: Partial<Block> = {}): Block {
  return { id: newId('b'), kind, ...blockDefaults[kind], ...patch };
}

export function emptySlide(name: string, theme: SlideTheme = 'ink'): CustomSlide {
  return { id: newId('s'), name, theme, blocks: [] };
}

const title = (text: string, y = 64): Block => newBlock('text', { x: 8, y, w: 84, h: 16, text, size: 9, weight: 800 });
const subtitle = (text: string, y = 81): Block => newBlock('text', { x: 8, y, w: 84, h: 9, text, size: 4.6, weight: 500 });

const unitTitles = { visits: 'You visited {n} times', orders: 'You ordered {n} times', bookings: 'You booked {n} times' };

/** The standard story as editable block slides (the "Standard story" preset). */
export function presetSlides(settings: Settings): CustomSlide[] {
  const slide = (id: SlideId, name: string, theme: SlideTheme, blocks: Block[], show?: SlideShow): CustomSlide =>
    ({ id: newId(`s-${id}-`), name, theme, blocks, ...(show ? { when: SHOW_FORMULAS[show] } : {}) });
  const totalSub = settings.businessType === 'orders' ? 'Worth {amount} in total' : DEFAULT_SLIDES.totaal.subtitle;
  return [
    slide('intro', 'Intro', 'ink', [
      newBlock('text', { x: 8, y: 16, w: 84, h: 24, text: '{year}', size: 30, weight: 900 }),
      newBlock('text', { x: 8, y: 40, w: 84, h: 8, text: '{business}', size: 6, weight: 600 }),
      title(DEFAULT_SLIDES.intro.title),
    ]),
    slide('totaal', 'Total', 'brand', [
      newBlock('number', { y: 24, h: 28, text: '{n}', size: 36 }),
      title(unitTitles[settings.businessType]),
      subtitle(totalSub),
    ]),
    slide('favoriet', 'Favourite', 'tint', [
      newBlock('text', { x: 10, y: 26, w: 80, h: 22, text: '{item}', size: 12, weight: 900, align: 'center', uppercase: true }),
      title(DEFAULT_SLIDES.favoriet.title),
      subtitle('Chosen {topItemCount} times'),
    ], 'hasItem'),
    slide('ritme', 'Rhythm', 'ink', [
      newBlock('icon'),
      title('{personaTitle}'),
      subtitle('{personaText}'),
    ], 'regulars'),
    slide('topmaand', 'Top month', 'brand', [
      newBlock('chart', { y: 22, h: 34 }),
      title(DEFAULT_SLIDES.topmaand.title),
      subtitle('{topMonthCount} times in one month'),
    ]),
    slide('rang', 'Rank', 'ink', [
      newBlock('text', { x: 8, y: 22, w: 84, h: 28, text: '#{rank}', size: 34, weight: 900 }),
      title('{rankTitle}'),
      subtitle(DEFAULT_SLIDES.rang.subtitle),
    ], 'top'),
    slide('cadeau', 'Reward', 'tint', [
      newBlock('qr', { x: 22, y: 14, w: 56, h: 34 }),
      newBlock('text', { x: 8, y: 50, w: 84, h: 6, text: SHARE_COPY.code, size: 4.4, weight: 700, align: 'center' }),
      title(DEFAULT_SLIDES.cadeau.title),
      subtitle('{reward}'),
    ]),
    slide('deelkaart', 'Share card', 'ink', [
      newBlock('share', { y: 10, h: 60 }),
      title(DEFAULT_SLIDES.deelkaart.title, 74),
    ]),
  ];
}

/** The older "Show to" choices as formulas. */
export const SHOW_FORMULAS: Record<SlideShow, string> = {
  always: '',
  regulars: '{n} >= 5',
  top: '{n} >= 5 && {top} <= 30',
  hasItem: '{item} != ""',
};

/** The slide's condition formula ('' = always shows). */
export function slideFormula(slide: CustomSlide): string {
  return slide.when ?? (slide.show ? SHOW_FORMULAS[slide.show] : '');
}

export function slideVisible(slide: CustomSlide, stats: CustomerStats, vars?: Record<string, string>): boolean {
  if (slide.when !== undefined) return !slide.when.trim() || !vars || formulaShows(slide.when, vars);
  switch (slide.show) {
    case 'regulars': return !stats.lowActivity;
    case 'top': return !stats.lowActivity && stats.topPercent <= 30;
    case 'hasItem': return stats.topItem !== null;
    default: return true;
  }
}

/** Extra variables for block texts (persona and rank lines depend on the customer). */
export function storyVars(stats: CustomerStats, vars: Record<string, string>): Record<string, string> {
  const persona = PERSONA_TEXT[stats.persona];
  return {
    ...vars,
    personaTitle: persona.title,
    personaText: fillTemplate(persona.subtitle, vars),
    rankTitle: stats.rank === 1 ? 'Number 1 of all our customers' : fillTemplate('Top {top}% of all our customers', vars),
  };
}

/** Example customer for the editor preview: the preview never depends on a real customer. */
export const EXAMPLE_STATS: CustomerStats = {
  customerKey: 'example', name: 'Alex Example', firstName: 'Alex', count: 118, perWeek: 2.3, totalAmount: 1648.55,
  topItem: 'Spinning', topItemCount: 91, topMonth: 5, topMonthCount: 14,
  months: [8, 9, 11, 10, 12, 14, 9, 7, 11, 10, 9, 8], weekdays: [17, 15, 16, 29, 19, 13, 9],
  topWeekday: 3, longestWeekStreak: 30,
  earlyShare: 0.62, lateShare: 0.08, weekendShare: 0.12, rank: 1, topPercent: 2,
  persona: 'vroegeVogel', lowActivity: false, rewardCode: 'WRAP26-DEMO',
};

export const VARIABLE_NAMES = [
  'firstName', 'year', 'business', 'n', 'perWeek', 'amount', 'item', 'topItemCount', 'month', 'topMonthCount',
  'weekday', 'streak', 'pct', 'personaTitle', 'personaText', 'rank', 'top', 'rankTitle', 'totalCustomers', 'reward', 'code',
] as const;
