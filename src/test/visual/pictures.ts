import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** 8x8 PNGs of one color. */
const PNG = {
  '#f5f5f5':
    'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFUlEQVR42mP8+vUrAzbAxIADDE4JAD+gAu9zvXKKAAAAAElFTkSuQmCC',
  '#f6f6f6':
    'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFUlEQVR42mP89u0bAzbAxIADDE4JAEHyAvI46FtzAAAAAElFTkSuQmCC',
  '#f8f9fa':
    'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFUlEQVR42mP88fMXAzbAxIADDE4JAEjmAvuE0bprAAAAAElFTkSuQmCC',
};

export type Color = keyof typeof PNG;

export function temporaryDirectory(): string {
  return mkdtempSync(path.join(tmpdir(), 'visual-'));
}

/** Writes one picture per entry, and returns the directory. */
export function writePictures(
  directory: string,
  pictures: Record<string, Color>
): string {
  mkdirSync(directory, { recursive: true });
  for (const [name, color] of Object.entries(pictures)) {
    writeFileSync(
      path.join(directory, `${name}.png`),
      Buffer.from(PNG[color], 'base64')
    );
  }
  return directory;
}
