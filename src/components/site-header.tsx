"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/advise", label: "Advise" },
  { href: "/ca", label: "CA" },
  { href: "/calculators", label: "Calculators" },
  { href: "/tax", label: "Tax" },
  { href: "/goals", label: "Goals" },
  { href: "/portfolio", label: "Funds" },
];

function NavLinks({ className }: { className?: string }) {
  const pathname = usePathname();
  return (
    <nav className={className} aria-label="Primary">
      {LINKS.map((link) => {
        const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
              className={cn(
              "text-sm underline-offset-4",
              active ? "font-medium text-foreground underline" : "text-muted-foreground hover:text-foreground",
            )}
            aria-current={active ? "page" : undefined}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function SiteHeader() {
  return (
    <header className="z-40 bg-background/95 backdrop-blur-md sm:sticky sm:top-0">
      <div className="mx-auto w-full max-w-2xl px-5 py-4">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="font-heading text-2xl leading-none text-foreground">
            Lekha
          </Link>
          <NavLinks className="hidden flex-wrap justify-end gap-x-4 gap-y-1 sm:flex" />
        </div>
        <NavLinks className="mt-4 grid grid-cols-3 gap-x-3 gap-y-2 sm:hidden" />
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto">
      <p className="mx-auto w-full max-w-2xl px-5 py-8 text-sm text-muted-foreground">
        Educational only. Not a SEBI adviser, and not a promise of returns.{" "}
        <Link href="/learn" className="underline underline-offset-4">
          How this works
        </Link>
      </p>
    </footer>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-2xl px-5 py-8 sm:py-16">{children}</div>;
}
