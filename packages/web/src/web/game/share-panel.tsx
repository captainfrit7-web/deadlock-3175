import { useEffect, useRef, useState } from 'react';
import { Copy, QrCode } from 'lucide-react';

function publicLink(value: string) {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password || !url.hostname.includes('.') || /(^|\.)(localhost|local|internal|lan)$|^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)) return '';
    return url.href;
  } catch { return ''; }
}

function suggestedLink() {
  if (window.self !== window.top || /preview|sandbox|e2b|runable\.com$/.test(location.hostname)) return '';
  return publicLink(location.origin + location.pathname);
}

export function SharePanel() {
  const [value, setValue] = useState(suggestedLink);
  const [qr, setQr] = useState({ url: '', image: '' });
  const [status, setStatus] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const url = publicLink(value);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    void import('qrcode').then(({ default: QRCode }) => QRCode.toDataURL(url, { width: 288, margin: 4, errorCorrectionLevel: 'M' }))
      .then(image => { if (!cancelled) setQr({ url, image }); })
      .catch(() => { if (!cancelled) setQr({ url, image: '' }); });
    return () => { cancelled = true; };
  }, [url]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus('Link copied.');
    } catch {
      field.current?.focus();
      field.current?.select();
      setStatus('Link selected. Copy it from the text field.');
    }
  }

  return <div className="share-panel">
    <div className="share-code">{url && qr.url === url && qr.image ? <img src={qr.image} width={144} height={144} alt="Scan this QR code to open Deadlock: Freightyard"/> : <QrCode size={42} aria-hidden="true"/>}</div>
    <div className="share-content">
      <p>Play on a phone or computer, no install needed. Scan the QR code or open the link, then tap Deploy.</p>
      <label htmlFor="share-url">PUBLISHED GAME LINK</label>
      <input id="share-url" ref={field} type="url" inputMode="url" autoCapitalize="none" spellCheck={false} placeholder="https://…" value={value} onChange={e => {setValue(e.target.value);setStatus('');}}/>
      {!url && <small>{value ? 'Enter a public HTTPS link.' : 'Publish the website in Runable, then paste the public link here.'}</small>}
      {url && <button type="button" className="deploy" onClick={() => void copy()}><Copy size={16}/> COPY LINK</button>}
      {url && qr.url === url && !qr.image && <small>Could not create a QR code. Try using a shorter link.</small>}
      {status && <small role="status">{status}</small>}
    </div>
  </div>;
}
