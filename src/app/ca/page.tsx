import type { Metadata } from "next";
import { CaDesk } from "@/components/ca-desk";

export const metadata: Metadata = { title: "CA" };

export default function Page() {
  return <CaDesk />;
}
