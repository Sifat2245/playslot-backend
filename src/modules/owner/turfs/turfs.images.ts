import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { HttpError } from "../../../shared/httpError.js";
import { getPrisma } from "../../../lib/prisma.js";

const prefix = "/backend/api/v1/turf-images/";

async function decodePhoto(value: string) {
  const match =
    /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);

  if (!match) throw new HttpError(400, "Upload a JPG, PNG or WebP photo.");

  try {
    const image = sharp(Buffer.from(match[2]!, "base64"), {
      limitInputPixels: 25000000,
    });
    if ((await image.metadata()).format !== match[1]) throw Error();

    const bytes = await image
      .rotate()
      .resize(1280, 1280, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();

    return new Uint8Array(bytes);
  } catch {
    throw new HttpError(400, "Invalid court photo. Choose a different image.");
  }
}

export async function prepareImages(values: string[], existing: string[] = []) {
  const photos: string[] = [];
  const create = [];

  for (const value of values) {
    if (existing.includes(value)) {
      photos.push(value);

      continue;
    }

    const id = randomUUID();
    create.push({ id, data: await decodePhoto(value) });
    photos.push(prefix + id + ".webp");
  }

  const remove = existing
    .filter((url) => url.startsWith(prefix) && !photos.includes(url))
    .map((url) => url.slice(prefix.length, -5));

  return { photos, create, remove };
}

export async function getImage(id: string, userId: string, admin: boolean) {
  if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))
    throw new HttpError(404, "Image not found.");

  const image = await getPrisma().turfImage.findFirst({
    where: { id, turf: admin ? undefined : { ownerId: userId } },
    select: { data: true },
  });

  if (!image) throw new HttpError(404, "Image not found.");

  return Buffer.from(image.data);
}
