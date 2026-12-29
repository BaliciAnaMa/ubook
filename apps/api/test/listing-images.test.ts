import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { processListingImage } from "../src/image-processing.js";

test("Imaginile sunt redimensionate și recodificate fără EXIF", async () => {
  const input = await sharp({ create: { width: 1800, height: 900, channels: 3, background: "#4679ab" } })
    .withExif({ IFD0: { Artist: "Date de test" } }).jpeg().toBuffer();
  assert.ok((await sharp(input).metadata()).exif);
  const result = await processListingImage(input);
  const meta = await sharp(result.data).metadata();
  assert.equal(meta.width, 1600);
  assert.equal(meta.height, 800);
  assert.equal(meta.format, "webp");
  assert.equal(meta.exif, undefined);
  assert.equal(meta.icc, undefined);
});

test("Procesarea respinge datele false și fișierele prea mari", async () => {
  await assert.rejects(processListingImage(Buffer.from("<svg/>")), /JPEG, PNG sau WebP/);
  await assert.rejects(processListingImage(Buffer.alloc(5 * 1024 * 1024 + 1)), /5 MiB/);
});
