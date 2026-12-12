import { useEffect, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import gymCsv from '../../../data/demo-gym-checkins.csv?raw';
import webshopCsv from '../../../data/demo-webshop-bestellingen.csv?raw';
import simracingCsv from '../../../data/demo-simracing-boekingen.csv?raw';
import { UI } from '../../engine/copy';

export type Example = 'gym' | 'webshop' | 'simracing';

export const examples = {
  gym: { label: UI.exampleGym, name: 'demo-gym-checkins.csv', text: gymCsv },
  webshop: { label: UI.exampleWebshop, name: 'demo-webshop-bestellingen.csv', text: webshopCsv },
  simracing: { label: UI.exampleSimracing, name: 'demo-simracing-boekingen.csv', text: simracingCsv },
} satisfies Record<Example, { label: string; name: string; text: string }>;

interface UploadProps {
  onLoad(name: string, text: string, example?: Example): boolean;
}

export function SampleButtons({ onSample }: { onSample(example: Example): void }) {
  return (
    <div className="upload__example-buttons">
      {(Object.keys(examples) as Example[]).map((example) => (
        <button type="button" key={example} className="pill" onClick={() => onSample(example)}>
          {examples[example].label}
        </button>
      ))}
    </div>
  );
}

export function Upload({ onLoad }: UploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const loadAttempt = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => () => { loadAttempt.current++; }, []);

  async function loadFile(file?: File) {
    if (!file) return;
    const attempt = ++loadAttempt.current;
    setError('');

    if (!/\.csv$/i.test(file.name)) {
      setError(UI.uploadWrongType);
      return;
    }

    try {
      const text = await file.text();
      if (attempt !== loadAttempt.current) return;
      if (text.includes('\0')) setError(UI.uploadError);
      else if (!text.trim() || !onLoad(file.name, text)) setError(UI.uploadEmpty);
    } catch {
      if (attempt === loadAttempt.current) setError(UI.uploadError);
    }
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);
    void loadFile(event.dataTransfer.files[0]);
  }

  return (
    <section className="owner-screen upload" aria-labelledby="upload-heading">
      <header className="owner-screen__header">
        <h1 id="upload-heading">{UI.uploadTitle}</h1>
      </header>

      <div className="upload__panel">
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(event) => {
            void loadFile(event.currentTarget.files?.[0]);
            event.currentTarget.value = '';
          }}
        />
        <button
          className="upload__drop"
          type="button"
          data-dragging={dragging}
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes('Files')) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = 'copy';
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
        >
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 16V4m-5 5 5-5 5 5M5 16v4h14v-4" />
          </svg>
          <span className="upload__hint">{UI.uploadHint}</span>
        </button>
        {error && <p className="upload__error" role="alert">{error}</p>}

        <div className="upload__examples">
          <p>{UI.examplesLabel}</p>
          <SampleButtons onSample={(example) => {
            ++loadAttempt.current;
            onLoad(examples[example].name, examples[example].text, example);
          }} />
        </div>
      </div>

      <p className="upload__privacy">
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="5" y="10" width="14" height="11" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" />
        </svg>
        {UI.privacy}
      </p>
    </section>
  );
}
