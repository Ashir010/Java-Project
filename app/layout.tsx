import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Internship Portal",
  description: "Manage internship opportunities, applications, weekly updates, and documents.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
