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
  if (!err) return 'unknown error';
  if (err instanceof Error) return err.message || err.name;
  return String(err);
}

export async function recognizeRecipePhoto(file: Blob, onStatus: (label: string) => void): Promise<string> {
  let stage = 'starting the engine';
  try {
    const { createWorker, OEM } = await import('tesseract.js');
    const worker = await createWorker('swe+eng', OEM.LSTM_ONLY, {
      workerPath: 'ocr/worker.min.js',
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
