import LegalDocumentPage from "@/components/legal/LegalDocumentPage";
import { privacyPolicy } from "@/components/legal/legalData";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Privacy Policy",
  description: "This Privacy Policy explains how we collect, use, store, disclose and protect personal information when you visit our website, register for an account, subscribe to our services or communicate with us.",
  path: "/privacy-policy",
  keywords: ["MORLYIQ Privacy Policy"],
});

export default function PrivacyRoute() {
  return <LegalDocumentPage document={privacyPolicy} icon="shieldCheck" />;
}
