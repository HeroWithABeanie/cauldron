// Guided camera capture: opens a full-screen camera viewfinder with an overlay
// guide, captures a photo frame, and returns it as a Blob.

export interface CameraCtx {
  onCapture(blob: Blob): void;
  onCancel(): void;
}

export interface Camera {
  open(): Promise<void>;
  close(): void;
}

export function createCamera(ctx: CameraCtx): Camera {
  const overlay = document.getElementById('cameraOverlay') as HTMLElement;
  const video = document.getElementById('cameraVideo') as HTMLVideoElement;
  const captureBtn = document.getElementById('cameraCapture') as HTMLButtonElement;
  const cancelBtn = document.getElementById('cameraCancel') as HTMLButtonElement;
  let stream: MediaStream | null = null;

  async function open(): Promise<void> {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }
      });
      video.srcObject = stream;
      await video.play();
      overlay.hidden = false;
    } catch (err) {
      console.error('Camera access failed:', err);
      ctx.onCancel();
    }
  }

  function capture(): void {
    if (!stream || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const c2d = canvas.getContext('2d');
    if (!c2d) return;
    c2d.drawImage(video, 0, 0);
    canvas.toBlob(function (blob) {
      if (blob) {
        close();
        ctx.onCapture(blob);
      }
    }, 'image/jpeg', 0.95);
  }

  function close(): void {
    if (stream) {
      stream.getTracks().forEach(function (t) { t.stop(); });
      stream = null;
    }
    video.srcObject = null;
    overlay.hidden = true;
  }

  captureBtn.addEventListener('click', capture);
  cancelBtn.addEventListener('click', function () { close(); ctx.onCancel(); });

  return { open, close };
}
