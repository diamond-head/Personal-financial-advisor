import type { Metadata } from "next";
import { TaxDesk } from "@/components/tax-desk";

export const metadata: Metadata = { title: "Tax" };

export default function Page() {
  return <TaxDesk />;
}
