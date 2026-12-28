import type { ReactNode } from "react";
import Breadcrumb from "./Breadcrumb";

interface PageLayoutProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  breadcrumb?: { label: string; path?: string }[];
  children?: ReactNode;
}

export default function PageLayout({ title, subtitle, actions, breadcrumb, children }: PageLayoutProps) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <header className="flex flex-col gap-3">
        {breadcrumb && breadcrumb.length > 0 && <Breadcrumb items={breadcrumb} />}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="heading-h2">{title}</h1>
            {subtitle && <p className="mt-1 text-body text-base-content/70">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </header>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
