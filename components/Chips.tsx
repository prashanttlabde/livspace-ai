export interface Chip {
  label: string;
  onClick: () => void;
}

export default function Chips({
  chips, disabled, align = "center", scroll,
}: { chips: Chip[]; disabled?: boolean; align?: "center" | "start"; scroll?: boolean }) {
  return (
    <div className={`flex gap-2 ${scroll ? "flex-nowrap overflow-x-auto pb-1" : "flex-wrap"} ${align === "center" ? "justify-center" : "justify-start"}`}>
      {chips.map((c) => (
        <button
          key={c.label}
          type="button"
          disabled={disabled}
          onClick={c.onClick}
          className="shrink-0 rounded-full border border-line bg-bg px-4 py-2 text-left text-sm text-muted transition-colors hover:border-ink hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}
