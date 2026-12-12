import { useMemo, useRef, useState } from 'react';
import type { CSSProperties, Dispatch, DragEvent, ReactNode, SetStateAction } from 'react';
import {
  BUILDER, EDITOR, emptySlide, EXAMPLE_STATS, fillTemplate, newBlock, newId, presetSlides, slideVars, storyVars, VARIABLE_NAMES,
} from '../../engine';
import type { Block, BlockKind, CustomSlide, Dataset, Settings, SlideShow, SlideTheme, WrapContext } from '../../engine/types';
import { BlockSlide, blockVars } from '../player/BlockSlide';
import { storyPalette } from '../player/palette';
import { Phone3D, phoneScreen } from '../player/Phone3D';
import { BrandFields } from './BrandFields';
import { acceptsLogo } from './editorSettings';
import '../player/player.css';

export type EditorView = '3d' | 'flat';

interface EditorProps {
  wrapId: string;
  dataset: Dataset;
  settings: Settings;
  onSettingsChange: Dispatch<SetStateAction<Settings>>;
  view: EditorView;
}

const phoneFill = 0.925; // phone body height share: half the default 7.5% margin top and bottom
const blockKinds = Object.keys(BUILDER.blockKinds) as BlockKind[];
const themes = Object.keys(BUILDER.themes) as SlideTheme[];
const shows = Object.keys(BUILDER.shows) as SlideShow[];

function readImage(file: File | undefined, done: (url: string) => void) {
  if (!file || !acceptsLogo(file)) return;
  const reader = new FileReader();
  reader.onload = () => { if (typeof reader.result === 'string') done(reader.result); };
  reader.readAsDataURL(file);
}

/** Blender-style section: one line until opened. */
function Section({ title, open, onToggle, children, actions }: {
  title: ReactNode; open: boolean; onToggle(): void; children: ReactNode; actions?: ReactNode;
}) {
  return (
    <div className="builder-section" data-open={open ? '' : undefined}>
      <div className="builder-section__head">
        <button type="button" className="builder-section__toggle" aria-expanded={open} onClick={onToggle}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4" /></svg>
          <span>{title}</span>
        </button>
        {actions}
      </div>
      {open && <div className="builder-section__body">{children}</div>}
    </div>
  );
}

function NumberField({ label, value, onChange, step = 1 }: { label: string; value: number; onChange(value: number): void; step?: number }) {
  return (
    <label className="builder-field">
      <span>{label}</span>
      <input
        className="owner-field"
        type="number"
        step={step}
        value={Number.isFinite(value) ? value : 0}
        onChange={(event) => { const next = event.currentTarget.valueAsNumber; if (Number.isFinite(next)) onChange(next); }}
      />
    </label>
  );
}

