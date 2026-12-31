/** One colour of a theme, as a small round chip. */
export default function ThemeSwatch({ color, label }: { color: string; label?: string }) {
  return (
    <span
      {...(label ? { role: "img", "aria-label": `${label} ${color}`, title: `${label} ${color}` } : { "aria-hidden": true })}
      className="inline-block size-5 shrink-0 rounded-full border border-base-content/20"
      style={{ backgroundColor: color }}
    />
  );
}
