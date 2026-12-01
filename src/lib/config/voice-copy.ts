/**
 * Words of what a profile's verified holder does with their voice: approve a
 * simulation, change what it says, answer themselves, and the page that lists
 * it all. In the simulation's language on its page; Swiss German is the
 * German respelled.
 */
import { spellTree } from '@bitbaum/langkit';

import { localizeSpelling, type OutputLanguage } from './languages';

export interface VoiceCopy {
  yours: (name: string) => string;
  openHint: string;
  approvedHint: string;
  approve: string;
  unapprove: string;
  change: string;
  changeLabel: string;
  changePlaceholder: string;
  changeHint: (name: string) => string;
  changeSubmit: string;
  changing: string;
  changingHint: string;
  answer: string;
  answerLabel: string;
  answerPlaceholder: string;
  answerHint: (name: string) => string;
  answerSubmit: string;
  answerTitle: (name: string, title: string) => string;
  publishing: string;
  failed: string;
  page: {
    title: (name: string) => string;
    intro: (name: string) => string;
    texts: string;
    none: (name: string) => string;
    states: Record<'yours' | 'approved' | 'changed' | 'open', string>;
    answering: (title: string) => string;
    review: string;
    positions: string;
    positionsIntro: (name: string) => string;
    noPositions: string;
    withdraw: string;
    withdrawn: string;
    fromText: string;
  };
  ownKicker: (name: string) => string;
  ownBy: (name: string) => string;
}

const en: VoiceCopy = {
  yours: (name) => `You hold the profile of ${name}`,
  openHint:
    'Read it as if you had written it. Approve it as it stands, change what it says, or answer the article yourself.',
  approvedHint:
    'You approved this. Its label says so, with the date, and still says AI wrote it. You can take the approval back.',
  approve: 'Approve it as it stands',
  unapprove: 'Take back my approval',
  change: 'Change what it says',
  changeLabel: 'What would you say instead?',
  changePlaceholder: 'Say it or type it, in your own words.',
  changeHint: (name) =>
    `Kept as a position you stated. The text is written again around it, labelled as changed by ${name}, and every later simulation of you is given it. You can also tap a marked passage above to change just that.`,
  changeSubmit: 'Write it again',
  changing: 'Writing it again…',
  changingHint: 'This takes up to a minute.',
  answer: 'Answer it yourself',
  answerLabel: 'Your answer',
  answerPlaceholder: 'Say it or type it. Paragraphs are kept.',
  answerHint: (name) =>
    `Published on your profile as written by ${name}, apart from everything AI wrote. Nothing is changed by AI.`,
  answerSubmit: 'Publish my answer',
  answerTitle: (name, title) => `${name} answers: ${title}`.slice(0, 200),
  publishing: 'Publishing…',
  failed: 'That did not go through. Try again.',
  page: {
    title: (name) => `My voice: ${name}`,
    intro: (name) =>
      `Everything written here in the voice of ${name}, newest first. Open one to approve it, change what it says, or answer the article yourself.`,
    texts: 'In your voice',
    none: (name) =>
      `Nothing is written in the voice of ${name} yet. When someone asks how you would answer an article, it appears here.`,
    states: {
      yours: 'Written by you',
      approved: 'Approved by you',
      changed: 'Changed by you, not approved yet',
      open: 'Not reviewed',
    },
    answering: (title) => `Answering «${title}»`,
    review: 'Open',
    positions: 'What you stated',
    positionsIntro: (name) =>
      `Every later simulation of ${name} is given these, in your words. What a reader changes is never given.`,
    noPositions: 'Nothing yet. When you change what a simulation says, it is kept here.',
    withdraw: 'Take it back',
    withdrawn: 'Taken back',
    fromText: 'said about',
  },
  ownKicker: (name) => `${name} · in their own words`,
  ownBy: (name) => `Written by ${name}, who holds this profile with proof.`,
};

