import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import de from '../../../messages/de.json';
import en from '../../../messages/en.json';
import fr from '../../../messages/fr.json';
import { simulatedTag, voiceLabel } from './label';

const ROOT = join(__dirname, '..', '..', '..');

function files(dir: string): string[] {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return files(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

function strings(tree: unknown, path = ''): [string, string][] {
  if (typeof tree === 'string') return [[path, tree]];
  return Object.entries(tree as Record<string, unknown>).flatMap(([key, value]) =>
    strings(value, path ? `${path}.${key}` : key),
  );
}

/**
 * The old way of naming a simulated voice, "AI Peter Thiel", in code or in a
 * message. The prompts in src/lib/rewrite keep their own wording for the
 * model ("a labelled AI simulation") and are not names shown to a reader.
 */
const BANNED_IN_CODE = [/AI \$\{/, /`AI [A-Z{]/, />AI \{/, /Write AI/, /Let AI /];
const BANNED_IN_MESSAGES = [/\bAI \{/, /KI-\{/, /\{\w+\} \(IA\)/, /Write AI/, /l’IA \{/];

describe('a simulated voice is named "{name}, simulated"', () => {
  it('derives the tag from one message in every language', () => {
    expect(simulatedTag('en')).toBe(en.voice.simulatedTag);
    expect(simulatedTag('de')).toBe(de.voice.simulatedTag);
    expect(simulatedTag('fr')).toBe(fr.voice.simulatedTag);
    expect(voiceLabel('Peter Thiel', 'en')).toBe('Peter Thiel, simulated');
    expect(voiceLabel('Peter Thiel', 'de')).toBe('Peter Thiel, simuliert');
    expect(voiceLabel('Peter Thiel', 'fr')).toBe('Peter Thiel, simulation');
  });

  it('no page or component names a voice the old way', () => {
    const offenders = files('src/app')
      .concat(files('src/lib/config'))
      .flatMap((path) => {
        const text = readFileSync(join(ROOT, path), 'utf8');
        return BANNED_IN_CODE.filter((pattern) => pattern.test(text)).map((p) => `${path} ${p}`);
      });
    expect(offenders).toEqual([]);
  });

  it('no message names a voice the old way', () => {
    const offenders = [en, de, fr].flatMap((table) =>
      strings(table)
        .filter(([, text]) => BANNED_IN_MESSAGES.some((pattern) => pattern.test(text)))
        .map(([path, text]) => `${path}: ${text}`),
    );
    expect(offenders).toEqual([]);
  });

  it('the tag word is never typed beside a name in code', () => {
    const offenders = files('src/app').filter((path) =>
      /\}, simulated|, simulated['"`<]|, simuliert|, simulation['"`<]/.test(
        readFileSync(join(ROOT, path), 'utf8'),
      ),
    );
    expect(offenders).toEqual([]);
  });

  it('only one message holds the tag word on its own', () => {
    for (const [table, word] of [
      [en, 'simulated'],
      [de, 'simuliert'],
    ] as const) {
      const alone = strings(table).filter(([, text]) => text.trim() === word);
      expect(alone.map(([path]) => path)).toEqual(['voice.simulatedTag']);
    }
  });
});
