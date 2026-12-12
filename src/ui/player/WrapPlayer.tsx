import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import { PLAYER, slideTexts, slideVars } from '../../engine/copy';
import { slideVisible, storyVars } from '../../engine/blocks';
import { BlockSlide, withValues } from './BlockSlide';
import type { CustomerStats, CustomSlide, Settings, SlideText, WrapContext } from '../../engine/types';
import { Slide } from './Slide';
import { customPalette, slideThemes, storyPalette } from './palette';
import './player.css';

interface WrapPlayerProps {
  stats: CustomerStats;
  settings: Settings;
  ctx: WrapContext;
  preview?: boolean;
  startAt?: string;
  storySlides?: SlideText[];
  autoplay?: boolean;
  muted?: boolean;
  keyboardScope?: 'window' | 'frame';
  onShare?: () => void;
  rewardSlot?: ReactNode;
  onExit?: () => void;
}

const slideDuration = 6000;

function isInteractive(target: EventTarget | null) {
  return target instanceof Element && target.closest('a, button, input, select, textarea, [contenteditable], [role="button"]');
}

export function WrapPlayer({
  stats, settings, ctx, preview = false, startAt, storySlides,
  autoplay = false, muted: audioDisabled = false, keyboardScope = 'window', onShare, rewardSlot, onExit,
}: WrapPlayerProps) {
  type Entry = { id: string; text?: SlideText; custom?: CustomSlide };
  const custom = settings.customSlides;
  const vars = useMemo(() => storyVars(stats, slideVars(stats, settings, ctx)), [stats, settings, ctx]);
  const slides: Entry[] = custom
    ? custom.filter((entry) => slideVisible(entry, stats, withValues(vars, settings))).map((entry) => ({ id: entry.id, custom: entry }))
    : (storySlides ?? slideTexts(stats, settings, ctx)).map((text) => ({ id: text.id, text }));
  const requestedPosition = startAt ? slides.findIndex(({ id }) => id === startAt) : -1;
  const [position, setPosition] = useState(() => Math.max(0, requestedPosition));
  const [started, setStarted] = useState(autoplay);
  const [pointerHeld, setPointerHeld] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const [audioAvailable, setAudioAvailable] = useState(false);
  const [muted, setMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: number; time: number; x: number; y: number }>(null);
  const last = slides.length - 1;
  const current = Math.min(position, last);
  const slide = slides[current];
  const playing = started || preview;
  const paused = pointerHeld || hidden;

  useEffect(() => {
    if (requestedPosition >= 0) setPosition(requestedPosition);
  }, [startAt, requestedPosition]);

  const navigate = useCallback((delta: number) => {
    setPosition((previous) => Math.max(0, Math.min(last, Math.min(previous, last) + delta)));
  }, [last]);

  function start() {
    setStarted(true);
    frameRef.current?.focus({ preventScroll: true });
    if (audioDisabled) return;
    const music = settings.musicId ? settings.audio?.find((track) => track.id === settings.musicId)?.src : undefined;
    const audio = new Audio(music ?? `${import.meta.env.BASE_URL}music.mp3`);
    audioRef.current = audio;
    audio.loop = true;
    audio.volume = 0.6;
    audio.addEventListener('error', () => {
      if (audioRef.current === audio) setAudioAvailable(false);
    }, { once: true });
    void audio.play().then(
      () => { if (audioRef.current === audio) setAudioAvailable(true); },
      () => { if (audioRef.current === audio) setAudioAvailable(false); },
    );
  }

  function toggleMute() {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = !audio.muted;
    setMuted(audio.muted);
  }

  useEffect(() => {
    function onVisibilityChange() {
      setHidden(document.hidden);
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      const audio = audioRef.current;
      audioRef.current = null;
      audio?.pause();
    };
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (preview || !playing || event.defaultPrevented || isInteractive(event.target)) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.code === 'Space') {
        event.preventDefault();
        if (!event.repeat) navigate(event.key === 'ArrowLeft' ? -1 : 1);
      }
    }
    if (!preview && keyboardScope === 'window') window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [keyboardScope, navigate, playing, preview]);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!playing || !slide || !event.isPrimary || event.button !== 0 || isInteractive(event.target)) return;
    press.current = { id: event.pointerId, time: performance.now(), x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
    setPointerHeld(true);
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const down = press.current;
    if (!down || down.id !== event.pointerId) return;
    press.current = null;
    setPointerHeld(false);
    if (performance.now() - down.time >= 350 || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 10) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    navigate(event.clientX - bounds.left < bounds.width / 3 ? -1 : 1);
  }

  function cancelPointer(event: PointerEvent<HTMLDivElement>) {
    if (press.current?.id !== event.pointerId) return;
    press.current = null;
    setPointerHeld(false);
  }

  const palettes = useMemo(() => ({
    ink: storyPalette(settings.brandColor, 'ink'),
    brand: storyPalette(settings.brandColor, 'brand'),
    tint: storyPalette(settings.brandColor, 'tint'),
  }), [settings.brandColor]);
  const palette = slide?.custom ? customPalette(slide.custom, settings) : palettes[slide?.text ? slideThemes[slide.text.id] : 'ink'];
  return (
    <div className={`wrap-stage ${preview ? 'wrap-stage--preview' : 'wrap-stage--standalone'}`}>
      <div
        className="story-frame"
        data-slide={slide?.id}
        style={{ ...palette, '--story-duration': `${slideDuration}ms` } as CSSProperties}
        ref={frameRef}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={cancelPointer}
        onLostPointerCapture={cancelPointer}
        onKeyDown={preview || keyboardScope === 'frame' ? (event) => {
          if (!playing || event.defaultPrevented || isInteractive(event.target)) return;
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.code === 'Space') {
            event.preventDefault();
            if (!event.repeat) navigate(event.key === 'ArrowLeft' ? -1 : 1);
          }
        } : undefined}
      >
        <header className="story-frame__header">
          <div className="story-progress" aria-hidden="true" key={slide?.id}>
            {slides.map(({ id }, index) => (
              <span className="story-progress__track" key={id}>
                {(index < current || (preview && index === current)) && <span className="story-progress__fill" />}
                {(started && !preview && index === current) && (
                  <span
                    className="story-progress__fill story-progress__fill--timed"
                    style={{ animationPlayState: paused ? 'paused' : 'running' }}
                    onAnimationEnd={() => { if (current < last) navigate(1); }}
                  />
                )}
              </span>
            ))}
          </div>
          <div className="story-frame__controls">
            {audioAvailable && !preview && !audioDisabled && (
              <button
                type="button"
                className="story-icon"
                aria-label={muted ? PLAYER.unmute : PLAYER.mute}
                onClick={toggleMute}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M4 9v6h4l5 4V5L8 9H4z" strokeLinejoin="round" />
                  {muted ? <path d="m16 10 5 5m0-5-5 5" /> : <path d="M16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10" />}
                </svg>
              </button>
            )}
            {onExit && (
              <button type="button" className="story-icon" aria-label={PLAYER.close} onClick={onExit}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </button>
            )}
          </div>
        </header>
        {slide?.custom ? (
          <BlockSlide key={slide.id} slide={slide.custom} vars={vars} stats={stats} settings={settings} ctx={ctx} active={playing} onShare={onShare} rewardSlot={rewardSlot} />
        ) : slide?.text ? (
          <Slide key={slide.id} slide={slide.text} stats={stats} settings={settings} ctx={ctx} active={playing} onShare={onShare} rewardSlot={rewardSlot} />
        ) : <p className="story-frame__empty">{PLAYER.noSlides}</p>}
        {slide && !playing && (
          <div className="story-start">
            <button type="button" className="story-action" onClick={start}>{PLAYER.start}</button>
          </div>
        )}
      </div>
    </div>
  );
}
