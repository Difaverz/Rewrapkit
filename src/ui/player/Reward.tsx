import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { fillTemplate, SHARE, SHARE_COPY } from '../../engine/copy';
import type { Settings } from '../../engine/types';
import './share.css';

interface QrImageProps {
  url: string;
  width: number;
  margin: number;
}

export function QrImage({ url, width, margin }: QrImageProps) {
  const [image, setImage] = useState('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(url, {
      width,
      margin,
      color: { dark: '#111111', light: '#ffffff' },
    }).then((dataUrl) => {
      if (active) setImage(dataUrl);
    }).catch(() => {
      if (active) setImage('');
    });
    return () => { active = false; };
  }, [url, width, margin]);

  if (!image) return null;

  return (
    <span className="share-qr-image">
      <img src={image} alt="" width={width} height={width} />
    </span>
  );
}

export function RewardQr({ code, rewardUrl }: { code: string; rewardUrl?: string | null }) {
  const url = rewardUrl === undefined ? `${location.origin}${location.pathname}#/reward/${encodeURIComponent(code)}` : rewardUrl;
  return (
    <div className="reward-qr">
      {/* No reward link (e.g. an embed package): the QR holds the code itself, for scanning at the till. */}
      <QrImage key={url || code} url={url || code} width={480} margin={1} />
      <p>{fillTemplate(SHARE_COPY.code, { code })}</p>
    </div>
  );
}

export function RewardPage({ code, settings }: { code: string; settings: Settings }) {
  return (
    <section
      className="reward-page"
      style={{ '--share-brand': settings.brandColor } as CSSProperties}
      aria-labelledby="reward-title"
    >
      <div className="reward-page__content">
        <p className="reward-page__business">{settings.businessName}</p>
        <h1 id="reward-title">{settings.reward}</h1>
        <div className="reward-page__ticket">
          <strong>{code}</strong>
          <span className="reward-page__status">{SHARE.rewardValid}</span>
        </div>
        <p className="reward-page__instruction">{SHARE.rewardInstruction}</p>
      </div>
    </section>
  );
}
