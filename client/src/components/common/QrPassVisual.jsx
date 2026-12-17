import { useEffect, useState } from 'react';
import { Check, Copy, QrCode } from 'lucide-react';
import QRCode from 'qrcode';

/**
 * Renders a scannable high-contrast QR Code image encoding only an opaque HMAC-signed
 * verification token (zero personal participant data).
 */
export function QrPassVisual({ token, previewCode, bibNumber }) {
  const [dataUrl, setDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const payload = token || previewCode;
    if (!payload) {
      setDataUrl('');
      return undefined;
    }
    QRCode.toDataURL(payload, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [token, previewCode]);

  function copyToken() {
    const val = token || previewCode;
    if (!val || !navigator.clipboard) return;
    navigator.clipboard.writeText(val).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  return (
    <div className="space-y-3 text-center">
      {bibNumber && (
        <div className="inline-block rounded-full bg-slate-900 px-3 py-1 font-mono text-xs font-bold text-amber-300">
          BIB #{bibNumber}
        </div>
      )}

      <div className="mx-auto flex w-fit flex-col items-center justify-center rounded-2xl border-2 border-emerald-300 bg-white p-3 shadow-xs">
        {dataUrl ? (
          <img
            src={dataUrl}
            alt="Verified Entry QR Pass"
            className="h-44 w-44 rounded-lg object-contain"
          />
        ) : (
          <div className="flex h-44 w-44 flex-col items-center justify-center text-emerald-700">
            <QrCode className="h-14 w-14" />
            <span className="mt-1 text-[10px] font-bold">VERIFIED PASS</span>
          </div>
        )}
      </div>

      {previewCode && (
        <p className="rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-xs font-bold text-slate-800">
          {previewCode}
        </p>
      )}

      {token && (
        <button
          type="button"
          onClick={copyToken}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Token Copied' : 'Copy Verification Token'}
        </button>
      )}
    </div>
  );
}
