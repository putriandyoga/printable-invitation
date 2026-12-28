import type { HTMLAttributes, ReactNode } from "react";

type CardProps = { children: ReactNode; className?: string } & HTMLAttributes<HTMLDivElement>;

const Card = ({ children, className = "", ...props }: CardProps) => (
  <div className={`rounded-xl border border-base-300 bg-base-100 p-6 ${className}`} {...props}>
    {children}
  </div>
);

export default Card;
