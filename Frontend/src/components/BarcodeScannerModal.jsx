import { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, CameraOff, ImageUp, Loader2, ScanBarcode, X } from 'lucide-react';
import { NotificationBanner } from './NotificationBanner';

const SUPPORTED_SCAN_FORMATS = [
  Html5QrcodeSupportedFormats.QR_CODE,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.ITF,
  Html5QrcodeSupportedFormats.CODABAR,
  Html5QrcodeSupportedFormats.DATA_MATRIX,
];

const NATIVE_DETECTOR_FORMATS = [
  'qr_code',
  'code_128',
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_39',
  'itf',
  'codabar',
  'data_matrix',
];

/**
 * Normalize common QR/barcode payloads (plain code, JSON object, ISBN prefix,
 * or book URL) into a clean lookup token.
 */
function normalizeScannedCode(rawValue) {
  const trimmed = String(rawValue || '').trim();
  if (!trimmed) {
    return '';
  }

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') {
        const token = parsed.barcode || parsed.code || parsed.isbn;
        if (typeof token === 'string' && token.trim()) {
          return token.trim();
        }
      }
    } catch {
      // Fall back to regex/raw extraction below
    }
  }

  const libMatch = trimmed.match(/\b(LIB-\d+)\b/i);
  if (libMatch) {
    return libMatch[1].toUpperCase();
  }

  const isbnMatch = trimmed.match(/^ISBN(?:-1[03])?\s*[:#-]?\s*([0-9Xx-]{10,20})$/i);
  if (isbnMatch) {
    return isbnMatch[1].trim();
  }

  return trimmed;
}

/**
 * Load an image File into an HTMLImageElement so we can normalize transparency,
 * scaling, and quiet zones on an offscreen canvas before scanning.
 */
function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read image file. Please upload a PNG, JPG, WebP, or SVG image.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Render an HTMLImageElement onto a solid white (#FFFFFF) canvas with quiet-zone
 * padding so transparent QR/barcodes do not render black-on-black inside ZXing.
 */
function renderNormalizedCanvas(img, { targetMaxEdge = 900, binarize = false } = {}) {
  const srcWidth = img.naturalWidth || img.width || 400;
  const srcHeight = img.naturalHeight || img.height || 400;
  const maxDim = Math.max(srcWidth, srcHeight);
  const scale = maxDim < 360 ? 360 / maxDim : maxDim > targetMaxEdge ? targetMaxEdge / maxDim : 1;

  const drawWidth = Math.max(1, Math.round(srcWidth * scale));
  const drawHeight = Math.max(1, Math.round(srcHeight * scale));
  const padding = 32;

  const canvas = document.createElement('canvas');
  canvas.width = drawWidth + padding * 2;
  canvas.height = drawHeight + padding * 2;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, padding, padding, drawWidth, drawHeight);

  if (binarize) {
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imageData.data;
    for (let i = 0; i < pixels.length; i += 4) {
      const luminance = 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
      const bw = luminance < 145 ? 0 : 255;
      pixels[i] = bw;
      pixels[i + 1] = bw;
      pixels[i + 2] = bw;
      pixels[i + 3] = 255;
    }
    ctx.putImageData(imageData, 0, 0);
  }

  return canvas;
}

function canvasToPngFile(canvas, name = 'scan-normalized.png') {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Unable to convert uploaded image for scanning.'));
        return;
      }
      resolve(new File([blob], name, { type: 'image/png' }));
    }, 'image/png');
  });
}

async function tryNativeBarcodeDetector(canvas) {
  if (typeof window === 'undefined' || !('BarcodeDetector' in window)) {
    return null;
  }
  try {
    const detector = new window.BarcodeDetector({ formats: NATIVE_DETECTOR_FORMATS });
    const detected = await detector.detect(canvas);
    const hit = detected.find((entry) => entry?.rawValue);
    return hit ? hit.rawValue : null;
  } catch {
    return null;
  }
}

