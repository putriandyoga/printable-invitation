import type { Metadata } from "next";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Print studio",
  description: "Wedding stationery studio",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="studio">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
