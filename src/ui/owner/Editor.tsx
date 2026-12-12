import { useMemo, useRef, useState } from 'react';
import type { CSSProperties, Dispatch, DragEvent, ReactNode, SetStateAction } from 'react';
import {
  BUILDER, SHARE_COPY, evaluateFormula, formulaTruthy, slideFormula, EDITOR, emptySlide, EXAMPLE_STATS, fillTemplate, newBlock, newId, presetSlides, slideVars, storyVars,
  VARIABLE_NAMES,
} from '../../engine';
import type {
  Block, BlockAnim, ChartData, ChartType, FlowKind, ShapeKind, SlideTransition, BlockKind, CustomSlide, Dataset, NamedAudio, NamedColor, NamedImage, NamedValue, Settings, SlideTheme, WrapContext,
} from '../../engine/types';
import { FLOW_KINDS } from '../../engine/types';
import { BlockSlide, withValues } from '../player/BlockSlide';
import { FLOW_COLORS, flowColors } from '../player/FlowBackground';
import { customPalette } from '../player/palette';
import { Phone3D, phoneScreen } from '../player/Phone3D';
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
const addGroups: { label: string; kinds: BlockKind[] }[] = [
  { label: BUILDER.addMenu.text, kinds: ['text', 'number'] },
  { label: BUILDER.addMenu.image, kinds: ['image', 'qr'] },
  { label: BUILDER.addMenu.visuals, kinds: ['chart', 'shape', 'share'] },
];
const anims = Object.keys(BUILDER.anims) as BlockAnim[];
const transitions = Object.keys(BUILDER.transitions) as SlideTransition[];
const shapeKinds = Object.keys(BUILDER.shapes) as ShapeKind[];
const valueName = (name: string) => name.replace(/[^A-Za-z0-9_]/g, '').replace(/^[^A-Za-z]+/, '').slice(0, 32);
const themes = Object.keys(BUILDER.themes) as SlideTheme[];

const imageTypes = /^image\/(?:png|jpeg|gif|svg\+xml)$/;
const backgroundTypes = /^image\/(?:png|jpeg|gif)$/;
const audioTypes = /^audio\/(?:mpeg|mp3|wav|ogg|mp4|aac)$/;
const maxFileBytes = 1_000_000; // data URLs live in localStorage (about 5 MB per site)

