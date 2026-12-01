/** Words of the profile sheet, in the report's language. */
import type { ProfileProperty } from '@/lib/entities/profile';

import { spellTree } from '@bitbaum/langkit';
import { localizeSpelling, type OutputLanguage } from './languages';
import { BRAND } from '@/lib/config/brand';

export interface ProfileCopy {
  open: (name: string) => string;
  loading: string;
  intro: string;
  properties: Record<ProfileProperty, string>;
  ownedVia: string;
  fromWikipedia: string;
  source: string;
  wikidata: string;
  fullProfile: string;
  notFound: string;
  ambiguous: string;
  failed: string;
  wrong: string;
  close: string;
  retry: string;
}

const en: ProfileCopy = {
  open: (name) => `About ${name}`,
  loading: 'Looking up public records…',
  intro: `Public facts from Wikidata and Wikipedia, each with its source. ${BRAND.name} adds no rating of its own.`,
  properties: {
    P106: 'Occupation',
    P108: 'Employer',
    P39: 'Position held',
    P102: 'Member of political party',
    P463: 'Member of',
    P27: 'Citizenship',
    P127: 'Owned by',
    P123: 'Publisher',
    P5769: 'Editor-in-chief',
    P17: 'Country',
    P407: 'Language',
    P159: 'Headquarters',
    P571: 'Founded',
    P452: 'Industry',
    P112: 'Founded by',
    P169: 'Chief executive',
    P488: 'Chair',
    P36: 'Capital',
    P35: 'Head of state',
    P6: 'Head of government',
    P37: 'Official language',
    P38: 'Currency',
  },
  ownedVia: 'Which is owned by',
  fromWikipedia: 'From Wikipedia',
  source: 'source',
  wikidata: 'All facts on Wikidata',
  fullProfile: `Full profile: their work and what ${BRAND.name} holds`,
  notFound: `No public record matching this name and description was found. ${BRAND.name} shows only facts it can source.`,
  ambiguous: 'Several people or organisations match. Which one is meant?',
  failed: 'Public records could not be reached right now.',
  wrong: 'Is something wrong here? Tell us',
  close: 'Close',
  retry: 'Try again',
};

const de: ProfileCopy = {
  open: (name) => `Über ${name}`,
  loading: 'Öffentliche Einträge werden gesucht…',
  intro: `Öffentliche Fakten aus Wikidata und Wikipedia, jeweils mit Quelle. ${BRAND.name} fügt keine eigene Bewertung hinzu.`,
  properties: {
    P106: 'Beruf',
    P108: 'Arbeitgeber',
    P39: 'Amt',
    P102: 'Mitglied der Partei',
    P463: 'Mitglied von',
    P27: 'Staatsangehörigkeit',
    P127: 'Eigentümer',
    P123: 'Verlag',
    P5769: 'Chefredaktion',
    P17: 'Land',
    P407: 'Sprache',
    P159: 'Sitz',
    P571: 'Gegründet',
    P452: 'Branche',
    P112: 'Gegründet von',
    P169: 'Geschäftsführung',
    P488: 'Vorsitz',
    P36: 'Hauptstadt',
    P35: 'Staatsoberhaupt',
    P6: 'Regierungschef',
    P37: 'Amtssprache',
    P38: 'Währung',
  },
  ownedVia: 'Dieser wiederum gehört',
  fromWikipedia: 'Aus Wikipedia',
  source: 'Quelle',
  wikidata: 'Alle Fakten auf Wikidata',
  fullProfile: `Ganzes Profil: ihre Arbeit und was ${BRAND.name} dazu hat`,
  notFound: `Kein öffentlicher Eintrag passt zu diesem Namen und dieser Beschreibung. ${BRAND.name} zeigt nur Fakten mit Quelle.`,
  ambiguous: 'Mehrere Personen oder Organisationen passen. Welche ist gemeint?',
  failed: 'Öffentliche Einträge sind gerade nicht erreichbar.',
  wrong: 'Stimmt hier etwas nicht? Sagen Sie es uns',
  close: 'Schliessen',
  retry: 'Erneut versuchen',
};

const fr: ProfileCopy = {
  open: (name) => `À propos de ${name}`,
  loading: 'Recherche dans les registres publics…',
  intro: `Faits publics tirés de Wikidata et Wikipédia, chacun avec sa source. ${BRAND.name} n’ajoute aucune évaluation.`,
  properties: {
    P106: 'Profession',
    P108: 'Employeur',
    P39: 'Fonction',
    P102: 'Membre du parti',
    P463: 'Membre de',
    P27: 'Nationalité',
    P127: 'Propriétaire',
    P123: 'Éditeur',
    P5769: 'Rédaction en chef',
    P17: 'Pays',
    P407: 'Langue',
    P159: 'Siège',
    P571: 'Fondé en',
    P452: 'Secteur',
    P112: 'Fondé par',
    P169: 'Direction générale',
    P488: 'Présidence',
    P36: 'Capitale',
    P35: 'Chef de l’État',
    P6: 'Chef du gouvernement',
    P37: 'Langue officielle',
    P38: 'Monnaie',
  },
  ownedVia: 'Lui-même détenu par',
  fromWikipedia: 'Selon Wikipédia',
  source: 'source',
  wikidata: 'Tous les faits sur Wikidata',
  fullProfile: `Profil complet : son travail et ce que ${BRAND.name} en a`,
  notFound: `Aucun registre public ne correspond à ce nom et à cette description. ${BRAND.name} ne montre que des faits sourcés.`,
  ambiguous: 'Plusieurs personnes ou organisations correspondent. Laquelle ?',
  failed: 'Les registres publics sont injoignables pour le moment.',
  wrong: 'Une erreur ? Signalez-la',
  close: 'Fermer',
  retry: 'Réessayer',
};

/** Swiss Standard German: the German table respelled (ss, «»), never a second translation. */
function swiss(copy: ProfileCopy): ProfileCopy {
  return spellTree(copy, (text) => localizeSpelling(text, 'de-CH'));
}

const COPY: Record<OutputLanguage, ProfileCopy> = { en, de, 'de-CH': swiss(de), fr };

export function profileCopy(language: OutputLanguage): ProfileCopy {
  return COPY[language];
}
