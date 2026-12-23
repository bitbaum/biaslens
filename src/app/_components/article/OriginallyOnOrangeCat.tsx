/** Quiet note when the canonical home of the piece is OrangeCat. */
export function OriginallyOnOrangeCat({
  href,
  label,
}: {
  href: string;
  label: (url: string) => string;
}) {
  return (
    <p className="alsoOn">
      <a href={href} rel="noreferrer">
        {label(href)}
      </a>
    </p>
  );
}
