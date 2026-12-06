import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect } from 'vitest';

/**
 * Reads the icon files the head links, the way a browser decodes their
 * headers to pick a size.
 */

/** An image's width and height in pixels. */
export interface ImageSize {
  width: number;
  height: number;
}

/** The static file a browser gets for an address the head links. */
export const publicFile = (href: string) =>
  join(dirname(fileURLToPath(import.meta.url)), '../../public', href);

/** The size of each image in an ICO's directory, where 0 means 256. */
export const icoImageSizes = async (file: string): Promise<ImageSize[]> => {
  const ico = await readFile(file);
  expect([ico.readUInt16LE(0), ico.readUInt16LE(2)]).toEqual([0, 1]);

  return Array.from({ length: ico.readUInt16LE(4) }, (_, index) => {
    const entry = 6 + index * 16;
    return { width: ico[entry] || 256, height: ico[entry + 1] || 256 };
  });
};

/** The size in a PNG's header, after it checks the signature. */
export const pngSize = async (file: string): Promise<ImageSize> => {
  const png = await readFile(file);
  expect(png.subarray(0, 8)).toEqual(
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  );
  expect(png.toString('ascii', 12, 16)).toBe('IHDR');

  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
};
