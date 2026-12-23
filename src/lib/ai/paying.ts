/**
 * Who may spend BiasLens's money on a paid model.
 *
 * Owner rule (23 Dec 2026): a non-paying reader costs CHF 0. They get the
 * free chain, or their own API key. Paid AI on our key runs only for a
 * signed-in paying subscriber, within that reader's cap.
 *
 * Checked 23 Dec 2026: BiasLens has no paykit entitlement store (ROADMAP:
 * "A paid pass (paykit) and a stated price" is open). `@bitbaum/accountkit`
 * 0.37.0 and `@bitbaum/limitkit` 0.2.2 expose no subscription or plan check.
 * Until a pass is sold and stored, this answers false for every account, so
 * the paid model never runs on our key for a reader.
 */
export async function isPayingSubscriber(accountId: string | null | undefined): Promise<boolean> {
  void accountId;
  return false;
}
