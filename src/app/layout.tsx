import type { Metadata } from "next";
import { Fraunces, Source_Sans_3 } from "next/font/google";
import { FinanceProvider } from "@/components/finance-provider";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import "./globals.css";

const sourceSans = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-source",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Lekha — personal financial planning",
    template: "%s · Lekha",
  },
  description:
    "A calmer way to look at household money in India. Educational only. Not a SEBI adviser.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${sourceSans.variable} ${fraunces.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <FinanceProvider>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </FinanceProvider>
      </body>
    </html>
  );
}
