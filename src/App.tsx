import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, SetStateAction } from 'react';
import { BUILDER, DEFAULT_SETTINGS, parsePackage, presetSlides, emptySlide, fillTemplate, loadDataset, UI, WORKSPACE } from './engine';
import type { BusinessType, CustomerStats, Dataset, Mapping as ColumnMapping, SavedWrap, Settings, WrapContext } from './engine';
import { CustomerList } from './ui/owner/CustomerList';
import { Editor } from './ui/owner/Editor';
import type { EditorView } from './ui/owner/Editor';
import { ExportTab } from './ui/owner/ExportTab';
import { Mapping } from './ui/owner/Mapping';
import { examples, Upload } from './ui/owner/Upload';
import type { Example } from './ui/owner/Upload';
import { WorkspaceHome } from './ui/owner/WorkspaceHome';
import { createWrap, duplicateWrap, loadWraps, removeWrap, saveWraps, updateWrap, wrapHref } from './ui/owner/workspace';
import type { WrapTab } from './ui/owner/workspace';
import { WrapPlayer } from './ui/player/WrapPlayer';
import { Phone3D } from './ui/player/Phone3D';
import { ShareCard, shareCard } from './ui/player/ShareCard';
import { RewardPage, RewardQr } from './ui/player/Reward';
import { JuryQr } from './ui/player/JuryQr';

type Route =
  | { page: 'wrapped'; id: string; customerKey: string }
  | { page: 'workspace'; id: string; tab: WrapTab }
  | { page: 'reward'; code: string }
  | { page: 'load'; path: string }
  | { page: 'home' | 'new' | 'columns' | 'demo' | 'showcase' | 'legacy' | 'unknown' };

type NewWrap = Omit<SavedWrap, 'id' | 'createdAt' | 'updatedAt'>;
// targetId: replacing the data of an existing Wrap instead of creating a new one.
type Draft = Pick<NewWrap, 'name' | 'csvName' | 'csvText' | 'settings'> & { dataset: Dataset; targetId?: string };

const ownerSteps = [
  { id: 'new', label: UI.stepUpload },
  { id: 'columns', label: UI.stepColumns },
  { id: 'customers', label: UI.customers },
] as const;

const tabs: { id: WrapTab; label: string }[] = [
  { id: 'customers', label: UI.customers },
  { id: 'design', label: WORKSPACE.design },
  { id: 'data', label: WORKSPACE.data },
  { id: 'export', label: WORKSPACE.export },
];

const THEME_KEY = 'rewrap.theme';
type Theme = 'light' | 'dark';
function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* storage blocked: follow the system */ }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
document.documentElement.dataset.theme = initialTheme();

/** Home: Lotte's first story slides looping on the 3D phone (model preloaded in main.tsx before the app shows). */
function HomeShowcase() {
  const demo = useMemo(() => loadDataset(examples.gym.text), []);
  const settings = useMemo(() => {
    const base = exampleSettings('gym');
    const slides = presetSlides(base);
    const pick = ['Intro', 'Total', 'Top month'].map((name) => slides.find((slide) => slide.name === name)).filter((slide) => slide !== undefined);
    return { ...base, customSlides: pick };
  }, []);
  const lotte = demo.stats.customers.find(({ name }) => name === 'Lotte Peeters') ?? demo.stats.customers[0];
  const [cycle, setCycle] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setCycle((n) => n + 1), settings.customSlides.length * 6000 + 1200);
    return () => window.clearInterval(timer);
  }, [settings]);
  if (!lotte) return null;
  return (
    <Phone3D fill={0.92}>
      <WrapPlayer key={cycle} stats={lotte} settings={settings} ctx={wrapContext(demo)} autoplay muted keyboardScope="frame" />
    </Phone3D>
  );
}

function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'));
  const label = theme === 'dark' ? UI.lightMode : UI.darkMode;
  function flip() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(THEME_KEY, next); } catch { /* not saved, still switched */ }
    setTheme(next);
  }
  return (
    <button type="button" className="owner-theme" aria-label={label} title={label} onClick={flip}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {theme === 'dark'
          ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>
          : <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />}
      </svg>
    </button>
  );
}

