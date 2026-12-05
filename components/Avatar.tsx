export default function Avatar({ size = 28 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-ink font-serif font-semibold tracking-wide text-bg"
    >
      CQ
    </span>
  );
}
