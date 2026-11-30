"use client";

export default function Select({
  label,
  error,
  helper,
  className = "",
  id,
  children,
  ...props
}) {
  const selectId = id || (label ? `select-${label.toLowerCase().replace(/\s+/g, "-")}` : undefined);

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={selectId} className="text-xs font-semibold text-muted">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`w-full rounded-xl border border-border bg-surface-2 px-4 py-3 text-sm text-text outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:opacity-50 ${error ? "border-red-500 focus:border-red-500 focus:ring-red-500/20" : ""}`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-xs text-red-500">{error}</p>}
      {!error && helper && <p className="text-xs text-muted">{helper}</p>}
    </div>
  );
}