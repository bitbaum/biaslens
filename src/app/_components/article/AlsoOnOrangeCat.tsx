/** Quiet cross-link when the source file says the piece is also on OrangeCat. */
export function AlsoOnOrangeCat({ href, label }: { href: string | null; label: string }) {
  if (!href) {
    return <p className="alsoOn">{label}</p>;
  }
  return (
    <p className="alsoOn">
      <a href={href} rel="noreferrer">
        {label}
      </a>
    </p>
  );
}
