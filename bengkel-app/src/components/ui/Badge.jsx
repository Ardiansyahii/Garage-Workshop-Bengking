const VARIANTS = {
  default: "bg-surface-2 text-text border border-border",
  success: "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30",
  warning: "bg-amber-500/10 text-amber-600 border border-amber-500/30",
  danger: "bg-red-500/10 text-red-600 border border-red-500/30",
  info: "bg-blue-500/10 text-blue-600 border border-blue-500/30",
};

// Status booking → variant
const STATUS_MAP = {
  Menunggu: "warning",
  Diproses: "info",
  Selesai: "success",
  Batal: "danger",
};

export default function Badge({ variant = "default", status, className = "", children, ...props }) {
  const resolved = status ? STATUS_MAP[status] ?? "default" : variant;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider ${VARIANTS[resolved] ?? VARIANTS.default} ${className}`}
      {...props}
    >
      {children ?? status}
    </span>
  );
}