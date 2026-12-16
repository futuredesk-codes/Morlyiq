import SignUpPage from "@/components/sign-up/SignUpPage";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Sign Up",
  description: "Request a secure MorlyIQ practice account invitation.",
  path: "/sign-up",
  noIndex: true,
});

export default function Page() { return <SignUpPage/>; }
