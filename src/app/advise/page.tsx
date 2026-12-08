import type { Metadata } from "next";
import { AdviseFlow } from "@/components/advise-flow";

export const metadata: Metadata = { title: "Advise" };

export default function Page() {
  return <AdviseFlow />;
}
