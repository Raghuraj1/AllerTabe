/**
 * Prepares a photo for on-device inference.
 *
 * Chrome's built-in model (and therefore Firebase AI Logic's on-device path)
 * accepts JPEG and PNG only, so everything is normalised to JPEG and
 * downscaled. That keeps the payload small enough for the 9,216-token
 * on-device window and avoids failed requests on 12 MP phone photos.
 */

export interface InlineImage {
  /** Base64 payload without the data: prefix. */
  data: string;
  mimeType: "image/jpeg";
  dataUrl: string;
  width: number;
  height: number;
  bytes: number;
  name: string;
}

const ACCEPTED = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/heic", "image/heif"];
const MAX_INPUT_BYTES = 20 * 1024 * 1024;
const MAX_EDGE = 1500;
const QUALITY = 0.82;

export function isSupportedImage(file: File): boolean {
  if (ACCEPTED.includes(file.type.toLowerCase())) return true;
  return /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("That image could not be read. Try a JPEG or PNG."));
    image.src = url;
  });
}

export async function prepareImage(file: File): Promise<InlineImage> {
  if (!isSupportedImage(file)) {
    throw new Error("Use a JPEG, PNG or WebP photo of the menu.");
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("That photo is larger than 20 MB. Try a smaller one.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadImage(objectUrl);
    const scale = Math.min(1, MAX_EDGE / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot prepare images for analysis.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);

    const dataUrl = canvas.toDataURL("image/jpeg", QUALITY);
    const data = dataUrl.split(",")[1] ?? "";
    const bytes = Math.round((data.length * 3) / 4);

    return {
      data,
      mimeType: "image/jpeg",
      dataUrl,
      width,
      height,
      bytes,
      name: file.name
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