const de: VoiceCopy = {
  yours: (name) => `Du hältst das Profil von ${name}`,
  openHint:
    'Lies es, als hättest du es geschrieben. Gib es frei, wie es ist, ändere, was es sagt, oder antworte selbst auf den Artikel.',
  approvedHint:
    'Du hast das freigegeben. Die Kennzeichnung sagt es, mit Datum, und sagt weiterhin, dass KI es geschrieben hat. Du kannst die Freigabe zurücknehmen.',
  approve: 'Freigeben, wie es ist',
  unapprove: 'Meine Freigabe zurücknehmen',
  change: 'Ändern, was es sagt',
  changeLabel: 'Was würdest du stattdessen sagen?',
  changePlaceholder: 'Sprich oder tippe es, in deinen eigenen Worten.',
  changeHint: (name) =>
    `Wird als deine Position festgehalten. Der Text wird darum herum neu geschrieben, als von ${name} geändert gekennzeichnet, und jede spätere Simulation von dir bekommt sie. Du kannst oben auch auf eine markierte Stelle tippen, um nur diese zu ändern.`,
  changeSubmit: 'Neu schreiben',
  changing: 'Wird neu geschrieben…',
  changingHint: 'Das dauert bis zu einer Minute.',
  answer: 'Selbst antworten',
  answerLabel: 'Deine Antwort',
  answerPlaceholder: 'Sprich oder tippe es. Absätze bleiben erhalten.',
  answerHint: (name) =>
    `Erscheint auf deinem Profil als von ${name} geschrieben, getrennt von allem, was KI geschrieben hat. Nichts wird von KI geändert.`,
  answerSubmit: 'Meine Antwort veröffentlichen',
  answerTitle: (name, title) => `${name} antwortet: ${title}`.slice(0, 200),
  publishing: 'Wird veröffentlicht…',
  failed: 'Das hat nicht geklappt. Versuche es noch einmal.',
  page: {
    title: (name) => `Meine Stimme: ${name}`,
    intro: (name) =>
      `Alles, was hier in der Stimme von ${name} geschrieben wurde, das Neueste zuerst. Öffne einen Text, um ihn freizugeben, zu ändern, was er sagt, oder selbst auf den Artikel zu antworten.`,
    texts: 'In deiner Stimme',
    none: (name) =>
      `In der Stimme von ${name} ist noch nichts geschrieben. Wenn jemand fragt, wie du auf einen Artikel antworten würdest, erscheint es hier.`,
    states: {
      yours: 'Von dir geschrieben',
      approved: 'Von dir freigegeben',
      changed: 'Von dir geändert, noch nicht freigegeben',
      open: 'Nicht geprüft',
    },
    answering: (title) => `Antwort auf «${title}»`,
    review: 'Öffnen',
    positions: 'Was du festgehalten hast',
    positionsIntro: (name) =>
      `Jede spätere Simulation von ${name} bekommt diese, in deinen Worten. Was eine Leserin oder ein Leser ändert, wird nie weitergegeben.`,
    noPositions:
      'Noch nichts. Wenn du änderst, was eine Simulation sagt, wird es hier festgehalten.',
    withdraw: 'Zurücknehmen',
    withdrawn: 'Zurückgenommen',
    fromText: 'gesagt zu',
  },
  ownKicker: (name) => `${name} · in eigenen Worten`,
  ownBy: (name) => `Geschrieben von ${name}, mit Nachweis Inhaber oder Inhaberin dieses Profils.`,
};

const fr: VoiceCopy = {
  yours: (name) => `Vous détenez le profil de ${name}`,
  openHint:
    'Lisez-le comme si vous l’aviez écrit. Approuvez-le tel quel, changez ce qu’il dit, ou répondez vous-même à l’article.',
  approvedHint:
    'Vous l’avez approuvé. Son étiquette le dit, avec la date, et dit toujours qu’une IA l’a écrit. Vous pouvez retirer votre approbation.',
  approve: 'L’approuver tel quel',
  unapprove: 'Retirer mon approbation',
  change: 'Changer ce qu’il dit',
  changeLabel: 'Que diriez-vous à la place ?',
  changePlaceholder: 'Dites-le ou tapez-le, avec vos propres mots.',
  changeHint: (name) =>
    `Gardé comme une position que vous avez exprimée. Le texte est réécrit autour d’elle, signalé comme modifié par ${name}, et chaque simulation ultérieure de vous la reçoit. Vous pouvez aussi toucher un passage marqué ci-dessus pour ne changer que celui-ci.`,
  changeSubmit: 'Réécrire',
  changing: 'Réécriture en cours…',
  changingHint: 'Cela prend jusqu’à une minute.',
  answer: 'Répondre vous-même',
  answerLabel: 'Votre réponse',
  answerPlaceholder: 'Dites-le ou tapez-le. Les paragraphes sont conservés.',
  answerHint: (name) =>
    `Publié sur votre profil comme écrit par ${name}, à part de tout ce qu’une IA a écrit. Rien n’est modifié par une IA.`,
  answerSubmit: 'Publier ma réponse',
  answerTitle: (name, title) => `${name} répond : ${title}`.slice(0, 200),
  publishing: 'Publication…',
  failed: 'Cela n’a pas abouti. Réessayez.',
  page: {
    title: (name) => `Ma voix : ${name}`,
    intro: (name) =>
      `Tout ce qui a été écrit ici dans la voix de ${name}, du plus récent au plus ancien. Ouvrez un texte pour l’approuver, changer ce qu’il dit ou répondre vous-même à l’article.`,
    texts: 'Dans votre voix',
    none: (name) =>
      `Rien n’a encore été écrit dans la voix de ${name}. Quand quelqu’un demande comment vous répondriez à un article, cela apparaît ici.`,
    states: {
      yours: 'Écrit par vous',
      approved: 'Approuvé par vous',
      changed: 'Modifié par vous, pas encore approuvé',
      open: 'Pas encore relu',
    },
    answering: (title) => `Réponse à « ${title} »`,
    review: 'Ouvrir',
    positions: 'Ce que vous avez exprimé',
    positionsIntro: (name) =>
      `Chaque simulation ultérieure de ${name} les reçoit, dans vos mots. Ce qu’un lecteur change n’est jamais transmis.`,
    noPositions:
      'Rien pour l’instant. Quand vous changez ce que dit une simulation, c’est gardé ici.',
    withdraw: 'Retirer',
    withdrawn: 'Retiré',
    fromText: 'au sujet de',
  },
  ownKicker: (name) => `${name} · dans ses propres mots`,
  ownBy: (name) => `Écrit par ${name}, titulaire vérifié de ce profil.`,
};

/** Swiss Standard German: the German respelled (ss, «»), never a second translation. */
const COPY: Record<OutputLanguage, VoiceCopy> = {
  en,
  de,
  'de-CH': spellTree(de, (text) => localizeSpelling(text, 'de-CH')),
  fr,
};

export function voiceCopy(language: OutputLanguage): VoiceCopy {
  return COPY[language];
}
