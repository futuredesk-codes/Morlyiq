import LegalDocumentPage from "@/components/legal/LegalDocumentPage";
import { refundPolicy } from "@/components/legal/legalData";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Refund Policy",
  description: "This Refund Policy explains the conditions under which customers may request refunds for MORLYIQ subscriptions and related services.",
  path: "/refund-policy",
  keywords: ["MORLYIQ Refund Policy"],
});

export default function RefundPolicyRoute() {
  return <LegalDocumentPage document={refundPolicy} icon="refresh" />;
}
