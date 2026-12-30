import type { Metadata } from "next";
import { Analyzer } from "@/components/analysis/analyzer";

export const metadata: Metadata = {
  title: "Analyze a file",
  description: "Open a Packet Tracer .pkt or .pka file, or try a sample network, and see its misconfigurations ranked with evidence and fixes. Your file stays in your browser.",
  alternates: { canonical: "/analyze" },
};

export default function Page() {
  return <Analyzer />;
}
