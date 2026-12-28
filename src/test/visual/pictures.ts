import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PNG } from 'pngjs';

export interface Picture {
  /** Gray level of the whole picture, 0 to 255. */
  gray: number;
  width?: number;
  height?: number;
  /** Gray level of the top left pixel, if it is not the same. */
  corner?: number;
}

export function temporaryDirectory(): string {
  return mkdtempSync(path.join(tmpdir(), 'visual-'));
}

/** Writes one picture per entry, and returns the directory. */
export function writePictures(
  directory: string,
  pictures: Record<string, Picture>
): string {
  mkdirSync(directory, { recursive: true });
  for (const [name, picture] of Object.entries(pictures)) {
    writeFileSync(path.join(directory, `${name}.png`), encode(picture));
  }
  return directory;
}

function encode({ gray, width = 8, height = 8, corner = gray }: Picture) {
  const png = new PNG({ width, height });
  png.data.fill(255);
  for (let i = 0; i < png.data.length; i += 4) {
    png.data.fill(i === 0 ? corner : gray, i, i + 3);
  }
  return PNG.sync.write(png);
}
