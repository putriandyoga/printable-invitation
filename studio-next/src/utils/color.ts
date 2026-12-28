export type DaisyColor =
  | "primary"
  | "secondary"
  | "accent"
  | "info"
  | "success"
  | "warning"
  | "error"
  | "neutral";

type Scheme = { iconColor: string; buttonBg: string; solidBg: string; bg: string; border: string };

export const colorSchemeMap: Record<DaisyColor, Scheme> = {
  primary: {
    bg: "bg-primary/10",
    border: "border-primary/50",
    iconColor: "text-primary",
    buttonBg: "border border-transparent bg-primary text-primary-content hover:bg-primary/90",
    solidBg: "bg-primary text-primary-content hover:bg-primary/90",
  },
  secondary: {
    bg: "bg-secondary/10",
    border: "border-secondary/50",
    iconColor: "text-secondary",
    buttonBg: "border border-base-300 bg-base-100 text-secondary hover:border-secondary hover:bg-secondary/10",
    solidBg: "bg-secondary text-secondary-content hover:bg-secondary/90",
  },
  accent: {
    bg: "bg-accent/10",
    border: "border-accent/50",
    iconColor: "text-accent",
    buttonBg: "border border-base-300 bg-base-100 text-accent hover:border-accent hover:bg-accent/10",
    solidBg: "bg-accent text-accent-content hover:bg-accent/90",
  },
  info: {
    bg: "bg-info/10",
    border: "border-info/50",
    iconColor: "text-info",
    buttonBg: "border border-base-300 bg-base-100 text-info hover:border-info hover:bg-info/10",
    solidBg: "bg-info text-info-content hover:bg-info/90",
  },
  success: {
    bg: "bg-success/10",
    border: "border-success/50",
    iconColor: "text-success",
    buttonBg: "border border-base-300 bg-base-100 text-success hover:border-success hover:bg-success/10",
    solidBg: "bg-success text-success-content hover:bg-success/90",
  },
  warning: {
    bg: "bg-warning/10",
    border: "border-warning/50",
    iconColor: "text-warning",
    buttonBg: "border border-base-300 bg-base-100 text-warning hover:border-warning hover:bg-warning/10",
    solidBg: "bg-warning text-warning-content hover:bg-warning/90",
  },
  error: {
    bg: "bg-error/10",
    border: "border-error/50",
    iconColor: "text-error",
    buttonBg: "border border-base-300 bg-base-100 text-error hover:border-error hover:bg-error/10",
    solidBg: "bg-error text-error-content hover:bg-error/90",
  },
  neutral: {
    bg: "bg-neutral/10",
    border: "border-base-300",
    iconColor: "text-neutral",
    buttonBg: "border border-base-300 bg-base-100 text-base-content hover:bg-base-200",
    solidBg: "border border-base-300 bg-base-100 text-base-content hover:bg-base-200",
  },
};

export const getColorScheme = (color: DaisyColor): Scheme =>
  colorSchemeMap[color] ?? colorSchemeMap.primary;
export const getButtonColorClass = (color: DaisyColor) => getColorScheme(color).buttonBg;
export const getIconColorClass = (color: DaisyColor) => getColorScheme(color).iconColor;