export function Editor({ dataset, settings, onSettingsChange, view }: EditorProps) {
  const [standard] = useState(() => presetSlides(settings));
  const slides = settings.customSlides ?? standard;
  const [activeId, setActiveId] = useState<string | null>(slides[0]?.id ?? null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openSections, setOpenSections] = useState<Set<string>>(() => new Set());
  const [dropTarget, setDropTarget] = useState<{ id: string; after: boolean } | null>(null);
  const dragId = useRef<string | null>(null);
  const textRefs = useRef(new Map<string, HTMLTextAreaElement>());
  const active = slides.find((slide) => slide.id === activeId) ?? slides[0];

  const ctx: WrapContext = useMemo(() => ({
    year: dataset.normalized.year, hasAmount: dataset.normalized.hasAmount, totalCustomers: dataset.stats.totalCustomers,
  }), [dataset]);
  const exampleVars = useMemo(() => storyVars(EXAMPLE_STATS, slideVars(EXAMPLE_STATS, settings, ctx)), [settings, ctx]);
  const vars = blockVars(exampleVars, settings.examples);
  const palette = useMemo(() => storyPalette(settings.brandColor, active?.theme ?? 'ink'), [settings.brandColor, active?.theme]);

  const isOpen = (key: string) => openSections.has(key);
  function toggle(key: string, force?: boolean) {
    setOpenSections((current) => {
      const next = new Set(current);
      if (force ?? !next.has(key)) next.add(key); else next.delete(key);
      return next;
    });
  }

  function setSlides(change: (slides: CustomSlide[]) => CustomSlide[]) {
    onSettingsChange((current) => ({ ...current, customSlides: change(current.customSlides ?? standard) }));
  }
  function updateSlide(id: string, patch: Partial<CustomSlide>) {
    setSlides((list) => list.map((slide) => slide.id === id ? { ...slide, ...patch } : slide));
  }
  function updateBlock(slideId: string, blockId: string, patch: Partial<Block>) {
    setSlides((list) => list.map((slide) => slide.id !== slideId ? slide : {
      ...slide, blocks: slide.blocks.map((block) => block.id === blockId ? { ...block, ...patch } : block),
    }));
  }
  function addSlide(slide: CustomSlide, afterId?: string) {
    setSlides((list) => {
      const index = afterId ? list.findIndex((entry) => entry.id === afterId) : -1;
      const next = [...list];
      next.splice(index < 0 ? next.length : index + 1, 0, slide);
      return next;
    });
    setActiveId(slide.id);
    setSelectedId(null);
  }
  function removeSlide(id: string) {
    const index = slides.findIndex((slide) => slide.id === id);
    setSlides((list) => list.filter((slide) => slide.id !== id));
    setActiveId(slides[index + 1]?.id ?? slides[index - 1]?.id ?? null);
  }
  function moveSlide(id: string, targetId: string, after: boolean) {
    if (id === targetId) return;
    setSlides((list) => {
      const moving = list.find((slide) => slide.id === id);
      if (!moving) return list;
      const rest = list.filter((slide) => slide.id !== id);
      rest.splice(rest.findIndex((slide) => slide.id === targetId) + Number(after), 0, moving);
      return rest;
    });
  }
  function addBlock(slide: CustomSlide, kind: BlockKind) {
    const block = newBlock(kind);
    updateSlide(slide.id, { blocks: [...slide.blocks, block] });
    selectBlock(block.id);
  }
  function selectBlock(id: string | null) {
    setSelectedId(id);
    if (!id) return;
    toggle(`block:${id}`, true);
    requestAnimationFrame(() => document.querySelector(`[data-block="${id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }
  function insertVariable(slideId: string, block: Block, variable: string) {
    const input = textRefs.current.get(block.id);
    const token = `{${variable}}`;
    const text = block.text ?? '';
    const start = input?.selectionStart ?? text.length;
    const end = input?.selectionEnd ?? text.length;
    updateBlock(slideId, block.id, { text: text.slice(0, start) + token + text.slice(end) });
    requestAnimationFrame(() => { input?.focus(); input?.setSelectionRange(start + token.length, start + token.length); });
  }

  const frame = (editable: boolean) => active ? (
    <div className="wrap-stage wrap-stage--preview builder-stage">
      <div className="story-frame" style={palette as CSSProperties}>
        <BlockSlide
          key={active.id}
          slide={active}
          vars={vars}
          stats={EXAMPLE_STATS}
          settings={settings}
          ctx={ctx}
          active
          editing={editable ? {
            selectedId,
            onSelect: selectBlock,
            onCommit: (blockId, box) => updateBlock(active.id, blockId, box),
          } : undefined}
        />
        {active.blocks.length === 0 && <p className="builder-stage__empty">{BUILDER.emptySlide}</p>}
      </div>
    </div>
  ) : <p className="builder-stage__empty">{BUILDER.noSlidesShown}</p>;

  function blockPanel(slide: CustomSlide, block: Block) {
    const key = `block:${block.id}`;
    const isText = block.kind === 'text' || block.kind === 'number';
    const label = BUILDER.blockKinds[block.kind];
    return (
      <li key={block.id} data-block={block.id} className="builder-block" data-selected={selectedId === block.id ? '' : undefined}>
        <Section
          title={<>{label}{isText && block.text ? <em className="builder-block__preview">{fillTemplate(block.text, vars)}</em> : null}</>}
          open={isOpen(key)}
          onToggle={() => { toggle(key); setSelectedId(block.id); }}
          actions={(
            <button type="button" className="builder-icon" aria-label={`${BUILDER.deleteBlock}: ${label}`} onClick={() => updateSlide(slide.id, { blocks: slide.blocks.filter((entry) => entry.id !== block.id) })}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8" /></svg>
            </button>
          )}
        >
          {isText && (
            <>
              <label className="builder-field builder-field--wide">
                <span>{BUILDER.content}</span>
                <textarea
                  ref={(element) => { if (element) textRefs.current.set(block.id, element); else textRefs.current.delete(block.id); }}
                  className="owner-field"
                  rows={2}
                  value={block.text ?? ''}
                  onChange={(event) => updateBlock(slide.id, block.id, { text: event.currentTarget.value })}
                />
              </label>
              <label className="builder-field builder-field--wide">
                <span className="sr-only">{BUILDER.insertVariable}</span>
                <select className="owner-field" value="" onChange={(event) => { if (event.currentTarget.value) insertVariable(slide.id, block, event.currentTarget.value); }}>
                  <option value="">{BUILDER.insertVariable}</option>
                  {VARIABLE_NAMES.map((name) => <option key={name} value={name}>{`{${name}}`} · {vars[name] || '—'}</option>)}
                </select>
              </label>
            </>
          )}
          {block.kind === 'image' && (
            <div className="builder-row">
              <label className="pill">
                {BUILDER.uploadImage}
                <input type="file" accept="image/png,image/jpeg,image/svg+xml" hidden onChange={(event) => {
                  readImage(event.currentTarget.files?.[0], (src) => updateBlock(slide.id, block.id, { src }));
                  event.currentTarget.value = '';
                }} />
              </label>
              {block.src && <button className="pill" type="button" onClick={() => updateBlock(slide.id, block.id, { src: '' })}>{BUILDER.useLogo}</button>}
            </div>
          )}
          <Section title={BUILDER.positionSize} open={isOpen(`${key}:box`)} onToggle={() => toggle(`${key}:box`)}>
            <div className="builder-grid">
              <NumberField label={BUILDER.x} value={block.x} onChange={(x) => updateBlock(slide.id, block.id, { x })} />
              <NumberField label={BUILDER.y} value={block.y} onChange={(y) => updateBlock(slide.id, block.id, { y })} />
              <NumberField label={BUILDER.w} value={block.w} onChange={(w) => updateBlock(slide.id, block.id, { w: Math.max(1, w) })} />
              <NumberField label={BUILDER.h} value={block.h} onChange={(h) => updateBlock(slide.id, block.id, { h: Math.max(1, h) })} />
            </div>
          </Section>
          {isText && (
            <Section title={BUILDER.textStyle} open={isOpen(`${key}:style`)} onToggle={() => toggle(`${key}:style`)}>
              <div className="builder-grid">
                <NumberField label={BUILDER.size} step={0.5} value={block.size ?? 8} onChange={(size) => updateBlock(slide.id, block.id, { size: Math.min(80, Math.max(0.5, size)) })} />
                <label className="builder-field">
                  <span>{BUILDER.weight}</span>
                  <select className="owner-field" value={block.weight ?? 700} onChange={(event) => updateBlock(slide.id, block.id, { weight: Number(event.currentTarget.value) })}>
                    {Object.entries(BUILDER.weights).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                  </select>
                </label>
                <label className="builder-field">
                  <span>{BUILDER.align}</span>
                  <select className="owner-field" value={block.align ?? 'left'} onChange={(event) => updateBlock(slide.id, block.id, { align: event.currentTarget.value as Block['align'] })}>
                    {Object.entries(BUILDER.aligns).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                  </select>
                </label>
                <label className="builder-field">
                  <span>{BUILDER.color}</span>
                  <span className="builder-row">
                    <input type="color" className="builder-color" value={block.color || '#ffffff'} onChange={(event) => updateBlock(slide.id, block.id, { color: event.currentTarget.value })} />
                    {block.color && <button type="button" className="pill" onClick={() => updateBlock(slide.id, block.id, { color: '' })}>{BUILDER.themeColor}</button>}
                  </span>
                </label>
                <label className="builder-check">
                  <input type="checkbox" checked={!!block.italic} onChange={(event) => updateBlock(slide.id, block.id, { italic: event.currentTarget.checked })} />
                  {BUILDER.italic}
                </label>
                <label className="builder-check">
                  <input type="checkbox" checked={!!block.uppercase} onChange={(event) => updateBlock(slide.id, block.id, { uppercase: event.currentTarget.checked })} />
                  {BUILDER.uppercase}
                </label>
              </div>
            </Section>
          )}
        </Section>
      </li>
    );
  }

  const isAfter = (event: DragEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return event.clientY > rect.top + rect.height / 2;
  };

  return (
    <section className="builder" aria-label={EDITOR.title}>
      <div className="builder__phone" data-view={view} style={{ '--screen-h': `${phoneFill * phoneScreen.heightOfBody * 100}%`, '--screen-aspect': phoneScreen.aspect } as CSSProperties}>
        {/* The 3D phone stays mounted so switching views never reloads the model. */}
        <Phone3D className="builder__phone3d" fill={phoneFill}>{frame(false)}</Phone3D>
        {view === 'flat' && <div className="builder__flat">{frame(true)}</div>}
      </div>

      <div className="builder__panel">
        <Section title={BUILDER.wrapSection} open={isOpen('wrap')} onToggle={() => toggle('wrap')}>
          <div className="builder-stack">
            <BrandFields settings={settings} onSettingsChange={onSettingsChange} />
            <div className="builder-row">
              {settings.logo && <img className="builder-logo" src={settings.logo} alt={EDITOR.logo} />}
              <label className="pill">
                {EDITOR.uploadLogo}
                <input type="file" accept="image/png,image/jpeg,image/svg+xml" hidden onChange={(event) => {
                  readImage(event.currentTarget.files?.[0], (logo) => onSettingsChange((current) => ({ ...current, logo })));
                  event.currentTarget.value = '';
                }} />
              </label>
              {settings.logo && <button className="pill" type="button" onClick={() => onSettingsChange((current) => ({ ...current, logo: undefined }))}>{EDITOR.removeLogo}</button>}
            </div>
          </div>
        </Section>

        <Section title={BUILDER.examplesSection} open={isOpen('examples')} onToggle={() => toggle('examples')}>
          <p className="builder-hint">{BUILDER.examplesHint}</p>
          <div className="builder-grid">
            {VARIABLE_NAMES.map((name) => (
              <label className="builder-field" key={name}>
                <span>{`{${name}}`}</span>
                <input
                  className="owner-field"
                  value={settings.examples?.[name] ?? ''}
                  placeholder={exampleVars[name]}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    onSettingsChange((current) => ({ ...current, examples: { ...current.examples, [name]: value } }));
                  }}
                />
              </label>
            ))}
          </div>
        </Section>

        <Section title={BUILDER.presetsSection} open={isOpen('presets')} onToggle={() => toggle('presets')}>
          <div className="builder-row builder-row--wrap">
            {standard.map((preset) => (
              <button key={preset.id} type="button" className="pill" onClick={() => {
                const [copy] = presetSlides(settings).filter((entry) => entry.name === preset.name);
                if (copy) addSlide({ ...copy, id: newId('s') }, active?.id);
              }}>+ {preset.name}</button>
            ))}
          </div>
          <button type="button" className="pill" onClick={() => {
            if (!window.confirm(BUILDER.useStandardConfirm)) return;
            const next = presetSlides(settings);
            onSettingsChange((current) => ({ ...current, customSlides: next }));
            setActiveId(next[0].id);
          }}>{BUILDER.useStandard}</button>
        </Section>

        <ol className="builder-slides">
          {slides.map((slide, index) => {
            const current = slide.id === active?.id;
            return (
              <li
                key={slide.id}
                className="builder-slide"
                data-active={current ? '' : undefined}
                data-drop={dropTarget?.id === slide.id ? (dropTarget.after ? 'after' : 'before') : undefined}
                onDragOver={(event) => {
                  if (!dragId.current || dragId.current === slide.id) return;
                  event.preventDefault();
                  const after = isAfter(event);
                  if (dropTarget?.id !== slide.id || dropTarget.after !== after) setDropTarget({ id: slide.id, after });
                }}
                onDragLeave={(event) => {
                  if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
                  setDropTarget(null);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragId.current) moveSlide(dragId.current, slide.id, isAfter(event));
                  dragId.current = null;
                  setDropTarget(null);
                }}
              >
                <div className="builder-slide__head">
                  <span
                    className="builder-slide__handle"
                    title={EDITOR.dragToReorder}
                    aria-hidden="true"
                    draggable
                    onDragStart={(event) => { dragId.current = slide.id; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', slide.id); }}
                    onDragEnd={() => { dragId.current = null; setDropTarget(null); }}
                  >
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4h.01M10 4h.01M6 8h.01M10 8h.01M6 12h.01M10 12h.01" /></svg>
                  </span>
                  <button type="button" className="builder-slide__title" aria-expanded={current} onClick={() => { setActiveId(slide.id); setSelectedId(null); }}>
                    <span className="builder-slide__index">{index + 1}</span>
                    {slide.name}
                  </button>
                  <button type="button" className="builder-icon" aria-label={`${EDITOR.moveUp}: ${slide.name}`} disabled={index === 0} onClick={() => moveSlide(slide.id, slides[index - 1].id, false)}>
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3m-4 4 4-4 4 4" /></svg>
                  </button>
                  <button type="button" className="builder-icon" aria-label={`${EDITOR.moveDown}: ${slide.name}`} disabled={index === slides.length - 1} onClick={() => moveSlide(slide.id, slides[index + 1].id, true)}>
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10m-4-4 4 4 4-4" /></svg>
                  </button>
                  <button type="button" className="builder-icon" aria-label={`${BUILDER.duplicateSlide}: ${slide.name}`} onClick={() => addSlide({ ...slide, id: newId('s'), blocks: slide.blocks.map((block) => ({ ...block, id: newId('b') })) }, slide.id)}>
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 5.5h7v7h-7zM3.5 10.5v-7h7" /></svg>
                  </button>
                  <button type="button" className="builder-icon" aria-label={`${BUILDER.deleteSlide}: ${slide.name}`} onClick={() => removeSlide(slide.id)}>
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8" /></svg>
                  </button>
                </div>

                {current && (
                  <div className="builder-slide__body">
                    <div className="builder-grid">
                      <label className="builder-field">
                        <span>{BUILDER.slideName}</span>
                        <input className="owner-field" value={slide.name} onChange={(event) => updateSlide(slide.id, { name: event.currentTarget.value })} />
                      </label>
                      <label className="builder-field">
                        <span>{BUILDER.theme}</span>
                        <select className="owner-field" value={slide.theme} onChange={(event) => updateSlide(slide.id, { theme: event.currentTarget.value as SlideTheme })}>
                          {themes.map((theme) => <option key={theme} value={theme}>{BUILDER.themes[theme]}</option>)}
                        </select>
                      </label>
                      <label className="builder-field builder-field--wide">
                        <span>{BUILDER.show}</span>
                        <select className="owner-field" value={slide.show ?? 'always'} onChange={(event) => updateSlide(slide.id, { show: event.currentTarget.value as SlideShow })}>
                          {shows.map((show) => <option key={show} value={show}>{BUILDER.shows[show]}</option>)}
                        </select>
                      </label>
                    </div>
                    <ul className="builder-blocks">{slide.blocks.map((block) => blockPanel(slide, block))}</ul>
                    <div className="builder-add">
                      <span>{BUILDER.addBlock}</span>
                      <div className="builder-row builder-row--wrap">
                        {blockKinds.map((kind) => (
                          <button key={kind} type="button" className="pill" onClick={() => addBlock(slide, kind)}>{BUILDER.blockKinds[kind]}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        <button type="button" className="builder-add-slide" onClick={() => addSlide(emptySlide(fillTemplate(BUILDER.slideN, { n: String(slides.length + 1) })), active?.id)}>
          + {BUILDER.addSlide}
        </button>
      </div>
    </section>
  );
}
