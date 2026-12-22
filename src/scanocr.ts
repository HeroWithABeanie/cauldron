export async function recognizeRecipePhoto(file: Blob, onStatus: (label: string) => void): Promise<string> {
  const { createWorker, OEM } = await import('tesseract.js');
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    workerPath: 'ocr/worker.min.js',
    corePath: 'ocr/tesseract-core-simd-lstm.wasm.js',
    langPath: 'ocr',
    logger: (m: { status?: string; progress?: number }) => {
      if (m.status === 'recognizing text') onStatus('Reading your photo… ' + Math.round((m.progress || 0) * 100) + '%');
    },
  });
  try {
    const { data } = await worker.recognize(file);
    return data.text;
  } finally {
    await worker.terminate();
  }
}
