interface KpiCardProps {
  label: string;
  value: string | number;
  detail?: string;
  accent?: boolean;
}

export function KpiCard({ label, value, detail, accent = false }: KpiCardProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between min-h-[104px]">
      <span className="text-xs font-medium text-slate-500 truncate">{label}</span>
      <div className="mt-2">
        <div
          className={`text-2xl font-bold tracking-tight tabular-nums font-display ${
            accent ? 'text-[#E23744]' : 'text-slate-900'
          }`}
        >
          {value}
        </div>
        {detail && <p className="text-xs text-slate-500 mt-1 truncate tabular-nums">{detail}</p>}
      </div>
    </div>
  );
}
