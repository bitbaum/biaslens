import styles from './examine.module.css';

/**
 * The primary "Examine" button. While the examination page opens it shows a
 * small spinner, keeps its label and focus, and announces itself busy; the
 * form refuses a second submit (aria-disabled, not disabled, so focus stays).
 */
export function ExamineButton({
  pending,
  label = 'Examine',
}: {
  pending: boolean;
  label?: string;
}) {
  return (
    <button
      type="submit"
      className={`bb-button bb-button--primary ${styles.button}`}
      aria-disabled={pending || undefined}
      aria-busy={pending || undefined}
    >
      {pending && <span className={styles.spinner} aria-hidden="true" />}
      {label}
    </button>
  );
}

/** Whether a submit goes ahead: never twice while the first is opening the page. */
export function shouldSubmit(pending: boolean, value: string): boolean {
  return !pending && value.trim().length > 0;
}
