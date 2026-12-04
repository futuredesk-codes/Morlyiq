import LegalDocumentPage from "@/components/legal/LegalDocumentPage";
import { cancellationPolicy } from "@/components/legal/legalData";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Cancellation Policy",
  description: "This Cancellation Policy explains how customers can cancel their MORLYIQ subscriptions and what happens after cancellation.",
  path: "/cancellation-policy",
  keywords: ["MORLYIQ Cancellation Policy"],
});

export default function CancellationPolicyRoute() {
  return <LegalDocumentPage document={cancellationPolicy} icon="fileCheck" />;
}
