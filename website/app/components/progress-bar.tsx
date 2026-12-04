import styles from "./progress-bar.module.css";

export function ProgressBar({ label, completed, total, className }: {
  label: string;
  completed: number;
  total: number;
  className?: string;
}) {
  if (!Number.isFinite(total) || total <= 0) return null;

  const value = Number.isFinite(completed) ? Math.min(total, Math.max(0, completed)) : 0;
  const readout = `${value} / ${total}`;

  return (
    <label className={className ? `${styles.root} ${className}` : styles.root}>
      <span className={styles.header}>
        <span className={styles.label}>{label}</span>
        <span className={styles.readout} aria-hidden="true">{readout}</span>
      </span>
      <span className={styles.track}>
        <progress className={styles.meter} value={value} max={total} aria-valuetext={readout} />
        <span aria-hidden="true" className={styles.liquid} data-flowing={value > 0 && value < total}
          style={{ width: `${(value / total) * 100}%` }} />
      </span>
    </label>
  );
}
