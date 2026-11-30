"use client";

export default function Input({
  label,
  error,
  helper,
  icon: Icon,
  right,
  className = "",
  inputClassName = "",
  id,
  ...props
}) {
  const inputId = id || (label ? `input-${label.toLowerCase().replace(/\s+/g, "-")}` : undefined);

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={inputId} className="text-xs font-semibold text-muted">
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        )}
        <input
          id={inputId}
          className={`w-full rounded-xl border border-border bg-surface-2 px-4 py-3 text-sm text-text outline-none transition placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:opacity-50 ${Icon ? "pl-10" : ""} ${right ? "pr-11" : ""} ${error ? "border-red-500 focus:border-red-500 focus:ring-red-500/20" : ""} ${inputClassName}`}
          {...props}
        />
        {right && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            {right}
          </div>
        )}
      </div>
      {error && <p className="text-xs text-red-500">{error}</p>}
      {!error && helper && <p className="text-xs text-muted">{helper}</p>}
    </div>
  );
}