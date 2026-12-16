import CareersPage from "@/components/careers/CareersPage";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Careers",
  description:
    "Join MorlyIQ and help build dental insurance verification, claims and remittance software for modern practices.",
  path: "/careers",
  keywords: ["MorlyIQ careers", "dental software jobs", "healthcare software careers"],
});

export default function Page() {
  return <CareersPage />;
}
