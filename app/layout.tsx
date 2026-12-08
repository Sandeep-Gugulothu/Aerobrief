import type { Metadata } from "next";
import localFont from "next/font/local";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/features/theme/theme-provider";
import "./globals.css";

const manrope = localFont({
  src: "../public/fonts/Manrope-Variable.woff2",
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "AeroBrief — Connected Financial Memory",
  description:
    "Connected financial memory for Aerovest's AI financial advisor, powered by Relate by Neo4j.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${manrope.variable} antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
