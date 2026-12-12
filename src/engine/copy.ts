import type { CustomerStats, Persona, Settings, SlideId, SlideText, WrapContext } from './types';

// ALL user-facing Dutch text lives here (AGENTS.md section 8). W1 adds slide copy, formatters and slideTexts below.

export const UI = {
  appTitle: 'Wrapped voor elke zaak',
  pitch: 'Grote merken bouwen hun Wrapped van nul. Wij maken er één CSV-upload van.',
  uploadTitle: 'Upload je klantenbestand (CSV)',
  uploadHint: 'Sleep je bestand hierheen of klik om te kiezen',
  examplesLabel: 'Of probeer een voorbeeld:',
  exampleGym: 'Sportschool',
  exampleWebshop: 'Webshop',
  exampleSimracing: 'Simracing',
  privacy: 'Je data blijft in je browser. Er wordt niets geüpload.',
  mappingTitle: 'We herkenden deze kolommen',
  roleCustomerKey: 'Klant',
  roleCustomerName: 'Naam',
  roleDate: 'Datum',
  roleTime: 'Tijd',
  roleItem: 'Product of activiteit',
  roleAmount: 'Bedrag',
  none: '(geen)',
  confirmMapping: 'Klopt dit? Ga verder',
  businessName: 'Naam van je zaak',
  businessType: 'Type',
  typeVisits: 'Bezoeken',
  typeOrders: 'Bestellingen',
  typeBookings: 'Boekingen',
  reward: 'Cadeau voor je klanten',
  rewardDefault: '10% korting op je volgende bezoek in januari',
  brandColor: 'Merkkleur',
  customers: 'Klanten',
  viewWrapped: 'Bekijk Wrapped',
  skippedRows: '{n} rijen overgeslagen (onleesbare datum)',
  wrapTitle: 'Jouw Wrapped',
  editorTitle: 'Pas je Wrapped aan',
  rewardTitle: 'Jouw cadeau',
  unknownRoute: 'Pagina niet gevonden',
  backToUpload: 'Terug naar upload',
  csvLineCount: '{n} regels',
  searchPlaceholder: 'Zoek een klant',
  activityCount: '{n} keer',
  noCustomers: 'Geen klanten gevonden.',
  personaLabels: {
    vroegeVogel: 'vroege vogel',
    nachtuil: 'nachtuil',
    weekendStrijder: 'weekendstrijder',
    nietTeStoppen: 'niet te stoppen',
    trouweFan: 'trouwe fan',
  },
  exampleBusinessNames: {
    gym: 'FitLab Hasselt',
    webshop: 'Koffiebar Bonen',
    simracing: 'Apex Simracing',
  },
  uploadError: 'Dit bestand kon niet worden gelezen. Probeer het opnieuw.',
} as const;

export const PLAYER = {
  start: 'Tik om te starten',
  close: 'Sluiten',
  mute: 'Geluid uitzetten',
  unmute: 'Geluid aanzetten',
  top: 'Top {top}%',
  noSlides: 'Er zijn geen slides om te tonen.',
} as const;

export const MONTHS = [
  'januari', 'februari', 'maart', 'april', 'mei', 'juni',
  'juli', 'augustus', 'september', 'oktober', 'november', 'december',
] as const;
export const WEEKDAYS = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'] as const;

export function formatNumber(value: number, decimals = 1): string {
  return new Intl.NumberFormat('nl-BE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

const moneyFormat = new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR' });

export function formatMoney(value: number): string {
  return moneyFormat.format(value);
}

export function formatPercent(share: number): string {
  return String(Math.round(share * 100));
}

type TextTemplate = Omit<SlideText, 'id'>;

export const PERSONA_TEXT: Record<Persona, TextTemplate> = {
  vroegeVogel: { title: 'Jij bent een vroege vogel.', subtitle: '{pct}% van je bezoeken was vóór 9 uur.' },
  nachtuil: { title: 'Jij bent een nachtuil.', subtitle: '{pct}% van je bezoeken was na 19 uur.' },
  weekendStrijder: { title: 'Jij bent een weekendstrijder.', subtitle: '{pct}% van je bezoeken viel in het weekend.' },
  nietTeStoppen: { title: 'Niet te stoppen.', subtitle: '{streak} weken op rij minstens één keer.' },
  trouweFan: { title: 'Een echte trouwe fan.', subtitle: 'Je favoriete dag was {weekdag}.' },
};

const unitTitles = {
  visits: 'Je kwam {n} keer langs.',
  orders: 'Je bestelde {n} keer bij ons.',
  bookings: 'Je boekte {n} keer bij ons.',
};

export const DEFAULT_SLIDES: Record<SlideId, TextTemplate> = {
  intro: { title: '{voornaam}, dit was jouw {jaar} bij {zaak}.', subtitle: PLAYER.start },
  totaal: { title: unitTitles.visits, subtitle: 'Dat is gemiddeld {perWeek} keer per week.' },
  favoriet: { title: 'Jouw favoriet: {item}', subtitle: '{count} keer gekozen. Een vaste waarde.' },
  ritme: PERSONA_TEXT.trouweFan,
  topmaand: { title: '{maand} was jouw maand.', subtitle: '{count} keer in één maand.' },
  rang: { title: 'Top {top}% van al onze klanten.', subtitle: 'Je hoort bij de vaste kern van {zaak}.' },
  cadeau: { title: 'Bedankt voor een topjaar!', subtitle: '{beloning}' },
  deelkaart: { title: '{voornaam} x {zaak} {jaar}', subtitle: '' },
};

export const SHARE_COPY = {
  code: 'Code: {code}',
  share: 'Deel als story',
  download: 'Download afbeelding',
} as const;

export function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{([\w]+)\}/g, (original, key: string) =>
    Object.hasOwn(vars, key) ? vars[key] : original,
  );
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
    voornaam: stats.firstName,
    jaar: String(ctx.year),
    zaak: settings.businessName,
    n: formatNumber(stats.count, 0),
    perWeek: formatNumber(stats.perWeek),
    bedrag: ctx.hasAmount ? formatMoney(stats.totalAmount ?? 0) : '',
    item: stats.topItem ?? '',
    count: formatNumber(stats.count, 0),
    maand: MONTHS[stats.topMonth] ?? '',
    top: String(stats.topPercent),
    beloning: settings.reward,
    code: stats.rewardCode,
    pct: personaShare === null ? '' : formatPercent(personaShare),
    streak: String(stats.longestWeekStreak),
    weekdag: WEEKDAYS[stats.topWeekday] ?? '',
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
  for (const id of Object.keys(DEFAULT_SLIDES) as SlideId[]) {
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
        if (stats.lowActivity) subtitle = 'Elke keer telt. Tot volgend jaar!';
        else if (settings.businessType === 'orders' && ctx.hasAmount) subtitle = 'Samen goed voor {bedrag}.';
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
        if (stats.rank === 1) title = 'Nummer 1 van al onze klanten.';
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
  juryTitle: 'Scan maar mee',
  juryHint: 'Open de Wrapped van Lotte op je gsm',
  rewardValid: 'Geldig',
  rewardInstruction: 'Toon dit aan de balie.',
} as const;
