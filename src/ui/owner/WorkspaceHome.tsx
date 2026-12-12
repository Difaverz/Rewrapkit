import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { fillTemplate, formatNumber, loadDataset, UI, WORKSPACE } from '../../engine';
import type { SavedWrap } from '../../engine';
import { parseEditorSettings } from './editorSettings';
import { parsePackage, parseSettings } from './packageApi';
import { SampleButtons } from './Upload';
import type { Example } from './Upload';
import { relativeUpdatedAt, wrapHref } from './workspace';

type NewWrap = Omit<SavedWrap, 'id' | 'createdAt' | 'updatedAt'>;

interface WorkspaceHomeProps {
  wraps: SavedWrap[];
  onNew(): void;
  onSample(example: Example): void;
  onDuplicate(wrap: SavedWrap): void;
  onRemove(id: string): void;
  onImport(wrap: NewWrap): void;
  /** The looping 3D phone story on the left. */
  showcase?: ReactNode;
}

export function WorkspaceHome({ wraps, onNew, onSample, onDuplicate, onRemove, onImport, showcase }: WorkspaceHomeProps) {
  const [showAll, setShowAll] = useState(false);
  const [importError, setImportError] = useState('');
  const [deleting, setDeleting] = useState<SavedWrap | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const importAttempt = useRef(0);
  const createLink = useRef<HTMLButtonElement>(null);
  const sorted = useMemo(() => [...wraps].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [wraps]);
  const shown = showAll ? sorted : sorted.slice(0, 5);
  const counts = useMemo(() => new Map(shown.map((wrap) => [wrap.id, loadDataset(wrap.csvText, wrap.mapping).stats.totalCustomers])), [shown]);
  const rows = shown.map((wrap) => ({ wrap, count: counts.get(wrap.id) ?? 0 }));

  useEffect(() => () => { importAttempt.current++; }, []);

  useEffect(() => {
    if (!deleting || !dialog.current || dialog.current.open) return;
    dialog.current.returnValue = '';
    dialog.current.showModal();
  }, [deleting]);

  async function importFile(file?: File) {
    if (!file) return;
    const attempt = ++importAttempt.current;
    setImportError('');
    try {
      const value: unknown = JSON.parse(await file.text());
      if (attempt !== importAttempt.current) return;
      const pkg = parsePackage(value);
      if (!pkg?.source && (pkg || parseSettings(value) || parseEditorSettings(value))) {
        setImportError(WORKSPACE.importNoSource);
        return;
      }
      if (!pkg?.source || !loadDataset(pkg.source.csv, pkg.mapping).table.rows.length) {
        setImportError(WORKSPACE.importInvalid);
        return;
      }
      onImport({
        name: pkg.source.name.replace(/\.csv$/i, '').trim() || WORKSPACE.untitled,
        csvName: pkg.source.name,
        csvText: pkg.source.csv,
        mapping: pkg.mapping,
        settings: pkg.settings,
      });
    } catch {
      if (attempt === importAttempt.current) setImportError(WORKSPACE.importInvalid);
    }
  }

  const now = Date.now();
  return (
    <section className="owner-home" aria-labelledby="wraps-heading">
      {showcase && <div className="owner-home__phone">{showcase}</div>}
      <div className="owner-home__main">
      <h1 id="wraps-heading" className="owner-home__title">{WORKSPACE.homeTitle}</h1>
      <div className="owner-home__start">
        <button className="owner-home__action owner-home__action--primary" ref={createLink} type="button" onClick={onNew}>
          <strong>{WORKSPACE.newWrap}</strong><span>{WORKSPACE.newWrapHint}</span>
        </button>
        <button className="owner-home__action" type="button" onClick={() => importInput.current?.click()}>
          <strong>{WORKSPACE.openFile}</strong><span>{WORKSPACE.openFileHint}</span>
        </button>
        <input
          ref={importInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(event) => {
            void importFile(event.currentTarget.files?.[0]);
            event.currentTarget.value = '';
          }}
        />
      </div>
      {importError && <p className="owner-workspace__message" role="alert">{importError}</p>}
      {rows.length === 0 ? (
        <div className="owner-panel owner-workspace__empty">
          <p>{WORKSPACE.empty}</p>
          <SampleButtons onSample={onSample} />
        </div>
      ) : (
        <>
        <div className="owner-home__recent-head">
          <h2>{WORKSPACE.recent}</h2>
          {sorted.length > 5 && (
            <button className="pill pill--quiet" type="button" onClick={() => setShowAll(!showAll)}>
              {showAll ? WORKSPACE.showRecent : fillTemplate(WORKSPACE.showAll, { n: String(sorted.length) })}
            </button>
          )}
        </div>
        <div className="owner-table-scroll" role="region" aria-labelledby="wraps-heading" tabIndex={0}>
          <table className="owner-table owner-workspace__table" role="table" aria-labelledby="wraps-heading">
            <thead role="rowgroup">
              <tr role="row">
                <th scope="col" role="columnheader">{WORKSPACE.name}</th>
                <th scope="col" role="columnheader">{WORKSPACE.business}</th>
                <th scope="col" role="columnheader" className="owner-table__number">{UI.customers}</th>
                <th scope="col" role="columnheader">{WORKSPACE.updated}</th>
                <th scope="col" role="columnheader"><span className="sr-only">{UI.actionsColumn}</span></th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {rows.map(({ wrap, count }) => (
                <tr key={wrap.id} role="row">
                  <th scope="row" role="rowheader" className="owner-workspace__name">
                    <a href={wrapHref(wrap.id, 'design')}><span className="owner-workspace__swatch" style={{ background: wrap.settings.brandColor }} aria-hidden="true" />{wrap.name}</a>
                  </th>
                  <td role="cell">
                    {wrap.settings.businessName}
                  </td>
                  <td role="cell" className="owner-table__number">
                    {formatNumber(count, 0)}
                  </td>
                  <td role="cell" className="owner-workspace__updated">
                    <time dateTime={wrap.updatedAt}>{relativeUpdatedAt(wrap.updatedAt, now)}</time>
                  </td>
                  <td role="cell" className="owner-workspace__row-actions">
                    <div className="owner-workspace__actions">
                      <a className="pill" href={wrapHref(wrap.id, 'design')}>{WORKSPACE.open}</a>
                      <button className="pill pill--quiet" type="button" onClick={() => onDuplicate(wrap)}>{WORKSPACE.duplicate}</button>
                      <a className="pill pill--quiet" href={wrapHref(wrap.id, 'export')}>{WORKSPACE.export}</a>
                      <button className="pill pill--quiet" type="button" onClick={() => setDeleting(wrap)}>{WORKSPACE.delete}</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
      </div>
      <dialog ref={dialog} className="owner-workspace__dialog" aria-labelledby="wrap-delete-title" onClose={() => {
        setDeleting(null);
        if (dialog.current?.returnValue === 'delete' && deleting) {
          onRemove(deleting.id);
          createLink.current?.focus();
        }
      }}>
        <h2 id="wrap-delete-title">{fillTemplate(WORKSPACE.deleteConfirm, { name: deleting?.name ?? '' })}</h2>
        <form method="dialog" className="owner-workspace__actions">
          <button autoFocus className="pill" type="submit" value="cancel">{WORKSPACE.cancel}</button>
          <button className="pill pill--primary" type="submit" value="delete">{WORKSPACE.delete}</button>
        </form>
      </dialog>
    </section>
  );
}
