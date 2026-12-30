import sharp from "sharp";
import { InvalidInput } from "./security.js";

export const maxImageBytes = 5 * 1024 * 1024;
export const maxImagesPerListing = 5;

export async function processListingImage(input: Buffer) {
  if (!input.length || input.length > maxImageBytes) {
    throw new InvalidInput("Imaginea trebuie să aibă cel mult 5 MiB.");
  }
  const jpeg = input[0] === 0xff && input[1] === 0xd8 && input[2] === 0xff;
  const png = input.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const webp = input.toString("ascii", 0, 4) === "RIFF" && input.toString("ascii", 8, 12) === "WEBP";
  if (!jpeg && !png && !webp) throw new InvalidInput("Încarcă o imagine JPEG, PNG sau WebP.");

  try {
    const image = sharp(input, { limitInputPixels: 24_000_000, failOn: "warning" });
    const meta = await image.metadata();
    if ((meta.pages ?? 1) !== 1 || meta.format !== (jpeg ? "jpeg" : png ? "png" : "webp")) {
      throw new Error();
    }
    const result = await image.rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
    return { data: result.data, width: result.info.width, height: result.info.height };
  } catch {
    throw new InvalidInput("Imaginea este deteriorată, animată sau depășește 24 megapixeli.");
  }
}