/**
 * Reusable modal supporting live camera QR/barcode scanning (via html5-qrcode),
 * QR/barcode image upload scanning (with transparent/contrast normalization),
 * and USB/keyboard-wedge hardware scanners.
 */
export function BarcodeScannerModal({
  isOpen,
  title = 'Scan Barcode or QR Code',
  subtitle = 'Scan using your camera, upload a QR/barcode image, or use a USB scanner.',
  onDetected,
  onClose,
}) {
  const baseId = useId().replace(/:/g, '_');
  const readerId = `camera_reader_${baseId}`;
  const fileReaderId = `file_reader_${baseId}`;

  const scannerRef = useRef(null);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);
  const hasDetectedRef = useRef(false);

  const [manualCode, setManualCode] = useState('');
  const [cameras, setCameras] = useState([]);
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [isDecodingFile, setIsDecodingFile] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const stopCameraInstance = async (updateState = true) => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
        instance.clear();
      } catch {
        // Ignore cleanup errors if video stream already closed
      }
    }
    if (updateState) {
      setIsCameraActive(false);
      setIsStartingCamera(false);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    hasDetectedRef.current = false;
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 80);

    return () => {
      clearTimeout(focusTimer);
      stopCameraInstance(false);
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const completeScan = async (decodedText) => {
    if (hasDetectedRef.current) {
      return;
    }
    const normalized = normalizeScannedCode(decodedText);
    if (!normalized) {
      return;
    }
    hasDetectedRef.current = true;
    await stopCameraInstance(true);
    setManualCode('');
    setCameraError('');
    onDetected(normalized);
  };

  const handleStartCamera = async (preferredCameraId = selectedCameraId) => {
    setCameraError('');
    setIsStartingCamera(true);
    hasDetectedRef.current = false;

    try {
      await stopCameraInstance(false);

      // Show active camera container BEFORE starting Html5Qrcode so width/height > 0
      setIsCameraActive(true);
      await new Promise((resolve) => requestAnimationFrame(resolve));

      let targetCamera = preferredCameraId || null;
      if (!targetCamera) {
        try {
          const detectedCameras = await Html5Qrcode.getCameras();
          if (detectedCameras.length > 0) {
            setCameras(detectedCameras);
            const rearCamera = detectedCameras.find((cam) =>
              /back|rear|environment/i.test(cam.label || '')
            );
            targetCamera = (rearCamera || detectedCameras[0]).id;
            setSelectedCameraId(targetCamera);
          }
        } catch {
          // Camera enumeration before permission may fail on some browsers; fall back to constraints
        }
      }

      const html5QrCode = new Html5Qrcode(readerId, {
        formatsToSupport: SUPPORTED_SCAN_FORMATS,
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        verbose: false,
      });
      scannerRef.current = html5QrCode;

      const scanConfig = {
        fps: 15,
        qrbox: (viewfinderWidth, viewfinderHeight) => {
          const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
          const boxSize = Math.max(160, Math.floor(minEdge * 0.78));
          return { width: boxSize, height: boxSize };
        },
        aspectRatio: 1.333,
      };

      const cameraCandidates = targetCamera
        ? [targetCamera, { facingMode: 'environment' }, { facingMode: 'user' }]
        : [{ facingMode: 'environment' }, { facingMode: 'user' }, true];

      let lastStartError = null;
      let started = false;
      for (const candidate of cameraCandidates) {
        try {
          await html5QrCode.start(
            candidate,
            scanConfig,
            (decodedText) => {
              completeScan(decodedText);
            },
            () => {
              // Ignore per-frame misses while user aligns QR or barcode
            }
          );
          started = true;
          break;
        } catch (startErr) {
          lastStartError = startErr;
        }
      }

      if (!started) {
        throw lastStartError || new Error('No accessible camera device found.');
      }

      try {
        const refreshed = await Html5Qrcode.getCameras();
        if (refreshed.length > 0) {
          setCameras(refreshed);
          if (!selectedCameraId) {
            setSelectedCameraId(refreshed[0].id);
          }
        }
      } catch {
        // Optional camera list refresh
      }
    } catch (error) {
      await stopCameraInstance(true);
      setCameraError(
        error?.message ||
          'Unable to access camera. Check browser camera permissions, upload a QR/barcode image below, or use USB scanner input.'
      );
    } finally {
      setIsStartingCamera(false);
    }
  };

  const scanFileWithEngine = async (candidateFile, useNativeDetector) => {
    const fileScanner = new Html5Qrcode(fileReaderId, {
      formatsToSupport: SUPPORTED_SCAN_FORMATS,
      experimentalFeatures: { useBarCodeDetectorIfSupported: useNativeDetector },
      verbose: false,
    });
    try {
      return await fileScanner.scanFile(candidateFile, false);
    } finally {
      try {
        fileScanner.clear();
      } catch {
        // Ignore clear cleanup errors
      }
    }
  };

  const handleImageFileUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }

    setCameraError('');
    setIsDecodingFile(true);
    await stopCameraInstance(true);
    hasDetectedRef.current = false;

    try {
      const img = await loadImageFromFile(file);
      const whiteCanvas = renderNormalizedCanvas(img, { targetMaxEdge: 960, binarize: false });
      const binaryCanvas = renderNormalizedCanvas(img, { targetMaxEdge: 960, binarize: true });

      const whitePngFile = await canvasToPngFile(whiteCanvas, 'white-padded.png');
      const binaryPngFile = await canvasToPngFile(binaryCanvas, 'binary-padded.png');

      // Pass 1: Pure ZXing on white-background padded image (handles transparent PNGs & SVGs reliably)
      // Pass 2: High-contrast binarized grayscale pass for photos/screenshots
      // Pass 3: Original uploaded file with ZXing, then BarcodeDetector fallback
      const attempts = [
        () => scanFileWithEngine(whitePngFile, false),
        () => scanFileWithEngine(binaryPngFile, false),
        () => scanFileWithEngine(file, false),
        () => scanFileWithEngine(whitePngFile, true),
        async () => {
          const nativeText =
            (await tryNativeBarcodeDetector(whiteCanvas)) ||
            (await tryNativeBarcodeDetector(binaryCanvas));
          if (!nativeText) {
            throw new Error('Native BarcodeDetector did not match.');
          }
          return nativeText;
        },
      ];

      let decodedText = '';
      for (const attempt of attempts) {
        try {
          const result = await attempt();
          if (result && String(result).trim()) {
            decodedText = String(result).trim();
            break;
          }
        } catch {
          // Try next normalization/engine pass
        }
      }

      if (decodedText) {
        await completeScan(decodedText);
      } else {
        setCameraError(
          'Could not detect a QR code or barcode in that image. Ensure the code is clear, unblurred, and has white space around the edges.'
        );
      }
    } catch (err) {
      setCameraError(
        err?.message || 'Unable to process the uploaded image. Try PNG, JPG, or WebP.'
      );
    } finally {
      setIsDecodingFile(false);
    }
  };

  const handleManualSubmit = async (event) => {
    event.preventDefault();
    const trimmed = normalizeScannedCode(manualCode);
    if (!trimmed) {
      return;
    }
    await stopCameraInstance(true);
    setManualCode('');
    setCameraError('');
    onDetected(trimmed);
  };

  const handleClose = async () => {
    await stopCameraInstance(true);
    setManualCode('');
    setCameraError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="barcode-scanner-title"
    >
      <div className="w-full max-w-md bg-white rounded-xl border border-[#E5E7EB] shadow-lg overflow-hidden animate-modal-enter">
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-[#D1FAE5] text-[#064E3B]">
              <ScanBarcode className="w-4 h-4" />
            </div>
            <div>
              <h3 id="barcode-scanner-title" className="text-base font-bold text-[#111827]">
                {title}
              </h3>
              <p className="text-xs text-[#374151]">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close scanner"
            className="p-1 rounded text-[#374151] hover:text-[#111827] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {cameraError && (
            <NotificationBanner
              type="error"
              message={cameraError}
              onDismiss={() => setCameraError('')}
            />
          )}

          {/* USB / Keyboard-Wedge Scanner Input */}
          <form onSubmit={handleManualSubmit} className="space-y-2">
            <label
              htmlFor="usb_barcode_input"
              className="block text-xs font-semibold uppercase tracking-wider text-[#047857]"
            >
              USB Scanner / Manual Barcode or ISBN
            </label>
            <div className="flex gap-2">
              <input
                ref={inputRef}
                id="usb_barcode_input"
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Scan or type LIB-000001 / ISBN..."
                className="flex-1 px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] text-sm font-mono focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#D1FAE5]"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-lg bg-[#047857] hover:bg-[#064E3B] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Lookup
              </button>
            </div>
          </form>

          {/* Camera & Image QR/Barcode Scanner Region */}
          <div className="border-t border-[#E5E7EB] pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#374151]">
                Camera / QR Image Scanner
              </span>

              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.svg"
                  onChange={handleImageFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isDecodingFile}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F8F7F2] disabled:opacity-60 text-xs font-semibold text-[#111827] cursor-pointer"
                >
                  {isDecodingFile ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#047857]" />
                  ) : (
                    <ImageUp className="w-3.5 h-3.5 text-[#047857]" />
                  )}
                  <span>{isDecodingFile ? 'Scanning...' : 'Upload QR Image'}</span>
                </button>

                {isCameraActive ? (
                  <button
                    type="button"
                    onClick={() => stopCameraInstance(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 text-[#DC2626] text-xs font-semibold cursor-pointer"
                  >
                    <CameraOff className="w-3.5 h-3.5" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleStartCamera()}
                    disabled={isStartingCamera}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D1FAE5] text-[#064E3B] hover:bg-[#6EE7B7]/40 text-xs font-semibold cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{isStartingCamera ? 'Starting...' : 'Start Camera'}</span>
                  </button>
                )}
              </div>
            </div>

            {cameras.length > 1 && (
              <div className="flex items-center gap-2">
                <label htmlFor="camera_select" className="text-xs text-[#374151] shrink-0">
                  Camera:
                </label>
                <select
                  id="camera_select"
                  value={selectedCameraId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedCameraId(nextId);
                    if (isCameraActive) {
                      handleStartCamera(nextId);
                    }
                  }}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] text-xs bg-white focus:outline-none focus:border-[#047857]"
                >
                  {cameras.map((cam, idx) => (
                    <option key={cam.id} value={cam.id}>
                      {cam.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Dedicated React-free DOM mount node (#readerId) so html5-qrcode owns its video element cleanly */}
            <div
              className={`relative w-full rounded-lg overflow-hidden bg-[#F8F7F2] border border-[#E5E7EB] ${
                isCameraActive ? 'min-h-[260px]' : 'h-28'
              }`}
            >
              <div id={readerId} className="w-full" />
              {!isCameraActive && (
                <div className="absolute inset-0 flex items-center justify-center px-4 text-center pointer-events-none">
                  <p className="text-xs text-[#374151]">
                    Click <strong>Start Camera</strong> to scan a QR code or Code128/ISBN barcode
                    live, or click <strong>Upload QR Image</strong> to decode from a file.
                  </p>
                </div>
              )}
            </div>

            {/* Off-screen measurable container (clientWidth > 0) for html5-qrcode file decoding */}
            <div
              id={fileReaderId}
              className="fixed -left-[9999px] top-0 w-[480px] h-[480px] opacity-0 pointer-events-none"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