function readFile(file: File | undefined, types: RegExp, done: (url: string) => void) {
  if (!file || !types.test(file.type)) return;
  if (file.size > maxFileBytes) { window.alert(BUILDER.fileTooBig); return; }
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
  const [openId, setOpenId] = useState<string | null>(slides[0]?.id ?? null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [addMenu, setAddMenu] = useState(false);
  const [openSections, setOpenSections] = useState<Set<string>>(() => new Set());
  const [dropTarget, setDropTarget] = useState<{ id: string; after: boolean } | null>(null);
  const dragId = useRef<string | null>(null);
  const textRefs = useRef(new Map<string, HTMLTextAreaElement>());
  const active = slides.find((slide) => slide.id === activeId) ?? slides[0];

  const ctx: WrapContext = useMemo(() => ({
    year: dataset.normalized.year, hasAmount: dataset.normalized.hasAmount, totalCustomers: dataset.stats.totalCustomers,
  }), [dataset]);
  const exampleVars = useMemo(() => storyVars(EXAMPLE_STATS, slideVars(EXAMPLE_STATS, settings, ctx)), [settings, ctx]);
  const vars = withValues(exampleVars, settings);
  const palette = active ? customPalette(active, settings) : {};
  const colors = settings.colors ?? [];
  const images = settings.images ?? [];
  const values = settings.values ?? [];
  const backgrounds = settings.backgrounds ?? [];
  const audio = settings.audio ?? [];
  const [panelTab, setPanelTab] = useState<'slides' | 'general'>('slides');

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
    setOpenId(slide.id);
    setSelectedIds([]);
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
    const block = newBlock(kind, kind === 'image' && images[0] ? { imageId: images[0].id } : {});
    updateSlide(slide.id, { blocks: [...slide.blocks, block] });
    setAddMenu(false);
    selectBlock(block.id);
  }
  function selectBlock(id: string | null, additive = false) {
    if (additive && id) {
      setSelectedIds((current) => current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]);
      return;
    }
    setSelectedIds(id ? [id] : []);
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

  type ListKey = 'colors' | 'images' | 'values' | 'backgrounds' | 'audio';
  function setList<K extends ListKey>(key: K, change: (list: NonNullable<Settings[K]>) => NonNullable<Settings[K]>) {
    onSettingsChange((current) => ({ ...current, [key]: change((current[key] ?? []) as NonNullable<Settings[K]>) }));
  }
  function patchItem<K extends ListKey>(key: K, id: string, patch: Partial<NonNullable<Settings[K]>[number]>) {
    setList(key, (list) => list.map((item) => item.id === id ? { ...item, ...patch } : item) as NonNullable<Settings[K]>);
  }
  function removeItem(key: ListKey, id: string) {
    setList(key, (list) => list.filter((item) => item.id !== id) as never);
  }
  function addImage(file: File | undefined, done?: (image: NamedImage) => void) {
    readFile(file, imageTypes, (src) => {
      const image: NamedImage = { id: newId('i'), name: fillTemplate(BUILDER.newImageName, { n: String(images.length + 1) }), src };
      setList('images', (list) => [...list, image]);
      done?.(image);
    });
  }
  function addFile(key: 'backgrounds' | 'audio', file: File | undefined) {
    readFile(file, key === 'audio' ? audioTypes : backgroundTypes, (src) => {
      const list = key === 'audio' ? audio : backgrounds;
      const name = fillTemplate(key === 'audio' ? BUILDER.newAudioName : BUILDER.newBackgroundName, { n: String(list.length + 1) });
      setList(key, (current) => [...current, { id: newId(key === 'audio' ? 'a' : 'g'), name, src }] as never);
    });
  }
  const fileButton = (label: string, accept: string, onFile: (file: File | undefined) => void) => (
    <label className="pill">
      + {label}
      <input type="file" accept={accept} hidden onChange={(event) => { onFile(event.currentTarget.files?.[0]); event.currentTarget.value = ''; }} />
    </label>
  );
  const nameInput = (key: ListKey, item: { id: string; name: string }) => (
    <input className="owner-field" aria-label={BUILDER.itemName} value={item.name} onChange={(event) => patchItem(key, item.id, { name: event.currentTarget.value.slice(0, 40) } as never)} />
  );
  /** Colour choice: none, a named colour, or a custom hex. */
  const colorField = (label: string, colorId: string | undefined, hex: string | undefined, onChange: (colorId: string | undefined, hex: string) => void, start = '#ffffff') => (
    <label className="builder-field">
      <span>{label}</span>
      <span className="builder-row">
        <select className="owner-field" value={colorId ?? (hex ? 'custom' : '')} onChange={(event) => {
          const next = event.currentTarget.value;
          if (next === 'custom') onChange(undefined, hex || start); else onChange(next || undefined, '');
        }}>
          <option value="">{BUILDER.noColor}</option>
          {colors.map((color) => <option key={color.id} value={color.id}>{color.name}</option>)}
          <option value="custom">{BUILDER.color}…</option>
        </select>
        {!colorId && hex && <input type="color" className="builder-color" aria-label={label} value={hex} onChange={(event) => onChange(undefined, event.currentTarget.value)} />}
      </span>
    </label>
  );
  const deleteButton = (label: string, onClick: () => void) => (
    <button type="button" className="builder-icon" aria-label={`${BUILDER.deleteItem}: ${label}`} onClick={onClick}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8" /></svg>
    </button>
  );

  const activeIndex = active ? slides.indexOf(active) : -1;
  const frame = (editable: boolean) => active ? (
    <div className="wrap-stage wrap-stage--preview builder-stage">
      <div className="story-frame" style={palette as CSSProperties}>
        <header className="story-frame__header">
          <div className="story-progress" aria-hidden="true">
            {slides.map((slide, index) => (
              <span className="story-progress__track" key={slide.id}>{index <= activeIndex && <span className="story-progress__fill" />}</span>
            ))}
          </div>
        </header>
        <BlockSlide
          key={active.id}
          slide={active}
          vars={vars}
          stats={EXAMPLE_STATS}
          settings={settings}
          ctx={ctx}
          active
          editing={editable ? {
            selectedIds,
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
    const hasContent = isText || block.kind === 'qr' || block.kind === 'share';
    const label = BUILDER.blockKinds[block.kind];
    return (
      <li key={block.id} data-block={block.id} className="builder-block" data-selected={selectedIds.includes(block.id) ? '' : undefined}>
        <Section
          title={<>{label}{isText && block.text ? <em className="builder-block__preview">{fillTemplate(block.text, vars)}</em> : null}</>}
          open={isOpen(key)}
          onToggle={() => { toggle(key); setSelectedIds([block.id]); }}
          actions={(
            <button type="button" className="builder-icon" aria-label={`${BUILDER.deleteBlock}: ${label}`} onClick={() => updateSlide(slide.id, { blocks: slide.blocks.filter((entry) => entry.id !== block.id) })}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8" /></svg>
            </button>
          )}
        >
          {hasContent && (
            <>
              <label className="builder-field builder-field--wide">
                <span>{block.kind === 'qr' ? BUILDER.qrContent : block.kind === 'share' ? BUILDER.buttonText : BUILDER.content}</span>
                <textarea
                  ref={(element) => { if (element) textRefs.current.set(block.id, element); else textRefs.current.delete(block.id); }}
                  className="owner-field"
                  rows={2}
                  placeholder={block.kind === 'share' ? SHARE_COPY.share : undefined}
                  value={block.text ?? ''}
                  onChange={(event) => updateBlock(slide.id, block.id, { text: event.currentTarget.value })}
                />
              </label>
              <label className="builder-field builder-field--wide">
                <span className="sr-only">{BUILDER.insertVariable}</span>
                <select className="owner-field" value="" onChange={(event) => { if (event.currentTarget.value) insertVariable(slide.id, block, event.currentTarget.value); }}>
                  <option value="">{BUILDER.insertVariable}</option>
                  {[...values.map((entry) => entry.name), ...VARIABLE_NAMES.filter((name) => !values.some((entry) => entry.name === name))].map((name) => (
                    <option key={name} value={name}>{`{${name}}`} · {vars[name] || '—'}</option>
                  ))}
                </select>
              </label>
              {block.kind === 'qr' && <p className="builder-hint">{BUILDER.qrHint}</p>}
            </>
          )}
          {(block.kind === 'qr' || block.kind === 'chart') && (
            <div className="builder-grid">
              {colorField(block.kind === 'qr' ? BUILDER.qrColor : BUILDER.color, block.colorId, block.color, (colorId, hex) => updateBlock(slide.id, block.id, { colorId, color: hex }), block.kind === 'qr' ? '#111111' : '#ffffff')}
              {block.kind === 'qr' && colorField(BUILDER.qrBackground, block.fillColorId, block.fill, (colorId, hex) => updateBlock(slide.id, block.id, { fillColorId: colorId, fill: hex }))}
            </div>
          )}
          {block.kind === 'image' && (
            <div className="builder-row">
              <select className="owner-field" aria-label={BUILDER.imagesSection} value={block.imageId ?? ''} onChange={(event) => updateBlock(slide.id, block.id, { imageId: event.currentTarget.value || undefined })}>
                <option value="">{BUILDER.noImage}</option>
                {images.map((image) => <option key={image.id} value={image.id}>{image.name}</option>)}
              </select>
              <label className="pill">
                {BUILDER.uploadImage}
                <input type="file" accept="image/png,image/jpeg,image/gif,image/svg+xml" hidden onChange={(event) => {
                  addImage(event.currentTarget.files?.[0], (image) => updateBlock(slide.id, block.id, { imageId: image.id }));
                  event.currentTarget.value = '';
                }} />
              </label>
            </div>
          )}
          <Section title={BUILDER.positionSize} open={isOpen(`${key}:box`)} onToggle={() => toggle(`${key}:box`)}>
            <div className="builder-grid">
              <NumberField label={BUILDER.x} value={block.x} onChange={(x) => updateBlock(slide.id, block.id, { x })} />
              <NumberField label={BUILDER.y} value={block.y} onChange={(y) => updateBlock(slide.id, block.id, { y })} />
              <NumberField label={BUILDER.w} value={block.w} onChange={(w) => updateBlock(slide.id, block.id, { w: Math.max(1, w) })} />
              <NumberField label={BUILDER.h} value={block.h} onChange={(h) => updateBlock(slide.id, block.id, { h: Math.max(1, h) })} />
              <NumberField label={BUILDER.rotation} value={block.rotation ?? 0} onChange={(rotation) => updateBlock(slide.id, block.id, { rotation: Math.max(-360, Math.min(360, rotation)) })} />
              <NumberField label={BUILDER.opacity} step={10} value={Math.round((block.opacity ?? 1) * 100)} onChange={(percent) => updateBlock(slide.id, block.id, { opacity: Math.max(0, Math.min(100, percent)) / 100 })} />
              <label className="builder-field">
                <span>{BUILDER.animation}</span>
                <select className="owner-field" value={block.anim ?? 'rise'} onChange={(event) => updateBlock(slide.id, block.id, { anim: event.currentTarget.value as BlockAnim })}>
                  {anims.map((anim) => <option key={anim} value={anim}>{BUILDER.anims[anim]}</option>)}
                </select>
              </label>
              {block.anim !== 'none' && (
                <>
                  <NumberField label={BUILDER.animMs} step={100} value={block.animMs ?? (block.kind === 'number' || block.kind === 'chart' ? 1200 : 450)} onChange={(ms) => updateBlock(slide.id, block.id, { animMs: Math.max(100, Math.min(5000, ms)) })} />
                  <NumberField label={BUILDER.animDelay} step={50} value={block.animDelay ?? 120 + slide.blocks.indexOf(block) * 90} onChange={(ms) => updateBlock(slide.id, block.id, { animDelay: Math.max(0, Math.min(5000, ms)) })} />
                </>
              )}
            </div>
          </Section>
          {block.kind === 'shape' && (
            <Section title={BUILDER.shapeSection} open={isOpen(`${key}:shape`)} onToggle={() => toggle(`${key}:shape`)}>
              <div className="builder-grid">
                <label className="builder-field">
                  <span>{BUILDER.shapeKind}</span>
                  <select className="owner-field" value={block.shape ?? 'rect'} onChange={(event) => updateBlock(slide.id, block.id, { shape: event.currentTarget.value as ShapeKind })}>
                    {shapeKinds.map((shape) => <option key={shape} value={shape}>{BUILDER.shapes[shape]}</option>)}
                  </select>
                </label>
                {colorField(BUILDER.fill, block.fillColorId, block.fill, (colorId, hex) => updateBlock(slide.id, block.id, { fillColorId: colorId, fill: hex }))}
                {colorField(BUILDER.stroke, block.strokeColorId, block.stroke, (colorId, hex) => updateBlock(slide.id, block.id, { strokeColorId: colorId, stroke: hex }))}
                <NumberField label={BUILDER.strokeWidth} step={0.5} value={block.strokeWidth ?? 0} onChange={(strokeWidth) => updateBlock(slide.id, block.id, { strokeWidth: Math.max(0, Math.min(20, strokeWidth)) })} />
                {block.shape !== 'ellipse' && block.shape !== 'triangle' && block.shape !== 'line' && (
                  <NumberField label={BUILDER.radius} value={block.radius ?? 0} onChange={(radius) => updateBlock(slide.id, block.id, { radius: Math.max(0, Math.min(50, radius)) })} />
                )}
              </div>
            </Section>
          )}
          {block.kind === 'chart' && (
            <Section title={BUILDER.blockKinds.chart} open={isOpen(`${key}:chart`)} onToggle={() => toggle(`${key}:chart`)}>
              <div className="builder-grid">
                <label className="builder-field">
                  <span>{BUILDER.chartType}</span>
                  <select className="owner-field" value={block.chartType ?? 'bar'} onChange={(event) => updateBlock(slide.id, block.id, { chartType: event.currentTarget.value as ChartType })}>
                    {(Object.keys(BUILDER.chartTypes) as ChartType[]).map((type) => <option key={type} value={type}>{BUILDER.chartTypes[type]}</option>)}
                  </select>
                </label>
                <label className="builder-field">
                  <span>{BUILDER.chartData}</span>
                  <select className="owner-field" value={block.chartData ?? 'months'} onChange={(event) => updateBlock(slide.id, block.id, { chartData: event.currentTarget.value as ChartData })}>
                    {(Object.keys(BUILDER.chartDatas) as ChartData[]).map((data) => <option key={data} value={data}>{BUILDER.chartDatas[data]}</option>)}
                  </select>
                </label>
                <label className="builder-check">
                  <input type="checkbox" checked={!!block.chartValues} onChange={(event) => updateBlock(slide.id, block.id, { chartValues: event.currentTarget.checked })} />
                  {BUILDER.chartValues}
                </label>
                <label className="builder-check">
                  <input type="checkbox" checked={block.chartLabels ?? true} onChange={(event) => updateBlock(slide.id, block.id, { chartLabels: event.currentTarget.checked })} />
                  {BUILDER.chartLabels}
                </label>
              </div>
            </Section>
          )}
          {block.kind !== 'shape' && (
            <Section title={BUILDER.boxSection} open={isOpen(`${key}:bgbox`)} onToggle={() => toggle(`${key}:bgbox`)}>
              <div className="builder-grid">
                {colorField(BUILDER.boxFill, block.boxFillColorId, block.boxFill, (colorId, hex) => updateBlock(slide.id, block.id, { boxFillColorId: colorId, boxFill: hex }), '#000000')}
                {(block.boxFillColorId || block.boxFill) && (
                  <>
                    <NumberField label={BUILDER.boxOpacity} step={10} value={Math.round((block.boxOpacity ?? 1) * 100)} onChange={(percent) => updateBlock(slide.id, block.id, { boxOpacity: Math.max(0, Math.min(100, percent)) / 100 })} />
                    <NumberField label={BUILDER.boxRadius} step={1} value={block.boxRadius ?? 3} onChange={(boxRadius) => updateBlock(slide.id, block.id, { boxRadius: Math.max(0, Math.min(30, boxRadius)) })} />
                    <NumberField label={BUILDER.boxSoft} step={0.5} value={block.boxSoft ?? 0} onChange={(boxSoft) => updateBlock(slide.id, block.id, { boxSoft: Math.max(0, Math.min(10, boxSoft)) })} />
                    <NumberField label={BUILDER.boxPad} step={0.5} value={block.boxPad ?? 2} onChange={(boxPad) => updateBlock(slide.id, block.id, { boxPad: Math.max(0, Math.min(10, boxPad)) })} />
                  </>
                )}
              </div>
            </Section>
          )}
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
                    <select className="owner-field" value={block.colorId ?? (block.color ? 'custom' : '')} onChange={(event) => {
                      const next = event.currentTarget.value;
                      updateBlock(slide.id, block.id, next === 'custom' ? { colorId: undefined, color: block.color || '#ffffff' } : { colorId: next || undefined, color: '' });
                    }}>
                      <option value="">{BUILDER.themeColor}</option>
                      {colors.map((color) => <option key={color.id} value={color.id}>{color.name}</option>)}
                      <option value="custom">{BUILDER.color}…</option>
                    </select>
                    {!block.colorId && block.color && <input type="color" className="builder-color" aria-label={BUILDER.color} value={block.color} onChange={(event) => updateBlock(slide.id, block.id, { color: event.currentTarget.value })} />}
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
                {colorField(BUILDER.outline, block.outlineColorId, block.outline, (colorId, hex) => updateBlock(slide.id, block.id, { outlineColorId: colorId, outline: hex }), '#000000')}
                {(block.outlineColorId || block.outline) && (
                  <NumberField label={BUILDER.outlineWidth} step={0.1} value={block.outlineWidth ?? 0.6} onChange={(outlineWidth) => updateBlock(slide.id, block.id, { outlineWidth: Math.max(0, Math.min(3, outlineWidth)) })} />
                )}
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
        <div className="builder-tabs" role="tablist" aria-label={BUILDER.panelTabs}>
          <button type="button" role="tab" aria-selected={panelTab === 'slides'} onClick={() => setPanelTab('slides')}>{BUILDER.slidesTab}</button>
          <button type="button" role="tab" aria-selected={panelTab === 'general'} onClick={() => setPanelTab('general')}>{BUILDER.generalTab}</button>
        </div>

        {panelTab === 'general' && (
          <>
        <Section
          title={`${BUILDER.valuesSection} (${values.length})`}
          open={isOpen('values')}
          onToggle={() => toggle('values')}
        >
          <p className="builder-hint">{BUILDER.valuesHint}</p>
          <ul className="builder-items">
            {values.map((entry) => (
              <li key={entry.id} className="builder-item">
                <input className="owner-field" aria-label={BUILDER.itemName} value={entry.name} onChange={(event) => patchItem('values', entry.id, { name: valueName(event.currentTarget.value) } as Partial<NamedValue>)} />
                <input className="owner-field" aria-label={BUILDER.itemValue} value={entry.value} onChange={(event) => patchItem('values', entry.id, { value: event.currentTarget.value } as Partial<NamedValue>)} />
                {deleteButton(entry.name, () => removeItem('values', entry.id))}
              </li>
            ))}
          </ul>
          <button type="button" className="pill" onClick={() => setList('values', (list) => [...list, { id: newId('v'), name: fillTemplate(BUILDER.newValueName, { n: String(list.length + 1) }), value: '' }])}>+ {BUILDER.addValue}</button>
        </Section>

        <Section title={`${BUILDER.colorsSection} (${colors.length})`} open={isOpen('colors')} onToggle={() => toggle('colors')}>
          <ul className="builder-items">
            {colors.map((color) => (
              <li key={color.id} className="builder-item">
                <input className="owner-field" aria-label={BUILDER.itemName} value={color.name} onChange={(event) => patchItem('colors', color.id, { name: event.currentTarget.value.slice(0, 40) } as Partial<NamedColor>)} />
                <span className="builder-row">
                  <input type="color" className="builder-color" aria-label={BUILDER.itemValue} value={color.value} onChange={(event) => patchItem('colors', color.id, { value: event.currentTarget.value } as Partial<NamedColor>)} />
                  <code>{color.value}</code>
                </span>
                {deleteButton(color.name, () => removeItem('colors', color.id))}
              </li>
            ))}
          </ul>
          <button type="button" className="pill" onClick={() => setList('colors', (list) => [...list, { id: newId('c'), name: fillTemplate(BUILDER.newColorName, { n: String(list.length + 1) }), value: settings.brandColor }])}>+ {BUILDER.addColor}</button>
        </Section>

        <Section title={`${BUILDER.imagesSection} (${images.length})`} open={isOpen('images')} onToggle={() => toggle('images')}>
          <ul className="builder-items">
            {images.map((image) => (
              <li key={image.id} className="builder-item">
                <input className="owner-field" aria-label={BUILDER.itemName} value={image.name} onChange={(event) => patchItem('images', image.id, { name: event.currentTarget.value.slice(0, 40) } as Partial<NamedImage>)} />
                <img className="builder-logo" src={image.src} alt="" />
                {deleteButton(image.name, () => removeItem('images', image.id))}
              </li>
            ))}
          </ul>
          {fileButton(BUILDER.addImage, 'image/png,image/jpeg,image/gif,image/svg+xml', (file) => addImage(file))}
        </Section>

        <Section title={`${BUILDER.backgroundsSection} (${backgrounds.length})`} open={isOpen('backgrounds')} onToggle={() => toggle('backgrounds')}>
          <p className="builder-hint">{BUILDER.backgroundsHint}</p>
          <ul className="builder-items">
            {backgrounds.map((background) => (
              <li key={background.id} className="builder-item">
                {nameInput('backgrounds', background)}
                <img className="builder-logo" src={background.src} alt="" />
                {deleteButton(background.name, () => removeItem('backgrounds', background.id))}
              </li>
            ))}
          </ul>
          {fileButton(BUILDER.addBackground, 'image/png,image/jpeg,image/gif', (file) => addFile('backgrounds', file))}
        </Section>

        <Section title={`${BUILDER.audioSection} (${audio.length})`} open={isOpen('audio')} onToggle={() => toggle('audio')}>
          <ul className="builder-items">
            {audio.map((track: NamedAudio) => (
              <li key={track.id} className="builder-item builder-item--audio">
                {nameInput('audio', track)}
                <audio controls preload="none" src={track.src} />
                {deleteButton(track.name, () => removeItem('audio', track.id))}
              </li>
            ))}
          </ul>
          {fileButton(BUILDER.addAudio, 'audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,audio/aac', (file) => addFile('audio', file))}
          <label className="builder-field">
            <span>{BUILDER.music}</span>
            <select className="owner-field" value={settings.musicId ?? ''} onChange={(event) => {
              const musicId = event.currentTarget.value || undefined;
              onSettingsChange((current) => ({ ...current, musicId }));
            }}>
              <option value="">{BUILDER.noMusic}</option>
              {audio.map((track) => <option key={track.id} value={track.id}>{track.name}</option>)}
            </select>
          </label>
        </Section>
          </>
        )}

        {panelTab === 'slides' && (
          <>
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
            setOpenId(next[0].id);
          }}>{BUILDER.useStandard}</button>
        </Section>

        <ol className="builder-slides">
          {slides.map((slide, index) => {
            const current = slide.id === active?.id;
            const expanded = slide.id === openId;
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
                  <button type="button" className="builder-slide__title" aria-expanded={expanded} aria-label={`${expanded ? BUILDER.closeSlide : BUILDER.openSlide}: ${slide.name}`} onClick={() => {
                    setActiveId(slide.id);
                    setOpenId(expanded ? null : slide.id);
                    if (!current) setSelectedIds([]);
                    setAddMenu(false);
                  }}>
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

                {expanded && (
                  <div className="builder-slide__body">
                    <div className="builder-grid">
                      <label className="builder-field">
                        <span>{BUILDER.slideName}</span>
                        <input className="owner-field" value={slide.name} onChange={(event) => updateSlide(slide.id, { name: event.currentTarget.value })} />
                      </label>
                      <label className="builder-field">
                        <span>{BUILDER.theme}</span>
                        <select className="owner-field" value={slide.bgColorId && colors.some((color) => color.id === slide.bgColorId) ? `color:${slide.bgColorId}` : slide.theme} onChange={(event) => {
                          const next = event.currentTarget.value;
                          updateSlide(slide.id, next.startsWith('color:') ? { bgColorId: next.slice(6) } : { theme: next as SlideTheme, bgColorId: undefined });
                        }}>
                          {themes.map((theme) => <option key={theme} value={theme}>{BUILDER.themes[theme]}</option>)}
                          {colors.map((color) => <option key={color.id} value={`color:${color.id}`}>{color.name}</option>)}
                        </select>
                      </label>
                      <label className="builder-field">
                        <span>{BUILDER.backgroundImage}</span>
                        <select className="owner-field" value={slide.bgImageId ?? ''} onChange={(event) => updateSlide(slide.id, { bgImageId: event.currentTarget.value || undefined })}>
                          <option value="">{BUILDER.noImage}</option>
                          {backgrounds.map((background) => <option key={background.id} value={background.id}>{background.name}</option>)}
                        </select>
                      </label>
                      <label className="builder-field">
                        <span>{BUILDER.flow}</span>
                        <select className="owner-field" value={slide.flow?.kind ?? ''} onChange={(event) => {
                          const kind = event.currentTarget.value as FlowKind | '';
                          updateSlide(slide.id, { flow: kind ? { kind, colors: FLOW_COLORS[kind], speed: slide.flow?.speed } : undefined });
                        }}>
                          <option value="">{BUILDER.flowNone}</option>
                          {FLOW_KINDS.map((kind) => <option key={kind} value={kind}>{BUILDER.flows[kind]}</option>)}
                        </select>
                      </label>
                      {slide.flow && (() => {
                        const flow = slide.flow;
                        const colorsNow = flowColors(flow);
                        return (
                          <div className="builder-field builder-field--wide builder-flow">
                            {colorsNow.map((color, index) => (
                              <input key={index} type="color" className="builder-color" aria-label={BUILDER.flowColor.replace('{n}', String(index + 1))} value={color}
                                onChange={(event) => { const next = [...colorsNow]; next[index] = event.currentTarget.value; updateSlide(slide.id, { flow: { ...flow, colors: next } }); }} />
                            ))}
                            <label className="builder-flow__speed">
                              <span>{BUILDER.flowSpeed}</span>
                              <input type="range" min={0} max={3} step={0.25} value={flow.speed ?? 1}
                                onChange={(event) => updateSlide(slide.id, { flow: { ...flow, speed: Number(event.currentTarget.value) } })} />
                            </label>
                          </div>
                        );
                      })()}
                      <label className="builder-field">
                        <span>{BUILDER.transition}</span>
                        <select className="owner-field" value={slide.transition ?? 'fade'} onChange={(event) => updateSlide(slide.id, { transition: event.currentTarget.value as SlideTransition })}>
                          {transitions.map((transition) => <option key={transition} value={transition}>{BUILDER.transitions[transition]}</option>)}
                        </select>
                      </label>
                      <div className="builder-field builder-field--wide builder-condition">
                        <label className="builder-check">
                          <input type="checkbox" checked={slideFormula(slide) !== '' || slide.when !== undefined} onChange={(event) => {
                            updateSlide(slide.id, event.currentTarget.checked ? { when: slideFormula(slide), show: undefined } : { when: undefined, show: undefined });
                          }} />
                          {BUILDER.onlyShowWhen}
                        </label>
                        {(slideFormula(slide) !== '' || slide.when !== undefined) && (() => {
                          const formula = slideFormula(slide);
                          let result: string = BUILDER.formulaHint;
                          let state: 'ok' | 'off' | 'error' | undefined;
                          if (formula.trim()) {
                            try {
                              const shown = formulaTruthy(evaluateFormula(formula, vars));
                              result = shown ? BUILDER.formulaShown : BUILDER.formulaHidden;
                              state = shown ? 'ok' : 'off';
                            } catch (error) {
                              result = fillTemplate(BUILDER.formulaError, { error: error instanceof Error ? error.message : String(error) });
                              state = 'error';
                            }
                          }
                          return (
                            <>
                              <input
                                className="owner-field builder-formula"
                                aria-label={BUILDER.onlyShowWhen}
                                aria-invalid={state === 'error'}
                                spellCheck={false}
                                placeholder={BUILDER.formulaPlaceholder}
                                value={formula}
                                onChange={(event) => updateSlide(slide.id, { when: event.currentTarget.value, show: undefined })}
                              />
                              <span className="builder-formula__result" data-state={state} role="status">{result}</span>
                            </>
                          );
                        })()}
                      </div>
                    </div>
                    <ul className="builder-blocks">{slide.blocks.map((block) => blockPanel(slide, block))}</ul>
                    <div className="builder-add">
                      <button type="button" className="builder-add-slide builder-add-block" aria-expanded={addMenu} onClick={() => setAddMenu((open) => !open)}>
                        + {BUILDER.addBlock}
                      </button>
                      {addMenu && (
                        <div className="builder-add-menu">
                          {addGroups.map((group) => (
                            <div key={group.label} className="builder-add-menu__group">
                              <span>{group.label}</span>
                              {group.kinds.map((kind) => (
                                <button key={kind} type="button" className="builder-add-menu__item" onClick={() => addBlock(slide, kind)}>{BUILDER.blockKinds[kind]}</button>
                              ))}
                            </div>
                          ))}
                        </div>
                      )}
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
          </>
        )}
      </div>
    </section>
  );
}
