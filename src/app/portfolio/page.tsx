import type { Metadata } from "next";
import { PortfolioDesk } from "@/components/portfolio-desk";

export const metadata: Metadata = { title: "Your funds" };

export default function Page() {
  return <PortfolioDesk />;
}
