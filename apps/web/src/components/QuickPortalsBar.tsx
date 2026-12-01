import { Compass, ExternalLink } from "lucide-react";

interface QuickPortalsBarProps {
  searchQuery: string;
}

export function QuickPortalsBar({ searchQuery }: QuickPortalsBarProps) {
  const effectiveKeywords =
    searchQuery.trim() || "Full Stack Developer React TypeScript Node.js";
  const encodedKeywords = encodeURIComponent(effectiveKeywords);

  const portals = [
    {
      name: "LinkedIn (Past 24h, India)",
      href: `https://www.linkedin.com/jobs/search/?keywords=${encodedKeywords}&location=India&f_TPR=r86400&sortBy=DD`,
      accent:
        "border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50",
    },
    {
      name: "Naukri (India)",
      href: "https://www.naukri.com/react-node-full-stack-developer-jobs?jobAge=30",
      accent:
        "border-cyan-200 bg-cyan-50/70 text-cyan-700 hover:bg-cyan-100/80 dark:border-cyan-800/60 dark:bg-cyan-950/40 dark:text-cyan-300 dark:hover:bg-cyan-900/50",
    },
    {
      name: "Instahyre",
      href: "https://www.instahyre.com/search-jobs/?skills=React%2CNode.js%2CTypeScript&experience=2",
      accent:
        "border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100/80 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50",
    },
    {
      name: "Wellfound",
      href: "https://wellfound.com/role/r/full-stack-engineer",
      accent:
        "border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200/80 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700",
    },
    {
      name: "Cutshort",
      href: "https://cutshort.io/jobs/full-stack-developer-jobs",
      accent:
        "border-indigo-200 bg-indigo-50/70 text-indigo-700 hover:bg-indigo-100/80 dark:border-indigo-800/60 dark:bg-indigo-950/40 dark:text-indigo-300 dark:hover:bg-indigo-900/50",
    },
  ];

  return (
    <section className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
        <Compass className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
        <span>Quick External Portals</span>
        <span className="hidden text-[11px] font-normal text-slate-400 sm:inline">
          (login-walled / pre-filtered newest)
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {portals.map((portal) => (
          <a
            key={portal.name}
            href={portal.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${portal.accent}`}
          >
            {portal.name}
            <ExternalLink className="h-3 w-3 opacity-80" />
          </a>
        ))}
      </div>
    </section>
  );
}
