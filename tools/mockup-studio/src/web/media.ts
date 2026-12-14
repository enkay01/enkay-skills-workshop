export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load image"));
    image.src = src;
  });
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
}

export function cropToCanvas(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  rect: { x: number; y: number; w: number; h: number },
  padFactor = 0.25,
): HTMLCanvasElement {
  const x = rect.x * sourceWidth;
  const y = rect.y * sourceHeight;
  const w = rect.w * sourceWidth;
  const h = rect.h * sourceHeight;
  const pad = Math.max(12, Math.max(w, h) * padFactor);
  const left = Math.max(0, Math.floor(x - pad));
  const top = Math.max(0, Math.floor(y - pad));
  const right = Math.min(sourceWidth, Math.ceil(x + w + pad));
  const bottom = Math.min(sourceHeight, Math.ceil(y + h + pad));
  const width = Math.max(1, right - left);
  const height = Math.max(1, bottom - top);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) context.drawImage(source, left, top, width, height, 0, 0, width, height);
  return canvas;
}