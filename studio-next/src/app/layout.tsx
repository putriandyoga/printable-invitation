import type { Metadata } from "next";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Print studio",
  description: "Wedding stationery studio",
};

// globals.css (Tailwind and daisyUI) is imported by the studio layout, not here, so the bare
// print route (/print) inherits none of the app styles.
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="studio">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
