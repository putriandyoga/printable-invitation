import Link from "next/link";

interface BreadcrumbItem {
  label: string;
  path?: string;
}

export default function Breadcrumb({ items, className = "" }: { items: BreadcrumbItem[]; className?: string }) {
  return (
    <nav className={`breadcrumbs m-0 overflow-x-auto p-0 text-sm whitespace-nowrap text-base-content ${className}`} aria-label="Breadcrumb">
      <ul>
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={index} className="shrink-0">
              {!isLast && item.path ? (
                <Link href={item.path}>{item.label}</Link>
              ) : (
                <span aria-current={isLast ? "page" : undefined} className="cursor-default font-medium">
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
