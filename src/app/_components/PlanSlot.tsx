/**
 * Where a signed-in reader will see their plan ("Free" until paid plans are on
 * sale), a small badge and one Upgrade button to the plans page.
 *
 * TODO(fleet OPEN-ASKS row 16, "Plan badge and Upgrade in every app"): the plan
 * badge is built ONCE in accountkit/paykit by Platform. Checked 6 Dec 2026:
 * the published @bitbaum/accountkit (0.35.0) and @bitbaum/paykit (0.7.0) do
 * not ship it yet, so this slot renders nothing. When a release has it,
 * render the kit's component here; do not build a local plan system.
 */
export function PlanSlot({ where }: { where: 'menu' | 'settings' }) {
  void where;
  return null;
}
