/**
 * How a simulated voice is named: the person's name, then one small tag.
 * "Peter Thiel, simulated", never "AI Peter Thiel".
 *
 * The tag word is ONE message, `voice.simulatedTag` (en "simulated", de
 * "simuliert", fr "simulation": "simulé/simulée" would need the person's
 * gender). Every place that names a simulated voice derives from it, so
 * changing the word is an edit to the three message values and nothing else
 * (`label.test.ts` holds every file to that).
 *
 * Only the name changes. The notice under each text (a simulation, not
 * written or approved by the person, written by AI from the article's facts)
 * stays whole, and a real person's own words never carry the tag.
 */
import type { OutputLanguage } from '@/lib/config/languages';
import { voiceCopy } from '@/lib/config/voice-copy';

/** The tag word in a language. */
export function simulatedTag(language: OutputLanguage): string {
  return voiceCopy(language).simulatedTag;
}

/** Plain text, for titles, aria-labels, share text, metadata and share images. */
export function voiceLabel(name: string, language: OutputLanguage): string {
  return `${name}, ${simulatedTag(language)}`;
}
