export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E6EAF0] bg-white px-6 py-12 text-center">
      {Icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-[#667085]">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-[#172B4D]">{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-sm leading-relaxed text-[#667085]">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
