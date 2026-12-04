import { permanentRedirect } from "next/navigation";

export default function TermsRedirectRoute() {
  permanentRedirect("/terms-and-conditions");
}
