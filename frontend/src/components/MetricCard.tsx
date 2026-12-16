
type MetricCardProps = {
  title: string;
  value: string;
  description: string;
};

export default function MetricCard({
  title,
  value,
  description,
}: MetricCardProps) {
  return (
    <div className="group rounded-xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-blue-500/40 hover:bg-zinc-900 hover:shadow-lg hover:shadow-blue-950/20">
      <p className="text-sm font-medium text-zinc-400">
        {title}
      </p>

      <p className="mt-3 text-3xl font-bold tracking-tight text-white">
        {value}
      </p>

      <p className="mt-2 text-xs leading-relaxed text-zinc-500">
        {description}
      </p>
    </div>
  );
}