function OwnerLayout({ step, active, storageError, children, actions }: {
  actions?: ReactNode;
  step?: 'new' | 'columns';
  active?: { wrap: SavedWrap; tab: WrapTab };
  storageError: boolean;
  children: ReactNode;
}) {
  return (
    <div className="owner-layout">
      <header className="owner-topbar">
        <div className="owner-topbar__inner">
          <div className="owner-workspace__brand">
            <a className="owner-topbar__brand" href="#/"><span className="owner-topbar__mark" aria-hidden="true">R</span>{UI.appTitle}</a>
            {active && (
              <>
                <span className="owner-workspace__separator" aria-hidden="true">/</span>
                <span className="owner-workspace__nameplate">{active.wrap.name}</span>
              </>
            )}
            <ThemeToggle />
          </div>
          {step && (
            <nav aria-label={UI.progressLabel}>
              <ol className="owner-steps">
                {ownerSteps.map(({ id, label }) => (
                  <li key={id} aria-current={id === step ? 'step' : undefined}>{label}</li>
                ))}
              </ol>
            </nav>
          )}
          {active && (
            <nav className="owner-workspace__tabs" aria-label={WORKSPACE.tabLabel}>
              {tabs.map(({ id, label }) => (
                <a key={id} aria-current={active.tab === id ? 'page' : undefined} href={wrapHref(active.wrap.id, id)}>
                  {label}
                </a>
              ))}
            </nav>
          )}
          {actions && <div className="owner-topbar__actions">{actions}</div>}
        </div>
      </header>
      <div className="owner-layout__content">
        {storageError && <p className="owner-panel owner-workspace__message owner-workspace__banner" role="alert">{WORKSPACE.storageError}</p>}
        {children}
      </div>
    </div>
  );
}

const exampleTypes: Record<Example, BusinessType> = {
  gym: 'visits',
  webshop: 'orders',
  simracing: 'bookings',
};

function exampleSettings(example: Example): Settings {
  return { ...DEFAULT_SETTINGS, businessName: UI.exampleBusinessNames[example], businessType: exampleTypes[example] };
}

function readRoute(): Route {
  const hash = window.location.hash;
  if (!hash || hash === '#/') return { page: 'home' };
  if (hash === '#/new') return { page: 'new' };
  if (hash === '#/new/columns') return { page: 'columns' };
  if (hash === '#/wrap/demo') return { page: 'demo' };
  if (hash === '#/showcase') return { page: 'showcase' };
  // A package file served by this app (e.g. public/ai/x.json written by the MCP server); opened in the Design tab.
  const load = /^#\/load\/([\w\-/]+\.json)$/.exec(hash);
  if (load && !load[1].includes('..')) return { page: 'load', path: load[1] };
  if (['#/klanten', '#/editor', '#/kolommen'].includes(hash)) return { page: 'legacy' };

  try {
    const reward = /^#\/reward\/([^/]+)$/.exec(hash);
    if (reward) return { page: 'reward', code: decodeURIComponent(reward[1]) };
    const wrapped = /^#\/w\/([^/]+)\/wrap\/([^/]+)$/.exec(hash);
    if (wrapped) return { page: 'wrapped', id: decodeURIComponent(wrapped[1]), customerKey: decodeURIComponent(wrapped[2]) };
    const tab = /^#\/w\/([^/]+)\/(customers|design|data|export)$/.exec(hash);
    if (tab) return { page: 'workspace', id: decodeURIComponent(tab[1]), tab: tab[2] as WrapTab };
  } catch {
    // Invalid percent encoding falls through to the missing-page state.
  }
  return { page: 'unknown' };
}

function isSample(wrap: SavedWrap): boolean {
  return Object.values(examples).some(({ name }) => name === wrap.csvName);
}

