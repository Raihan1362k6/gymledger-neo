import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/sora";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "GymLedger Neo: run the gym, not the spreadsheet",
  description:
    "Members, fees, receipts, PT, payroll and attendance in one fast app, with WhatsApp reminders built in.",
};

export const viewport: Viewport = {
  themeColor: "#04070a",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
