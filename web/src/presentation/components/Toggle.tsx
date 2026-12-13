import { cx } from 'vibe-design';

/** Interrupteur (rôle « switch ») aux couleurs du thème. */
export function Toggle({
  checked,
  onChange,
  disabled,
  id,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  label?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition disabled:opacity-50',
        checked ? 'border-hud/60 bg-hud/25' : 'border-line bg-panel-2',
      )}
    >
      <span
        className={cx(
          'inline-block h-3.5 w-3.5 rounded-full transition-transform',
          checked
            ? 'translate-x-[18px] bg-hud shadow-[0_0_8px_var(--hud)]'
            : 'translate-x-[2px] bg-faint',
        )}
      />
    </button>
  );
}
