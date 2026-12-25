import {
  DataTexture,
  NearestFilter,
  NearestMipmapNearestFilter,
  NoColorSpace,
  RGBAFormat,
  type Texture,
} from "three";
import { treeLine } from "./beam";

export type Sheet = {
  texture: Texture;
  width: number;
  height: number;
  pixels: Pixels;
};
export type Country = Sheet & { trees: ReturnType<typeof treeLine> };

async function loadBitmap(name: string) {
  const response = await fetch(`/art/${name}.png`);
  if (!response.ok) throw new Error(`Missing art: ${name}`);
  // The sheets hold numbers, not colours, so nothing may convert them.
  return createImageBitmap(await response.blob(), {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
}

/** The numbers in a sheet, read back exactly as they were saved. */
function readPixels(bitmap: ImageBitmap) {
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("No 2D canvas");
  context.drawImage(bitmap, 0, 0);
  return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
}

/**
 * Halves a sheet the way an artist would redraw it smaller: each pixel keeps
 * the material that covers most of it, instead of blending colours together.
 */
function halve(from: Uint8ClampedArray, width: number, height: number) {
  const w = Math.max(1, width >> 1);
  const h = Math.max(1, height >> 1);
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let best = 0;
      let votes = 0;
      let tone = 0;
      for (let k = 0; k < 4; k++) {
        const at = ((y * 2 + (k >> 1)) * width + x * 2 + (k & 1)) * 4;
        let count = 0;
        let sum = 0;
        for (let q = 0; q < 4; q++) {
          const other = ((y * 2 + (q >> 1)) * width + x * 2 + (q & 1)) * 4;
          if (from[other] !== from[at]) continue;
          count++;
          sum += from[other + 1] as number;
        }
        if (count > votes) {
          votes = count;
          best = at;
          tone = sum / count;
        }
      }
      out.set(
        [from[best] as number, tone, from[best + 2] as number, 255],
        (y * w + x) * 4,
      );
    }
  return { data: out, width: w, height: h };
}

export type Pixels = { data: Uint8ClampedArray; width: number };

function sheetFrom(bitmap: ImageBitmap): Sheet {
  const { width, height } = bitmap;
  const levels = [{ data: readPixels(bitmap), width, height }];
  for (;;) {
    const last = levels[levels.length - 1] as (typeof levels)[number];
    if (last.width === 1 && last.height === 1) break;
    levels.push(halve(last.data, last.width, last.height));
  }
  const texture = new DataTexture(null, width, height, RGBAFormat);
  texture.mipmaps = levels as unknown as typeof texture.mipmaps;
  texture.image = {
    data: new Uint8Array(levels[0]?.data ?? []),
    width,
    height,
  };
  texture.colorSpace = NoColorSpace;
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestMipmapNearestFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.needsUpdate = true;
  return {
    texture,
    width,
    height,
    pixels: { data: levels[0]?.data ?? new Uint8ClampedArray(), width },
  };
}

const sheets = new Map<string, Promise<Sheet>>();
export function loadSheet(name: string) {
  let sheet = sheets.get(name);
  if (!sheet) {
    sheet = loadBitmap(name).then(sheetFrom);
    sheets.set(name, sheet);
  }
  return sheet;
}

const countries = new Map<string, Promise<Country>>();
export function loadCountry(name: string) {
  let country = countries.get(name);
  if (!country) {
    country = loadSheet(name).then((sheet) => ({
      ...sheet,
      trees: treeLine(sheet.pixels.data, sheet.width, 384, 128),
    }));
    countries.set(name, country);
  }
  return country;
}
