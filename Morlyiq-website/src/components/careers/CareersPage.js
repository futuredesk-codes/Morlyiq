"use client";

import { useCallback, useEffect, useState } from "react";
import CareersHero from "./CareersHero";
import CareersPerks from "./CareersPerks";
import OpenPositions from "./OpenPositions";
import { fetchPublishedJobs } from "@/lib/websiteContent";

const postedLabel = (value) => {
  if (!value) return "Recently";
  const days = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86400000));
  if (days === 0) return "today";
  if (days === 1) return "1 day ago";
  if (days < 7) return `${days} days ago`;
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

export default function CareersPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { jobs: publishedJobs = [] } = await fetchPublishedJobs();
      setJobs(publishedJobs.map((job) => ({ ...job, posted: postedLabel(job.postedAt) })));
    } catch (loadError) {
      setJobs([]);
      setError(loadError.message || "Open roles could not be loaded right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchPublishedJobs()
      .then(({ jobs: publishedJobs = [] }) => {
        if (active) setJobs(publishedJobs.map((job) => ({ ...job, posted: postedLabel(job.postedAt) })));
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Open roles could not be loaded right now.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <main className="careers-page">
      <CareersHero jobs={jobs} loading={loading} />
      <CareersPerks />
      <OpenPositions jobs={jobs} loading={loading} error={error} onRetry={loadJobs} />
    </main>
  );
}
