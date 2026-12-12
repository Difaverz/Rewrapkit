import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_SETTINGS, loadDataset, slideTexts, UI } from './engine';
import type { BusinessType, Dataset, Mapping as ColumnMapping, Settings } from './engine';
import { CustomerList } from './ui/owner/CustomerList';
import { Mapping } from './ui/owner/Mapping';
import { examples, Upload } from './ui/owner/Upload';
import type { Example } from './ui/owner/Upload';

type Route =
  | { page: 'wrapped'; customerKey: string }
  | { page: 'upload' | 'mapping' | 'customers' | 'editor' | 'reward' | 'unknown' };

const settingsKey = 'wrapped.settings';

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
    const saved: Partial<Settings> | null = JSON.parse(localStorage.getItem(settingsKey) ?? 'null');
    return {
      businessName: typeof saved?.businessName === 'string' ? saved.businessName : DEFAULT_SETTINGS.businessName,
      businessType: saved?.businessType === 'orders' || saved?.businessType === 'bookings'
        ? saved.businessType
        : DEFAULT_SETTINGS.businessType,
      reward: typeof saved?.reward === 'string' ? saved.reward : DEFAULT_SETTINGS.reward,
      brandColor: typeof saved?.brandColor === 'string' && /^#[0-9a-f]{6}$/i.test(saved.brandColor)
        ? saved.brandColor
        : DEFAULT_SETTINGS.brandColor,
    };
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
  if (/^#\/reward\/[^/]+$/.test(hash)) return { page: 'reward' };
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
  const demo = useMemo(() => isDemo ? loadDataset(examples.gym.text) : null, [isDemo]);

  useEffect(() => {
    function onHashChange() {
      setRoute(readRoute());
    }

    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const { businessName, businessType, reward, brandColor } = settings;
    try {
      localStorage.setItem(settingsKey, JSON.stringify({ businessName, businessType, reward, brandColor }));
    } catch {
      // Settings stay available in memory when storage is disabled.
    }
  }, [settings]);

  useEffect(() => {
    if (!source && (route.page === 'customers' || route.page === 'mapping')) {
      window.location.replace('#/');
    }
  }, [route.page, source]);

  function loadCsv(_name: string, text: string, example?: Example) {
    setSource({ text, dataset: loadDataset(text) });
    if (example) setSettings((current) => exampleSettings(example, current));
    window.location.hash = '#/kolommen';
  }

  function confirmMapping(mapping: ColumnMapping) {
    if (!source) return;
    setSource({ ...source, dataset: loadDataset(source.text, mapping) });
    window.location.hash = '#/klanten';
  }

  function renderRoute() {
    if (route.page === 'mapping' && source) {
      return <Mapping dataset={source.dataset} settings={settings} onSettingsChange={setSettings} onConfirm={confirmMapping} />;
    }
    if (route.page === 'customers' && source) {
      return <CustomerList customers={source.dataset.stats.customers} />;
    }
    if (route.page === 'wrapped') {
      const dataset = demo ?? source?.dataset;
      const customer = dataset?.stats.customers.find((entry) =>
        isDemo ? entry.name === 'Lotte Peeters' : entry.customerKey === route.customerKey,
      );
      if (dataset && customer) {
        const slides = slideTexts(customer, isDemo ? exampleSettings('gym', DEFAULT_SETTINGS) : settings, {
          year: dataset.normalized.year,
          hasAmount: dataset.normalized.hasAmount,
          totalCustomers: dataset.stats.totalCustomers,
        });
        return (
          <section className="route-card" aria-labelledby="route-title">
            <h1 id="route-title">{customer.name}</h1>
            <ol className="route-card__slides">
              {slides.map(({ id, title }) => <li key={id}>{title}</li>)}
            </ol>
            <a className="pill" href={isDemo ? '#/' : '#/klanten'}>{isDemo ? UI.backToUpload : UI.customers}</a>
          </section>
        );
      }
    }
    if (route.page === 'upload' || route.page === 'mapping' || route.page === 'customers') {
      return <Upload onLoad={loadCsv} />;
    }

    const title = route.page === 'editor' ? UI.editorTitle : route.page === 'reward' ? UI.rewardTitle : UI.unknownRoute;
    return (
      <section className="route-card" aria-labelledby="route-title">
        <h1 id="route-title">{title}</h1>
        <a className="pill" href="#/">{UI.backToUpload}</a>
      </section>
    );
  }

  return <main className="app">{renderRoute()}</main>;
}
