import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { DEFAULT_SETTINGS, EDITOR, loadDataset, UI } from './engine';
import type { BusinessType, CustomerStats, Dataset, Mapping as ColumnMapping, Settings, WrapContext } from './engine';
import { CustomerList } from './ui/owner/CustomerList';
import { Editor } from './ui/owner/Editor';
import { parseEditorSettings } from './ui/owner/editorSettings';
import { Mapping } from './ui/owner/Mapping';
import { examples, Upload } from './ui/owner/Upload';
import type { Example } from './ui/owner/Upload';
import { WrapPlayer } from './ui/player/WrapPlayer';
import { Phone3D } from './ui/player/Phone3D';
import { ShareCard, shareCard } from './ui/player/ShareCard';
import { RewardPage, RewardQr } from './ui/player/Reward';
import { JuryQr } from './ui/player/JuryQr';

type Route =
  | { page: 'wrapped'; customerKey: string }
  | { page: 'reward'; code: string }
  | { page: 'upload' | 'mapping' | 'customers' | 'editor' | 'showcase' | 'unknown' };

const settingsKey = 'rewrap.settings.v2';

const ownerSteps = [
  { id: 'upload', label: UI.stepUpload },
  { id: 'mapping', label: UI.stepColumns },
  { id: 'customers', label: UI.customers },
  { id: 'editor', label: EDITOR.customise },
] as const;

function OwnerLayout({ step, children }: { step: typeof ownerSteps[number]['id']; children: ReactNode }) {
  return (
    <div className="owner-layout">
      <header className="owner-topbar">
        <div className="owner-topbar__inner">
          <a className="owner-topbar__brand" href="#/">{UI.appTitle}</a>
          <nav aria-label={UI.progressLabel}>
            <ol className="owner-steps">
              {ownerSteps.filter(({ id }) => id !== 'editor' || step === 'editor').map(({ id, label }) => (
                <li key={id} aria-current={id === step ? 'step' : undefined}>{label}</li>
              ))}
            </ol>
          </nav>
        </div>
      </header>
      <div className="owner-layout__content">{children}</div>
    </div>
  );
}

const exampleTypes: Record<Example, BusinessType> = {
  gym: 'visits',
  webshop: 'orders',
  simracing: 'bookings',
};

function exampleSettings(example: Example, settings: Settings): Settings {
  return {
    ...settings,
    businessName: UI.exampleBusinessNames[example],
    businessType: exampleTypes[example],
  };
}

