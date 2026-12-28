import { type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { type DaisyColor, getIconColorClass } from "@/utils/color";

type FormSectionProps = {
  title: string;
  /** One line under the title that says what the section is for. */
  description?: string;
  icon?: LucideIcon;
  children: ReactNode;
  className?: string;
  color?: DaisyColor;
  stickyHeader?: boolean;
};

const FormSection = ({ title, description, icon: Icon, children, className = "", color = "primary", stickyHeader = false }: FormSectionProps) => (
  <section className={`min-w-0 overflow-visible ${className}`}>
    <div className={["border-b border-base-300 bg-base-100 pb-3", stickyHeader && "sticky top-0 z-20"].filter(Boolean).join(" ")}>
      <div className="flex items-center gap-2">
        {Icon && <Icon size={18} strokeWidth={1.75} className={getIconColorClass(color)} />}
        <h2 className="text-base font-medium text-base-content">{title}</h2>
      </div>
      {description && <p className="mt-1 text-xs text-base-content/70">{description}</p>}
    </div>
    <div className="space-y-5 pt-5">{children}</div>
  </section>
);

export default FormSection;
