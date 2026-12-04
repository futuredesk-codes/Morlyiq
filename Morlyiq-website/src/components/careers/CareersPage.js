import CareersHero from "./CareersHero";
import CareersPerks from "./CareersPerks";
import OpenPositions from "./OpenPositions";

export default function CareersPage() {
  return (
    <main className="careers-page">
      <CareersHero />
      <CareersPerks />
      <OpenPositions />
    </main>
  );
}
