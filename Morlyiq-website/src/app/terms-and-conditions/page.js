import LegalDocumentPage from "@/components/legal/LegalDocumentPage";
import { termsAndConditions } from "@/components/legal/legalData";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Terms and Conditions",
  description: "These Terms and Conditions govern access to and use of the MORLYIQ website, software and related services.",
  path: "/terms-and-conditions",
  keywords: ["MORLYIQ Terms and Conditions"],
});

export default function TermsRoute() {
  return <LegalDocumentPage document={termsAndConditions} icon="file" />;
}
