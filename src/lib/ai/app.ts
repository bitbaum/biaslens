/**
 * Who asks. Every model call of this app says it (`ask({ app: APP, … })` in
 * `@bitbaum/ai-kit`), so the usage log and the spend rules count it under one
 * name, whichever key answered.
 */
export const APP = 'BIASLENS';

/**
 * What a model that failed a call is remembered for by the next one
 * (`remember` on ai-kit's `ask`). Every call this app makes is a long answer
 * with room to think, so what one call met fits the next: a model that
 * answered empty or did not answer in time sits out for a while, which spares
 * the next reader the same wait. A model at its rate limit sits out either
 * way. An app with short checks beside a chat leaves this at ai-kit's
 * default, which keeps a model's limits and nothing else.
 */
export const REMEMBER = 'faults';
