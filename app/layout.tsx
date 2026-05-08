import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Job Answer AI",
  description:
    "AI-assisted answers for job application questions — paste your résumé, the JD, and the question, get a tailored draft.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-bg text-fg">
        <header className="sticky top-0 z-10 border-b border-border bg-bg/80 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-6">
            <Link
              href="/"
              className="flex items-center gap-2 text-base font-semibold tracking-tight"
            >
              <span className="text-accent">●</span>
              <span>Job Answer AI</span>
            </Link>
            <nav className="flex items-center gap-1 text-sm">
              <Link
                href="/"
                className="rounded-md px-3 py-1.5 text-fg-muted transition hover:bg-bg-elev hover:text-fg"
              >
                Companies
              </Link>
              <Link
                href="/resumes"
                className="rounded-md px-3 py-1.5 text-fg-muted transition hover:bg-bg-elev hover:text-fg"
              >
                Resumes
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
