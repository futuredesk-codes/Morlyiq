"use client";

import { useCallback, useEffect, useState } from "react";
import PricingHero from "./PricingHero";
import PricingPlansSection from "./PricingPlansSection";
import PricingBenefits from "./PricingBenefits";
import DemoSection from "@/components/home/DemoSection";
import { fetchPublicPlans } from "@/lib/websiteContent";
import PlanCheckoutModal from "./PlanCheckoutModal";

export default function PricingPage() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedPlan, setSelectedPlan] = useState(null);

  const loadPlans = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchPublicPlans();
      setPlans(data.plans || []);
    } catch (requestError) {
      setPlans([]);
      setError(requestError.message || "Plans could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchPublicPlans()
      .then((data) => {
        if (active) setPlans(data.plans || []);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Plans could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="pricing-page">
      <PricingHero plans={plans} loading={loading} />
      <PricingPlansSection plans={plans} loading={loading} error={error} onRetry={loadPlans} onChoose={setSelectedPlan} />
      <PricingBenefits />
      <DemoSection />
      {selectedPlan && <PlanCheckoutModal plan={selectedPlan} onClose={() => setSelectedPlan(null)} />}
    </main>
  );
}
