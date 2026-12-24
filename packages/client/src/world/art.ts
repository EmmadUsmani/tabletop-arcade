import { NearestFilter, NoColorSpace, Texture } from "three";
import { treeLine } from "./beam";

export type Sheet = { texture: Texture; width: number; height: number };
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

function sheetFrom(bitmap: ImageBitmap): Sheet {
  const texture = new Texture(bitmap);
  texture.colorSpace = NoColorSpace;
  texture.magFilter = texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.needsUpdate = true;
  return { texture, width: bitmap.width, height: bitmap.height };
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
    country = loadBitmap(name).then((bitmap) => {
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = 128;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("No 2D canvas");
      context.drawImage(bitmap, 0, -384);
      const { data } = context.getImageData(0, 0, bitmap.width, 128);
      return { ...sheetFrom(bitmap), trees: treeLine(data, bitmap.width, 0, 128) };
    });
    countries.set(name, country);
  }
  return country;
}
