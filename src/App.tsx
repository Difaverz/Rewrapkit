import { useEffect, useState } from 'react';
import { UI } from './engine/copy';
import { Upload } from './ui/owner/Upload';

type Route = 'upload' | 'customers' | 'wrapped' | 'editor' | 'reward' | 'unknown';

const routeTitles = {
  customers: UI.customers,
  wrapped: UI.wrapTitle,
  editor: UI.editorTitle,
  reward: UI.rewardTitle,
  unknown: UI.unknownRoute,
};

function readRoute(): Route {
  const hash = window.location.hash;
  if (!hash || hash === '#/') return 'upload';
  if (hash === '#/klanten') return 'customers';
  if (hash === '#/editor') return 'editor';
  if (/^#\/wrap\/[^/]+$/.test(hash)) return 'wrapped';
  if (/^#\/reward\/[^/]+$/.test(hash)) return 'reward';
  return 'unknown';
}

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [csv, setCsv] = useState<{ name: string; text: string } | null>(null);

  useEffect(() => {
    function onHashChange() {
      setRoute(readRoute());
    }

    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  function loadCsv(name: string, text: string) {
    setCsv({ name, text });
    window.location.hash = '#/klanten';
  }

  return (
    <main className="app">
      {route === 'upload' ? (
        <Upload onLoad={loadCsv} />
      ) : (
        <section className="route-card" aria-labelledby="route-title">
          <h1 id="route-title">{routeTitles[route]}</h1>
          {route === 'customers' && csv && (
            <p className="route-card__file">
              <span>{csv.name}</span>
              <span>{UI.csvLineCount.replace('{n}', String(csv.text.split('\n').length - 1))}</span>
            </p>
          )}
          <a className="pill" href="#/">{UI.backToUpload}</a>
        </section>
      )}
    </main>
  );
}
