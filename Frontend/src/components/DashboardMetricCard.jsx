/**
 * Reusable KPI card displaying a single database-backed metric on the Dashboard.
 */
export function DashboardMetricCard({
  label,
  value,
  subtitle,
  icon: IconComponent,
  tone = 'emerald',
}) {
  const toneStyles = {
    emerald: 'bg-[#D1FAE5] text-[#064E3B]',
    neutral: 'bg-[#F8F7F2] text-[#047857]',
    warning: 'bg-amber-50 text-[#D97706]',
    danger: 'bg-red-50 text-[#DC2626]',
  };

  return (
    <div className="group bg-white rounded-xl border border-[#E5E7EB] shadow-sm hover:shadow-md hover:border-[#047857]/35 transition-all duration-200 p-5 flex items-start justify-between gap-4 animate-card-enter">
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-wider text-[#374151]">{label}</p>
        <p className="text-2xl font-bold text-[#111827] mt-1.5 truncate">{value}</p>
        {subtitle && <p className="text-xs font-semibold text-[#374151] mt-1 truncate">{subtitle}</p>}
      </div>
      {IconComponent && (
        <div
          className={`p-2.5 rounded-xl shrink-0 transition-transform duration-200 group-hover:scale-105 ${toneStyles[tone] || toneStyles.emerald}`}
        >
          <IconComponent className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}
