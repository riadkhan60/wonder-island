const RADIUS = 22;
const ROUND = 2 * Math.PI * RADIUS;

/** A ring that fills: how far something has come, for whoever cannot read a number yet. It lies round whatever it stands in. */
export function Ring({ current, total }: { current: number; total: number }) {
  const part = total > 0 ? Math.min(1, current / total) : 0;
  return (
    <svg className="stickerbook__ring" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <circle cx="24" cy="24" r={RADIUS} />
      {/* A line of no length would still show its round ends. */}
      {part > 0 && <circle cx="24" cy="24" r={RADIUS} data-filled="" strokeDasharray={`${part * ROUND} ${ROUND}`} transform="rotate(-90 24 24)" />}
    </svg>
  );
}
