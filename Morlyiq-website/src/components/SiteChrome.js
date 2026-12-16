"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Header from "./Header";
import Footer from "./Footer";
import MotionEffects from "./MotionEffects";

const standaloneRoutes = ["/sign-in", "/sign-up"];

export default function SiteChrome({ children }) {
  const pathname = usePathname();
  const [motionReady, setMotionReady] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMotionReady(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  if (standaloneRoutes.includes(pathname)) {
    return <>{children}{motionReady && <MotionEffects />}</>;
  }

  return <><Header />{children}<Footer />{motionReady && <MotionEffects />}</>;
}
