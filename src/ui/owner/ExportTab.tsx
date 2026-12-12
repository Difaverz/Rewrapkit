import { useEffect, useRef, useState } from 'react';
import { WORKSPACE } from '../../engine/copy';
import type { Dataset, SavedWrap } from '../../engine/types';
import { buildPackage, customersCsv, slugify } from './packageApi';

function downloadFile(filename: string, type: string, contents: string) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function ExportTab({ wrap, dataset }: { wrap: SavedWrap; dataset: Dataset }) {
  const [includeSource, setIncludeSource] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const copyTimer = useRef<number | undefined>(undefined);
  const copyAttempt = useRef(0);
  const filename = `rewrap-${slugify(wrap.name)}`;
  const origin = location.origin + location.pathname;

  useEffect(() => () => {
    copyAttempt.current++;
    window.clearTimeout(copyTimer.current);
  }, []);

  function downloadPackage() {
    const source = includeSource ? { name: wrap.csvName, csv: wrap.csvText } : undefined;
    const pkg = buildPackage(dataset, wrap.settings, { origin, source });
    downloadFile(`${filename}.json`, 'application/json', JSON.stringify(pkg, null, 2));
  }

  function downloadCustomers() {
    const csv = customersCsv(buildPackage(dataset, wrap.settings, { origin }));
    downloadFile(`${filename}-customers.csv`, 'text/csv;charset=utf-8', csv);
  }

  function downloadSettings() {
    const settings = { ...wrap.settings, logo: wrap.settings.logo ?? null };
    downloadFile(`${filename}-settings.json`, 'application/json', JSON.stringify(settings, null, 2));
  }

  async function copyCode() {
    const attempt = ++copyAttempt.current;
    window.clearTimeout(copyTimer.current);
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(`${WORKSPACE.engineSample}\n\n// ${WORKSPACE.mcpCommand}`);
      if (attempt !== copyAttempt.current) return;
      setCopied(true);
      copyTimer.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      if (attempt !== copyAttempt.current) return;
      setCopied(false);
      setCopyError(true);
    }
  }

  return (
    <section className="owner-screen" aria-labelledby="export-heading">
      <header className="owner-screen__header"><h1 id="export-heading">{WORKSPACE.export}</h1></header>
      <ul className="owner-export__list">
        <li className="owner-export__row">
          <div>
            <h2>{WORKSPACE.packageTitle}</h2>
            <p>{WORKSPACE.packageDescription}</p>
            <label className="owner-export__source">
              <input type="checkbox" checked={includeSource} onChange={(event) => setIncludeSource(event.currentTarget.checked)} />
              {WORKSPACE.includeSource}
            </label>
          </div>
          <button className="pill" type="button" onClick={downloadPackage}>{WORKSPACE.download}</button>
        </li>
        <li className="owner-export__row">
          <div><h2>{WORKSPACE.customersTitle}</h2><p>{WORKSPACE.customersDescription}</p></div>
          <button className="pill" type="button" onClick={downloadCustomers}>{WORKSPACE.download}</button>
        </li>
        <li className="owner-export__row">
          <div><h2>{WORKSPACE.settingsTitle}</h2><p>{WORKSPACE.settingsDescription}</p></div>
          <button className="pill" type="button" onClick={downloadSettings}>{WORKSPACE.download}</button>
        </li>
        <li className="owner-export__row">
          <div>
            <h2>{WORKSPACE.useInCode}</h2>
            <p>{WORKSPACE.codeDescription}</p>
          </div>
          <button
            className="pill owner-export__copy"
            type="button"
            aria-label={copied ? WORKSPACE.copied : WORKSPACE.copy}
            data-copied={copied}
            onClick={() => void copyCode()}
          >
            <span aria-hidden="true">{WORKSPACE.copy}</span>
            <span aria-hidden="true">{WORKSPACE.copied}</span>
          </button>
          <div className="owner-export__code">
            <pre><code>{WORKSPACE.engineSample}</code></pre>
            <pre><code>{WORKSPACE.mcpCommand}</code></pre>
            <span className="sr-only" role="status">{copied && WORKSPACE.copied}</span>
            {copyError && <p className="owner-workspace__message" role="alert">{WORKSPACE.copyError}</p>}
          </div>
        </li>
      </ul>
    </section>
  );
}
