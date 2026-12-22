const OCR_FILES = [
  'ocr/worker.min.js',
  'ocr/tesseract-core-lstm.wasm.js',
  'ocr/tesseract-core-simd-lstm.wasm.js',
  'ocr/tesseract-core-relaxedsimd-lstm.wasm.js',
  'ocr/eng.traineddata.gz',
  'ocr/swe.traineddata.gz',
];

async function checkAssets(): Promise<void> {
  const bad: string[] = [];
  await Promise.all(OCR_FILES.map(async (p) => {
    try {
      const r = await fetch(new URL(p, window.location.href).href, { method: 'HEAD', cache: 'no-cache' });
      if (!r.ok) bad.push(p + ' [' + r.status + ']');
    } catch {
      bad.push(p + ' [network]');
    }
  }));
  if (bad.length === OCR_FILES.length) throw new Error('cannot reach the OCR files at all (are you offline?)');
  if (bad.length) throw new Error('OCR files missing: ' + bad.join(', '));
}

function loadImageElement(file: Blob): Promise<HTMLImageElement> {
  return new Promise(function (resolve, reject) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('the photo format could not be decoded')); };
    img.src = url;
  });
}

async function prepareImage(file: Blob): Promise<HTMLCanvasElement> {
  let source: HTMLImageElement | ImageBitmap;
  let close = function () { };
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file);
      source = bmp; close = function () { bmp.close(); };
    } catch {
      source = await loadImageElement(file);
    }
  } else {
    source = await loadImageElement(file);
  }
  const scale = Math.min(1, 2048 / Math.max(source.width, source.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const c2d = canvas.getContext('2d');
  if (!c2d) { close(); throw new Error('could not prepare the photo'); }
  c2d.drawImage(source, 0, 0, canvas.width, canvas.height);
  close();
  return canvas;
}

function describe(err: unknown): string {
  if (err instanceof Error) return err.message || err.name;
  if (typeof err === 'string') return err || 'the scanner worker could not start';
  if (!err) return 'unknown error';
  return String(err);
}

export async function recognizeRecipePhoto(file: Blob, onStatus: (label: string) => void): Promise<string> {
  let stage = 'starting the engine';
  try {
    await checkAssets();
    const { createWorker, OEM } = await import('tesseract.js');
    const worker = await createWorker('swe+eng', OEM.LSTM_ONLY, {
      workerPath: 'ocr/worker.min.js',
      workerBlobURL: false,
      corePath: 'ocr/',
      langPath: 'ocr',
      logger: (m: { status?: string; progress?: number }) => {
        if (m.status === 'recognizing text') onStatus('Reading your photo… ' + Math.round((m.progress || 0) * 100) + '%');
      },
    });
    try {
      stage = 'preparing the photo';
      const image = await prepareImage(file);
      stage = 'reading the photo';
      const { data } = await worker.recognize(image);
      return data.text;
    } finally {
      await worker.terminate();
    }
  } catch (err) {
    throw new Error(stage + ' failed: ' + describe(err));
  }
}
