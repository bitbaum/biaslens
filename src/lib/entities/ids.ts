/**
 * A profile's id: a Wikidata item (`Q123`), or a local id for a profile not on
 * Wikidata (`L` + a lowercase letter + 11 letters or digits), which can never
 * look like a Wikidata item or lexeme. Plain patterns, safe to import anywhere.
 */
export const PROFILE_ID = /^(?:Q\d{1,12}|L[a-z][a-z0-9]{11})$/;
export const LOCAL_ID = /^L[a-z][a-z0-9]{11}$/;
