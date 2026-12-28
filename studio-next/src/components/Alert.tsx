import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle, Info, XCircle } from "lucide-react";

type Tone = "info" | "success" | "warning" | "error";

const ICONS = { info: Info, success: CheckCircle, warning: AlertTriangle, error: XCircle } as const;
const TONES: Record<Tone, string> = {
  info: "border-info/50 bg-info/10",
  success: "border-success/50 bg-success/10",
  warning: "border-warning/50 bg-warning/10",
  error: "border-error/50 bg-error/10",
};

interface AlertProps {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  /** A button or link, for example "Reload" on a conflict banner. */
  action?: ReactNode;
}

/** An inline banner. Errors are announced at once, the rest politely. */
export default function Alert({ tone = "info", title, children, action }: AlertProps) {
  const Icon = ICONS[tone];
  return (
    <div
      role={tone === "error" || tone === "warning" ? "alert" : "status"}
      className={`flex flex-wrap items-start gap-3 rounded-lg border p-4 ${TONES[tone]}`}
    >
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.5} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className="text-body">{children}</div>}
      </div>
      {action}
    </div>
  );
}