function wrapContext(dataset: Dataset): WrapContext {
  const { year, hasAmount } = dataset.normalized;
  return { year, hasAmount, totalCustomers: dataset.stats.totalCustomers };
}

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [wraps, setWraps] = useState(loadWraps);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [storageError, setStorageError] = useState(false);
  const currentWraps = useRef(wraps);
  const saveTimer = useRef<number | undefined>(undefined);

  const openWrap = 'id' in route ? wraps.find((entry) => entry.id === route.id) : undefined;
  const openCsv = openWrap?.csvText;
  const openMapping = openWrap?.mapping;
  const dataset = useMemo(() => openCsv !== undefined && openMapping ? loadDataset(openCsv, openMapping) : null, [openCsv, openMapping]);

  const usesGymDemo = route.page === 'demo' || route.page === 'showcase';
  const demo = useMemo(() => usesGymDemo ? loadDataset(examples.gym.text) : null, [usesGymDemo]);

  const rewardCode = route.page === 'reward' ? route.code : undefined;
  const rewardSettings = useMemo(() => {
    if (!rewardCode) return DEFAULT_SETTINGS;
    const matching = wraps.find((wrap) =>
      loadDataset(wrap.csvText, wrap.mapping).stats.customers.some((customer) => customer.rewardCode === rewardCode),
    );
    return matching?.settings ?? DEFAULT_SETTINGS;
  }, [rewardCode, wraps]);

  useEffect(() => {
    document.title = UI.appTitle;
    function onHashChange() {
      const next = readRoute();
      setRoute(next);
      // A draft only lives on the column step; leaving it (confirm, back, tab) drops it.
      if (next.page !== 'columns') setDraft(null);
    }
    function flushPendingSave() {
      if (saveTimer.current === undefined) return;
      window.clearTimeout(saveTimer.current);
      saveTimer.current = undefined;
      const { error } = saveWraps(currentWraps.current);
      setStorageError(error);
    }

    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('pagehide', flushPendingSave);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('pagehide', flushPendingSave);
      flushPendingSave();
    };
  }, []);

  const [loadError, setLoadError] = useState('');
  useEffect(() => {
    if (route.page !== 'load') return;
    let live = true;
    setLoadError('');
    fetch(`${import.meta.env.BASE_URL}${route.path}`, { cache: 'no-store' })
      .then((response) => response.json())
      .then((value: unknown) => {
        if (!live) return;
        const pkg = parsePackage(value);
        if (!pkg?.source) throw new Error('invalid');
        // Named after the file, so a loaded file only ever updates its own Wrap, never one the owner made.
        const name = fillTemplate(WORKSPACE.loadedName, { file: route.path.split('/').pop()?.replace(/\.json$/, '') ?? '' });
        const details = { name, csvName: pkg.source.name, csvText: pkg.source.csv, mapping: pkg.mapping, settings: pkg.settings };
        // Loading the same file again updates that Wrap instead of adding copies.
        const existing = currentWraps.current.find((wrap) => wrap.name === name);
        if (!existing) { createAndOpen(details, 'design'); return; }
        changeWraps(currentWraps.current.map((wrap) => wrap.id === existing.id ? { ...updateWrap(wrap, details.settings), csvText: details.csvText, mapping: details.mapping } : wrap));
        window.location.replace(wrapHref(existing.id, 'design'));
      })
      .catch(() => { if (live) setLoadError(fillTemplate(UI.loadFailed, { path: route.path })); });
    return () => { live = false; };
  }, [route.page === 'load' ? route.path : '']); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (route.page === 'legacy') window.location.replace('#/');
    if (route.page === 'columns' && !draft) window.location.replace('#/new');
  }, [route.page, draft]);

  const [editorView, setEditorView] = useState<EditorView>('flat');
  const [savedFlash, setSavedFlash] = useState(false);
  function saveNow() {
    changeWraps(currentWraps.current);
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 2000);
  }

  function changeWraps(next: SavedWrap[], debounce = false) {
    window.clearTimeout(saveTimer.current);
    saveTimer.current = undefined;
    currentWraps.current = next;
    setWraps(next);

    function write() {
      saveTimer.current = undefined;
      const { error } = saveWraps(currentWraps.current);
      setStorageError(error);
    }

    if (debounce) saveTimer.current = window.setTimeout(write, 400);
    else write();
  }

  function loadCsv(csvName: string, csvText: string, example?: Example, target?: SavedWrap) {
    const initialData = loadDataset(csvText);
    if (!initialData.table.rows.length) return false;
    const name = example
      ? fillTemplate(WORKSPACE.sampleName, { name: examples[example].label })
      : csvName.replace(/\.csv$/i, '').trim() || WORKSPACE.untitled;
    const settings = target?.settings ?? (example ? exampleSettings(example) : DEFAULT_SETTINGS);
    setDraft({ name, csvName, csvText, dataset: initialData, settings, targetId: target?.id });
    window.location.hash = '#/new/columns';
    return true;
  }

  // WordPress-style start: a working Wrap right away, filled with sample customers; real data comes later in Data.
  function createBlank() {
    const { gym } = examples;
    createAndOpen({ name: WORKSPACE.untitled, csvName: gym.name, csvText: gym.text, mapping: loadDataset(gym.text).detect.mapping, settings: { ...DEFAULT_SETTINGS, customSlides: [emptySlide(fillTemplate(BUILDER.slideN, { n: '1' }))] } }, 'design');
  }

  function replaceData(id: string, details: Pick<NewWrap, 'csvName' | 'csvText' | 'mapping'>) {
    changeWraps(currentWraps.current.map((wrap) => wrap.id === id ? { ...wrap, ...details, updatedAt: new Date().toISOString() } : wrap));
    window.location.hash = wrapHref(id, 'customers');
  }

  function createAndOpen(details: NewWrap, tab: WrapTab = 'customers') {
    const wrap = createWrap(details);
    changeWraps([wrap, ...currentWraps.current]);
    window.location.hash = wrapHref(wrap.id, tab);
  }

  function changeSettings(id: string, change: SetStateAction<Settings>) {
    changeWraps(currentWraps.current.map((wrap) => {
      if (wrap.id !== id) return wrap;
      const settings = typeof change === 'function' ? change(wrap.settings) : change;
      return updateWrap(wrap, settings);
    }), true);
  }

  function renderRoute() {
    if (route.page === 'home' || route.page === 'legacy') {
      return (
        <OwnerLayout storageError={storageError}>
          <WorkspaceHome
            wraps={wraps}
            onNew={createBlank}
            onSample={(example) => loadCsv(examples[example].name, examples[example].text, example)}
            onDuplicate={(wrap) => changeWraps([duplicateWrap(wrap), ...currentWraps.current])}
            onRemove={(id) => changeWraps(removeWrap(currentWraps.current, id))}
            onImport={createAndOpen}
            showcase={<HomeShowcase />}
          />
        </OwnerLayout>
      );
    }
    if (route.page === 'columns' && draft) {
      return (
        <OwnerLayout step="columns" storageError={storageError}>
          <Mapping
            dataset={draft.dataset}
            settings={draft.settings}
            onSettingsChange={(settings) => setDraft({ ...draft, settings })}
            onConfirm={(mapping, destination) => {
              const { dataset: _initialData, targetId, ...details } = draft;
              if (targetId) {
                replaceData(targetId, { csvName: details.csvName, csvText: details.csvText, mapping });
                return;
              }
              // The draft is cleared by the hash-change handler once the new route is active; clearing it here
              // would race the hash change and bounce the user back to the upload step.
              createAndOpen({ ...details, mapping }, destination === 'editor' ? 'design' : 'customers');
            }}
          />
        </OwnerLayout>
      );
    }
    if (route.page === 'new' || route.page === 'columns') {
      return (
        <OwnerLayout step="new" storageError={storageError}>
          <div className="owner-upload-layout">
            <Upload onLoad={loadCsv} />
            <aside className="owner-upload-layout__demo"><JuryQr /></aside>
          </div>
        </OwnerLayout>
      );
    }
    if (route.page === 'workspace' && openWrap && dataset) {
      return (
        <OwnerLayout active={{ wrap: openWrap, tab: route.tab }} storageError={storageError} actions={route.tab === 'design' && (
          <>
            <div className="builder-switch" role="group" aria-label={BUILDER.viewLabel}>
              {(['3d', 'flat'] as const).map((mode) => (
                <button key={mode} type="button" aria-pressed={editorView === mode} onClick={() => setEditorView(mode)}>
                  {mode === '3d' ? BUILDER.view3d : BUILDER.viewFlat}
                </button>
              ))}
            </div>
            <span className="builder-saved" aria-live="polite">{savedFlash ? BUILDER.saved : ''}</span>
            <button type="button" className="pill pill--primary" onClick={saveNow}>{BUILDER.save}</button>
          </>
        )}>
          {route.tab === 'customers' && isSample(openWrap) && (
            <p className="owner-sample-banner">
              {WORKSPACE.sampleBanner} <a href={wrapHref(openWrap.id, 'data')}>{WORKSPACE.sampleBannerLink}</a>
            </p>
          )}
          {route.tab === 'data' && (
            <section className="owner-screen owner-data" aria-labelledby="data-heading">
              <header className="owner-screen__header"><h1 id="data-heading">{WORKSPACE.dataTitle}</h1></header>
              <p className="owner-data__source">
                {isSample(openWrap)
                  ? WORKSPACE.dataSample
                  : fillTemplate(WORKSPACE.dataFile, { name: openWrap.csvName, customers: String(dataset.stats.totalCustomers) })}
              </p>
              <Upload onLoad={(name, text, example) => loadCsv(name, text, example, openWrap)} />
            </section>
          )}
          {route.tab === 'customers' && (
            <CustomerList key={openWrap.id} wrapId={openWrap.id} customers={dataset.stats.customers} businessType={openWrap.settings.businessType} />
          )}
          {route.tab === 'design' && (
            <Editor key={openWrap.id} wrapId={openWrap.id} dataset={dataset} settings={openWrap.settings} view={editorView} onSettingsChange={(settings) => changeSettings(openWrap.id, settings)} />
          )}
          {route.tab === 'export' && <ExportTab key={openWrap.id} wrap={openWrap} dataset={dataset} />}
        </OwnerLayout>
      );
    }
    if (route.page === 'wrapped' && openWrap && dataset) {
      const customer = dataset.stats.customers.find(({ customerKey }) => customerKey === route.customerKey);
      if (customer) return (
        <WrapView key={wrapHref(openWrap.id, `wrap/${route.customerKey}`)} stats={customer} settings={openWrap.settings}
          ctx={wrapContext(dataset)} onExit={() => { window.location.hash = wrapHref(openWrap.id, 'customers'); }} />
      );
    }
    if (demo) {
      const lotte = demo.stats.customers.find(({ name }) => name === 'Lotte Peeters');
      if (lotte && route.page === 'showcase') {
        return (
          <section className="phone-showcase">
            <Phone3D><WrapPlayer stats={lotte} settings={exampleSettings('gym')} ctx={wrapContext(demo)} preview /></Phone3D>
          </section>
        );
      }
      if (lotte && route.page === 'demo') {
        return <WrapView key="demo" stats={lotte} settings={exampleSettings('gym')} ctx={wrapContext(demo)} onExit={() => { window.location.hash = '#/'; }} />;
      }
    }
    if (route.page === 'load') return <OwnerLayout storageError={false}><p className="owner-panel owner-workspace__message" role={loadError ? 'alert' : 'status'}>{loadError || UI.loading}</p></OwnerLayout>;
    if (route.page === 'reward') return <RewardPage code={route.code} settings={rewardSettings} />;

    return (
      <OwnerLayout storageError={storageError}>
        <section className="owner-screen" aria-labelledby="route-title">
          <header className="owner-screen__header">
            <h1 id="route-title">{UI.unknownRoute}</h1>
            <a className="pill" href="#/">{WORKSPACE.back}</a>
          </header>
        </section>
      </OwnerLayout>
    );
  }

  const accent = openWrap?.settings.brandColor ?? (route.page === 'columns' ? draft?.settings.brandColor : undefined);
  return <main className="app" style={accent ? { '--owner-accent': accent } as CSSProperties : undefined}>{renderRoute()}</main>;
}

function WrapView(props: { stats: CustomerStats; settings: Settings; ctx: WrapContext; onExit: () => void }) {
  const card = useRef<HTMLDivElement>(null);
  return (
    <>
      <WrapPlayer
        {...props}
        rewardSlot={<RewardQr code={props.stats.rewardCode} />}
        onShare={() => { if (card.current) void shareCard(card.current, props.stats.firstName); }}
      />
      <ShareCard ref={card} stats={props.stats} settings={props.settings} ctx={props.ctx} />
    </>
  );
}
