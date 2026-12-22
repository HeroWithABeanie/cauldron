async function prepareImage(file: Blob): Promise<Blob | HTMLCanvasElement> {
  if (typeof createImageBitmap !== 'function') return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    const c2d = canvas.getContext('2d');
    if (!c2d) { bmp.close(); return file; }
    c2d.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    return canvas;
  } catch {
    return file;
  }
}

export async function recognizeRecipePhoto(file: Blob, onStatus: (label: string) => void): Promise<string> {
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
    const { data } = await worker.recognize(await prepareImage(file));
    return data.text;
  } finally {
    await worker.terminate();
  }
}
