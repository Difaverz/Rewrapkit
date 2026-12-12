import { useRef, useState } from 'react';
import type { Dispatch, DragEvent, SetStateAction } from 'react';
import {
  DEFAULT_SLIDES, EDITOR, fillTemplate, orderedSlideIds, PERSONA_TEXT, SLIDE_IDS, SLIDE_LABELS,
  slideVariables, UI, unknownVariables,
} from '../../engine/copy';
import type { Dataset, Settings, SlideId, SlideOverride } from '../../engine/types';
import { WrapPlayer } from '../player/WrapPlayer';
import { Phone3D } from '../player/Phone3D';
import { BrandFields } from './BrandFields';
import { acceptsLogo, parseEditorSettings } from './editorSettings';
import { parseSettings } from './packageApi';
import { wrapHref } from './workspace';

interface EditorProps {
  wrapId: string;
  dataset: Dataset;
  settings: Settings;
  onSettingsChange: Dispatch<SetStateAction<Settings>>;
}

type Field = 'title' | 'subtitle';
const knownVariables = SLIDE_IDS.flatMap(slideVariables);

export function Editor({ dataset, settings, onSettingsChange, wrapId }: EditorProps) {
  const { customers, totalCustomers } = dataset.stats;
  const [customerKey, setCustomerKey] = useState(customers[0]?.customerKey ?? '');
  const [expanded, setExpanded] = useState<SlideId | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: SlideId; after: boolean } | null>(null);
  const [logoError, setLogoError] = useState(false);
  const [importError, setImportError] = useState(false);

  const dragId = useRef<SlideId | null>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const subtitleRef = useRef<HTMLTextAreaElement>(null);
  const lastField = useRef<Field>('title');
  const logoAttempt = useRef(0);
  const importAttempt = useRef(0);
  const logoInput = useRef<HTMLInputElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const order = orderedSlideIds(settings.slideOrder);
  const customer = customers.find((entry) => entry.customerKey === customerKey) ?? customers[0];

  function updateSlide(id: SlideId, patch: SlideOverride) {
    onSettingsChange((current) => ({
      ...current,
      slides: { ...current.slides, [id]: { ...current.slides?.[id], ...patch } },
    }));
  }

  function resetSlide(id: SlideId) {
    onSettingsChange((current) => {
      const slides = { ...current.slides };
      delete slides[id];
      return { ...current, slides };
    });
  }

  function moveSlide(id: SlideId, target: SlideId, after: boolean) {
    if (id === target) return;
    onSettingsChange((current) => {
      const result = orderedSlideIds(current.slideOrder).filter((entry) => entry !== id);
      result.splice(result.indexOf(target) + Number(after), 0, id);
      return { ...current, slideOrder: result };
    });
  }

  function isAfter(event: DragEvent<HTMLLIElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return event.clientY > rect.top + rect.height / 2;
  }

  function insertVariable(id: SlideId, variable: string) {
    const field = lastField.current;
    const input = (field === 'title' ? titleRef : subtitleRef).current;
    if (!input) return;
    const token = `{${variable}}`;
    const caret = input.selectionStart + token.length;
    const value = input.value.slice(0, input.selectionStart) + token + input.value.slice(input.selectionEnd);
    updateSlide(id, { [field]: value });
    input.focus();
    requestAnimationFrame(() => input.setSelectionRange(caret, caret));
  }

  function readLogo(file?: File) {
    if (!file) return;
    const attempt = ++logoAttempt.current;
    if (!acceptsLogo(file)) {
      setLogoError(true);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (attempt !== logoAttempt.current || typeof reader.result !== 'string') return;
      const logo = reader.result;
      setLogoError(false);
      onSettingsChange((current) => ({ ...current, logo }));
    };
    reader.onerror = () => { if (attempt === logoAttempt.current) setLogoError(true); };
    reader.readAsDataURL(file);
  }

  async function importSettings(file?: File) {
    if (!file) return;
    const attempt = ++importAttempt.current;
    try {
      const input: unknown = JSON.parse(await file.text());
      const imported = parseSettings(input) ?? parseEditorSettings(input);
      if (!imported) throw new Error();
      if (attempt !== importAttempt.current) return;
      if (Object.hasOwn(imported, 'logo')) {
        logoAttempt.current++;
        setLogoError(false);
      }
      onSettingsChange((current) => ({ ...current, ...imported }));
      setImportError(false);
    } catch {
      if (attempt === importAttempt.current) setImportError(true);
    }
  }

  function exportSettings() {
    const data = JSON.stringify({ ...settings, slides: settings.slides ?? {}, slideOrder: order, logo: settings.logo ?? null }, null, 2);
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.download = 'rewrap-settings.json';
    anchor.href = url;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const preview = customer ? (
    <WrapPlayer
      key={customer.customerKey}
      stats={customer}
      settings={settings}
      ctx={{
        year: dataset.normalized.year,
        hasAmount: dataset.normalized.hasAmount,
        totalCustomers,
      }}
      preview
      startAt={expanded ?? undefined}
    />
  ) : null;

  return (
    <section className="owner-screen owner-editor" aria-labelledby="editor-heading">
      <header className="owner-screen__header">
        <h1 id="editor-heading">{EDITOR.title}</h1>
        <a className="pill" href={wrapHref(wrapId, 'customers')}>{EDITOR.backToCustomers}</a>
      </header>

      <div className="owner-editor__grid">
        <div className="owner-editor__controls">
          <section className="owner-panel" aria-labelledby="editor-slides">
            <h2 id="editor-slides">{EDITOR.slides}</h2>
            <ol className="owner-editor__slides">
              {order.map((id, index) => {
                const override = settings.slides?.[id];
                const open = expanded === id;
                const unknown = new Set([
                  ...unknownVariables(override?.title ?? '', knownVariables),
                  ...unknownVariables(override?.subtitle ?? '', knownVariables),
                ]);
                return (
                  <li
                    key={id}
                    className="owner-editor__slide"
                    data-drop={dropTarget?.id === id ? (dropTarget.after ? 'after' : 'before') : undefined}
                    onDragOver={(event) => {
                      if (!dragId.current || dragId.current === id) return;
                      event.preventDefault();
                      event.dataTransfer.dropEffect = 'move';
                      const after = isAfter(event);
                      if (dropTarget?.id !== id || dropTarget.after !== after) setDropTarget({ id, after });
                    }}
                    onDragLeave={(event) => {
                      if (dropTarget?.id !== id) return;
                      if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
                      setDropTarget(null);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      if (dragId.current) moveSlide(dragId.current, id, isAfter(event));
                      dragId.current = null;
                      setDropTarget(null);
                    }}
                  >
                    <div className="owner-editor__row">
                      <span
                        className="owner-editor__handle"
                        title={EDITOR.dragToReorder}
                        aria-hidden="true"
                        draggable
                        onDragStart={(event) => {
                          dragId.current = id;
                          event.dataTransfer.effectAllowed = 'move';
                          event.dataTransfer.setData('text/plain', id);
                        }}
                        onDragEnd={() => {
                          dragId.current = null;
                          setDropTarget(null);
                        }}
                      >⠿</span>
                      <label className="owner-editor__visibility">
                        <input
                          type="checkbox"
                          aria-label={`${EDITOR.showSlide}: ${SLIDE_LABELS[id]}`}
                          checked={override?.enabled !== false}
                          onChange={(event) => updateSlide(id, { enabled: event.currentTarget.checked })}
                        />
                      </label>
                      <button
                        className="owner-editor__expand"
                        type="button"
                        aria-expanded={open}
                        aria-controls={`editor-slide-${id}`}
                        onClick={() => {
                          lastField.current = 'title';
                          setExpanded(open ? null : id);
                        }}
                      >
                        {SLIDE_LABELS[id]}
                        <svg viewBox="0 0 16 16" aria-hidden="true"><path d={open ? 'm4 10 4-4 4 4' : 'm4 6 4 4 4-4'} /></svg>
                      </button>
                      <button
                        className="owner-editor__move"
                        type="button"
                        aria-label={`${EDITOR.moveUp}: ${SLIDE_LABELS[id]}`}
                        disabled={index === 0}
                        onClick={() => moveSlide(id, order[index - 1], false)}
                      ><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3m-4 4 4-4 4 4" /></svg></button>
                      <button
                        className="owner-editor__move"
                        type="button"
                        aria-label={`${EDITOR.moveDown}: ${SLIDE_LABELS[id]}`}
                        disabled={index === order.length - 1}
                        onClick={() => moveSlide(id, order[index + 1], true)}
                      ><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10m-4-4 4 4 4-4" /></svg></button>
                    </div>

                    <div id={`editor-slide-${id}`} className="owner-editor__fields" hidden={!open}>
                      {open && (
                        <>
                          <label>
                            {EDITOR.titleLabel}
                            <textarea
                              ref={titleRef}
                              className="owner-field"
                              rows={2}
                              value={override?.title ?? ''}
                              placeholder={DEFAULT_SLIDES[id].title}
                              onFocus={() => { lastField.current = 'title'; }}
                              onChange={(event) => updateSlide(id, { title: event.currentTarget.value || undefined })}
                            />
                          </label>
                          <label>
                            {EDITOR.subtitle}
                            <textarea
                              ref={subtitleRef}
                              className="owner-field"
                              rows={2}
                              value={override?.subtitle ?? ''}
                              placeholder={DEFAULT_SLIDES[id].subtitle}
                              onFocus={() => { lastField.current = 'subtitle'; }}
                              onChange={(event) => updateSlide(id, { subtitle: event.currentTarget.value || undefined })}
                            />
                          </label>
                          <div>
                            <span>{EDITOR.variables}</span>
                            <div className="owner-editor__chips">
                              {slideVariables(id).map((variable) => (
                                <button key={variable} className="pill owner-editor__chip" type="button" onClick={() => insertVariable(id, variable)}>
                                  {`{${variable}}`}
                                </button>
                              ))}
                            </div>
                          </div>
                          {unknown.size > 0 && (
                            <ul className="owner-editor__warning" aria-live="polite">
                              {[...unknown].map((variable) => (
                                <li key={variable}>{fillTemplate(EDITOR.unknownVariable, { x: `{${variable}}` })}</li>
                              ))}
                            </ul>
                          )}
                          {id === 'ritme' && (
                            <details>
                              <summary>{UI.personaColumn}</summary>
                              <ul className="owner-editor__persona">
                                {Object.values(PERSONA_TEXT).map(({ title, subtitle }) => (
                                  <li key={title}><strong>{title}</strong><br />{subtitle}</li>
                                ))}
                              </ul>
                            </details>
                          )}
                          <button className="pill" type="button" onClick={() => resetSlide(id)}>{EDITOR.reset}</button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="owner-panel owner-mapping__settings" aria-labelledby="editor-brand">
            <h2 id="editor-brand">{EDITOR.brand}</h2>
            <BrandFields settings={settings} onSettingsChange={onSettingsChange} />
            <fieldset className="owner-editor__logo">
              <legend>{EDITOR.logo}</legend>
              <p>{EDITOR.logoRequirements}</p>
              {settings.logo && <img src={settings.logo} alt={EDITOR.logo} />}
              <div className="owner-editor__actions">
                <input
                  ref={logoInput}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml"
                  hidden
                  onChange={(event) => {
                    readLogo(event.currentTarget.files?.[0]);
                    event.currentTarget.value = '';
                  }}
                />
                <button className="pill" type="button" onClick={() => logoInput.current?.click()}>{EDITOR.uploadLogo}</button>
                {settings.logo && (
                  <button className="pill" type="button" onClick={() => {
                    logoAttempt.current++;
                    setLogoError(false);
                    onSettingsChange((current) => ({ ...current, logo: undefined }));
                  }}>{EDITOR.removeLogo}</button>
                )}
              </div>
              {logoError && <p className="owner-editor__warning" role="alert">{EDITOR.logoRequirements}</p>}
            </fieldset>
          </section>

          <div className="owner-editor__actions">
            <button className="pill" type="button" onClick={exportSettings}>{EDITOR.exportSettings}</button>
            <button className="pill" type="button" onClick={() => importInput.current?.click()}>{EDITOR.importSettings}</button>
            <input
              ref={importInput}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(event) => {
                void importSettings(event.currentTarget.files?.[0]);
                event.currentTarget.value = '';
              }}
            />
          </div>
          {importError && <p className="owner-editor__warning" role="alert">{EDITOR.invalidSettings}</p>}
        </div>

        <aside className="owner-editor__preview">
          <label>
            {EDITOR.previewAs}
            <select
              className="owner-field"
              value={customer?.customerKey ?? ''}
              disabled={!customer}
              onChange={(event) => setCustomerKey(event.currentTarget.value)}
            >
              {!customer && <option value="">{UI.noCustomers}</option>}
              {customers.map((entry) => <option key={entry.customerKey} value={entry.customerKey}>{entry.name}</option>)}
            </select>
          </label>
          {preview && <Phone3D className="owner-editor__phone">{preview}</Phone3D>}
        </aside>
      </div>
    </section>
  );
}
