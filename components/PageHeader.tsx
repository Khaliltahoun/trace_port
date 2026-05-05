import Link from 'next/link';

type Crumb = { label: string; href?: string };

export function PageHeader({
  num,
  eyebrow,
  title,
  description,
  crumbs,
  actions,
}: {
  num?: string;
  eyebrow?: string;
  title: string;
  italic?: string; // kept for backward compat, ignored
  description?: string;
  crumbs?: Crumb[];
  actions?: React.ReactNode;
}) {
  return (
    <div className="px-8 pt-6 pb-5 hairline border-b bg-white">
      {crumbs && (
        <nav className="mb-2.5 flex items-center gap-1.5 text-[11.5px] text-bone-500">
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-1.5">
              {c.href ? (
                <Link href={c.href} className="hover:text-ocp-700">{c.label}</Link>
              ) : (
                <span>{c.label}</span>
              )}
              {i < crumbs.length - 1 && <span className="text-bone-300">/</span>}
            </span>
          ))}
        </nav>
      )}
      <div className="flex items-center gap-6 flex-wrap">
        <div className="min-w-0 flex-1">
          {eyebrow && (
            <div className="eyebrow eyebrow-ocp mb-1">
              {num && <span className="tabular mr-2 text-bone-400">{num}</span>}
              <span>{eyebrow}</span>
            </div>
          )}
          <h1 className="font-bold text-[28px] leading-tight tracking-tight">{title}</h1>
          {description && (
            <p className="mt-1.5 max-w-3xl text-[13.5px] text-bone-600">{description}</p>
          )}
        </div>
        {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
      </div>
    </div>
  );
}
