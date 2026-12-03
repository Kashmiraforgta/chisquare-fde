import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lead Triage",
  description: "B2B Lead Intake & Triage Pipeline",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
