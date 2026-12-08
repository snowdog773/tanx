import type { Metadata } from "next";
import "./style.css";

export const metadata: Metadata = {
  title: "Tanx — Multiplayer Tank Game",
  description: "Jump into a public tank match and play in your browser.",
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
