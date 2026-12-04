import "./globals.css";
import SiteChrome from "@/components/SiteChrome";
import { siteUrl } from "@/lib/metadata";

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "MorlyIQ | Dental Practice Intelligence",
    template: "%s | MorlyIQ",
  },
  description:
    "Verify dental coverage, build cleaner claims and review remittances across every clinic and role in one workspace.",
  applicationName: "MorlyIQ",
  authors: [{ name: "MorlyIQ" }],
  creator: "MorlyIQ",
  publisher: "MorlyIQ",
  category: "Dental practice software",
  icons: {
    icon: [{ url: "/Morlyiq_logo1.png", type: "image/png" }],
    shortcut: "/Morlyiq_logo1.png",
    apple: "/Morlyiq_logo1.png",
  },
  openGraph: {
    type: "website",
    siteName: "MorlyIQ",
    title: "MorlyIQ | Dental Practice Intelligence",
    description: "Dental practice intelligence for eligibility, claims and remittances across every clinic.",
    images: [{
      url: "/MORLYIQ%20Dental%20Intelligence%20Logo.jpg",
      width: 6516,
      height: 2172,
      alt: "MorlyIQ — Dental Practice Intelligence",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: "MorlyIQ | Dental Practice Intelligence",
    description: "Dental insurance verification and revenue cycle intelligence for modern practices.",
    images: ["/MORLYIQ%20Dental%20Intelligence%20Logo.jpg"],
  },
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  );
}
