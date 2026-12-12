import { SHARE } from '../../engine/copy';
import { QrImage } from './Reward';
import './share.css';

export function JuryQr() {
  const url = `${location.origin}${location.pathname}#/wrap/demo`;
  return (
    <a className="jury-qr" href="#/wrap/demo">
      <span className="jury-qr__copy">
        <strong>{SHARE.juryTitle}</strong>
        <span>{SHARE.juryHint}</span>
      </span>
      <QrImage url={url} width={320} margin={3} />
    </a>
  );
}
