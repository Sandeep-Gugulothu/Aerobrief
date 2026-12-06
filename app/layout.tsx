import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AeroBrief — Connected Financial Memory",
  description:
    "Connected financial memory for an AI-powered financial advisor, powered by Relate by Neo4j.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