function readSettings(): Settings {
  try {
    const saved = parseEditorSettings(JSON.parse(localStorage.getItem(settingsKey) ?? 'null'));
    const { logo: _logo, ...remembered } = saved ?? {};
    return { ...DEFAULT_SETTINGS, ...remembered };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function readRoute(): Route {
  const hash = window.location.hash;
  if (!hash || hash === '#/') return { page: 'upload' };
  if (hash === '#/kolommen') return { page: 'mapping' };
  if (hash === '#/klanten') return { page: 'customers' };
  if (hash === '#/editor') return { page: 'editor' };
  if (hash === '#/showcase') return { page: 'showcase' };
  const reward = /^#\/reward\/([^/]+)$/.exec(hash);
  if (reward) return { page: 'reward', code: reward[1] };
  const wrapped = /^#\/wrap\/([^/]+)$/.exec(hash);
  if (wrapped) {
    try {
      return { page: 'wrapped', customerKey: decodeURIComponent(wrapped[1]) };
    } catch {
      return { page: 'unknown' };
    }
  }
  return { page: 'unknown' };
}

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [source, setSource] = useState<{ text: string; dataset: Dataset } | null>(null);
  const [settings, setSettings] = useState(readSettings);
  const isDemo = route.page === 'wrapped' && route.customerKey === 'demo';
  const usesGymDemo = isDemo || route.page === 'showcase';
  const demo = useMemo(() => usesGymDemo ? loadDataset(examples.gym.text) : null, [usesGymDemo]);

  useEffect(() => {
    document.title = UI.appTitle;
    function onHashChange() {
      setRoute(readRoute());
    }

    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const { businessName, businessType, reward, brandColor, slides, slideOrder } = settings;
    try {
      localStorage.setItem(settingsKey, JSON.stringify({ businessName, businessType, reward, brandColor, slides, slideOrder }));
    } catch {
      // Settings stay available in memory when storage is disabled.
    }
  }, [settings]);

  useEffect(() => {
    if (!source && (route.page === 'customers' || route.page === 'mapping' || route.page === 'editor')) {
      window.location.replace('#/');
    }
  }, [route.page, source]);

  function loadCsv(_name: string, text: string, example?: Example) {
    const dataset = loadDataset(text);
    if (dataset.table.rows.length === 0) return false;
    setSource({ text, dataset });
    if (example) setSettings((current) => exampleSettings(example, current));
    window.location.hash = '#/kolommen';
    return true;
  }

  function confirmMapping(mapping: ColumnMapping, destination: 'customers' | 'editor') {
    if (!source) return;
    setSource({ ...source, dataset: loadDataset(source.text, mapping) });
    window.location.hash = destination === 'editor' ? '#/editor' : '#/klanten';
  }

  function renderRoute() {
    if (route.page === 'mapping' && source) {
      return (
        <OwnerLayout step="mapping">
          <Mapping dataset={source.dataset} settings={settings} onSettingsChange={setSettings} onConfirm={confirmMapping} />
        </OwnerLayout>
      );
    }
    if (route.page === 'showcase' && demo) {
      const lotte = demo.stats.customers.find(({ name }) => name === 'Lotte Peeters');
      if (lotte) {
        return (
          <section className="phone-showcase">
            <Phone3D>
              <WrapPlayer
                stats={lotte}
                settings={exampleSettings('gym', DEFAULT_SETTINGS)}
                ctx={{ year: demo.normalized.year, hasAmount: demo.normalized.hasAmount, totalCustomers: demo.stats.totalCustomers }}
                preview
              />
            </Phone3D>
          </section>
        );
      }
    }
    if (route.page === 'customers' && source) {
      return (
        <OwnerLayout step="customers">
          <CustomerList customers={source.dataset.stats.customers} businessType={settings.businessType} />
        </OwnerLayout>
      );
    }
    if (route.page === 'editor' && source) {
      return (
        <OwnerLayout step="editor">
          <Editor dataset={source.dataset} settings={settings} onSettingsChange={setSettings} />
        </OwnerLayout>
      );
    }
    if (route.page === 'wrapped') {
      const dataset = demo ?? source?.dataset;
      const customer = dataset?.stats.customers.find((entry) =>
        isDemo ? entry.name === 'Lotte Peeters' : entry.customerKey === route.customerKey,
      );
      if (dataset && customer) {
        return (
          <WrapView
            key={route.customerKey}
            stats={customer}
            settings={isDemo ? exampleSettings('gym', DEFAULT_SETTINGS) : settings}
            ctx={{
              year: dataset.normalized.year,
              hasAmount: dataset.normalized.hasAmount,
              totalCustomers: dataset.stats.totalCustomers,
            }}
            onExit={() => { window.location.hash = isDemo ? '#/' : '#/klanten'; }}
          />
        );
      }
    }
    if (route.page === 'reward') {
      return <RewardPage code={route.code} settings={settings} />;
    }
    if (route.page === 'upload' || route.page === 'mapping' || route.page === 'customers' || route.page === 'editor') {
      return (
        <OwnerLayout step="upload">
          <div className="owner-upload-layout">
            <Upload onLoad={loadCsv} />
            <aside className="owner-upload-layout__demo"><JuryQr /></aside>
          </div>
        </OwnerLayout>
      );
    }

    return (
      <OwnerLayout step="upload">
        <section className="owner-screen" aria-labelledby="route-title">
          <header className="owner-screen__header">
            <h1 id="route-title">{UI.unknownRoute}</h1>
            <a className="pill" href="#/">{UI.backToUpload}</a>
          </header>
        </section>
      </OwnerLayout>
    );
  }

  return <main className="app" style={{ '--owner-accent': settings.brandColor } as CSSProperties}>{renderRoute()}</main>;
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
