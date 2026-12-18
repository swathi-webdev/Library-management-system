import { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import { Download, Printer } from 'lucide-react';

/**
 * Renders both a scannable Code128 SVG barcode and a scannable QR code
 * for a book, with Download QR PNG and Print Label actions.
 */
export function BarcodeDisplay({ code, title, author, shelfLocation }) {
  const svgRef = useRef(null);
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (!code || !svgRef.current) {
      return undefined;
    }

    try {
      JsBarcode(svgRef.current, String(code), {
        format: 'CODE128',
        lineColor: '#111827',
        background: '#FFFFFF',
        width: 1.7,
        height: 52,
        displayValue: true,
        fontSize: 13,
        margin: 8,
      });
    } catch {
      // Ignore invalid barcode characters gracefully
    }

    let isCancelled = false;
    QRCode.toDataURL(String(code), {
      width: 240,
      margin: 2,
      color: { dark: '#111827', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!isCancelled) {
          setQrDataUrl(url);
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setQrDataUrl('');
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [code]);

  if (!code) {
    return null;
  }

  const handleDownloadQr = () => {
    if (!qrDataUrl) {
      return;
    }
    const anchor = document.createElement('a');
    anchor.href = qrDataUrl;
    anchor.download = `${String(code).replace(/[^A-Za-z0-9_-]/g, '_')}-qr.png`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const handlePrintLabel = () => {
    if (!svgRef.current) {
      return;
    }
    const svgMarkup = svgRef.current.outerHTML;
    const qrMarkup = qrDataUrl
      ? `<img src="${qrDataUrl}" alt="QR ${code}" style="width:96px;height:96px;" />`
      : '';
    const printWindow = window.open('', '_blank', 'width=480,height=360');
    if (!printWindow) {
      return;
    }

    printWindow.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>Barcode &amp; QR Label - ${code}</title>
          <style>
            body { font-family: system-ui, sans-serif; padding: 20px; text-align: center; color: #111827; }
            .label { border: 1px dashed #374151; padding: 16px; display: inline-block; border-radius: 8px; }
            .title { font-size: 13px; font-weight: 700; margin: 0 0 4px; max-width: 340px; }
            .meta { font-size: 11px; color: #374151; margin: 0 0 10px; }
            .codes { display: flex; align-items: center; justify-content: center; gap: 14px; }
          </style>
        </head>
        <body>
          <div class="label">
            <p class="title">${title || 'Library Book'}</p>
            <p class="meta">${author || ''}${shelfLocation ? ` • Shelf ${shelfLocation}` : ''}</p>
            <div class="codes">
              ${svgMarkup}
              ${qrMarkup}
            </div>
          </div>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="bg-[#F8F7F2] rounded-xl border border-[#E5E7EB] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="bg-white rounded-lg border border-[#E5E7EB] px-3 py-2 inline-flex items-center justify-center overflow-x-auto">
          <svg ref={svgRef} aria-label={`Barcode ${code}`} />
        </div>

        {qrDataUrl && (
          <div className="bg-white rounded-lg border border-[#E5E7EB] p-2 inline-flex flex-col items-center">
            <img src={qrDataUrl} alt={`QR Code ${code}`} className="w-20 h-20 object-contain" />
            <span className="text-[10px] font-mono font-medium text-[#374151] mt-0.5">
              QR • {code}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {qrDataUrl && (
          <button
            type="button"
            onClick={handleDownloadQr}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#D1FAE5]/40 text-xs font-semibold text-[#111827] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#047857]" />
            <span>Download QR</span>
          </button>
        )}

        <button
          type="button"
          onClick={handlePrintLabel}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#D1FAE5]/40 text-xs font-semibold text-[#111827] transition-colors cursor-pointer"
        >
          <Printer className="w-4 h-4 text-[#047857]" />
          <span>Print Barcode &amp; QR</span>
        </button>
      </div>
    </div>
  );
}
