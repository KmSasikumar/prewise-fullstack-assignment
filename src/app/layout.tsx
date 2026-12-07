import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Request Workflow — Prewise Digital Assignment",
  description:
    "Manage requests through a controlled Draft → Submitted → Approved / Rejected / Cancelled workflow with role-based permissions.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
