import sharp from "sharp";
import { HttpError } from "../../shared/httpError.js";

export async function profileImage(value: unknown) {
  if (typeof value !== "string") {
    throw new HttpError(400, "Choose a JPG, PNG or WebP image.");
  }

  const match =
    /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);

  if (!match) throw new HttpError(400, "Invalid profile image.");

  const bytes = Buffer.from(match[2]!, "base64");

  if (bytes.length > 1024 * 1024) {
    throw new HttpError(413, "Each image must be 1 MB or smaller.");
  }

  try {
    const image = sharp(bytes, { limitInputPixels: 25000000 });
    const { format } = await image.metadata();

    if (format !== match[1]) throw new Error();

    const resized = await image
      .rotate()
      .resize(384, 384, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();

    return new Uint8Array(resized);
  } catch {
    throw new HttpError(400, "Invalid profile image. Choose a different file.");
  }
}
