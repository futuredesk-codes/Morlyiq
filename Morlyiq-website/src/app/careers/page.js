import CareersPage from "@/components/careers/CareersPage";
import { createPageMetadata } from "@/lib/metadata";

// noIndex while the vacancies are placeholder data. Remove it (and add "/careers" to sitemap.js) when real roles are live.
export const metadata = createPageMetadata({
  title: "Careers",
  description:
    "Join MorlyIQ and help build dental insurance verification, claims and remittance software for modern practices.",
  path: "/careers",
  keywords: ["MorlyIQ careers", "dental software jobs", "healthcare software careers"],
  noIndex: true,
});

export default function Page() {
  return <CareersPage />;
}
