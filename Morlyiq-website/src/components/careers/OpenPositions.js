"use client";

import { useCallback, useMemo, useState } from "react";
import LucideIcon from "@/components/LucideIcon";
import ApplyModal from "./ApplyModal";

export default function OpenPositions({ jobs, loading, error, onRetry }) {
  const [filter, setFilter] = useState("All");
  const [expandedId, setExpandedId] = useState(null);
  // undefined = closed, null = general application, object = specific job
  const [applying, setApplying] = useState(undefined);
  const closeModal = useCallback(() => setApplying(undefined), []);

  const availableDepartments = useMemo(
    () => ["All", ...new Set(jobs.map((job) => job.department))],
    [jobs]
  );
  const activeFilter = availableDepartments.includes(filter) ? filter : "All";
  const visibleJobs = activeFilter === "All" ? jobs : jobs.filter((job) => job.department === activeFilter);

  return (
    <section className="careers-openings" id="open-roles">
      <div className="section-inner">
        <div className="how-heading">
          <div>
            <span className="kicker">OPEN ROLES</span>
            <h2>Find the role that fits you.</h2>
          </div>
          <p>Pick a team, read the details and apply in a couple of minutes. We review every application.</p>
        </div>

        {!loading && !error && jobs.length > 0 && (
          <>
            <div className="careers-filters" role="group" aria-label="Filter roles by team">
              {availableDepartments.map((name) => (
                <button type="button" key={name} aria-pressed={activeFilter === name} onClick={() => { setFilter(name); setExpandedId(null); }}>{name}</button>
              ))}
            </div>
            <p className="careers-count" aria-live="polite">{visibleJobs.length} {visibleJobs.length === 1 ? "open role" : "open roles"}</p>
          </>
        )}

        {loading && (
          <div className="careers-jobs-loading" role="status" aria-label="Loading open roles">
            <span className="careers-skeleton careers-skeleton-count" aria-hidden="true" />
            <article className="job-card job-card-skeleton" aria-hidden="true">
              <div className="job-main">
                <div className="job-skeleton-head">
                  <span className="careers-skeleton job-skeleton-department" />
                  <span className="careers-skeleton job-skeleton-posted" />
                </div>
                <span className="careers-skeleton job-skeleton-title" />
                <span className="careers-skeleton job-skeleton-summary" />
                <div className="job-skeleton-meta">
                  <span className="careers-skeleton" />
                  <span className="careers-skeleton" />
                  <span className="careers-skeleton" />
                </div>
              </div>
              <div className="job-actions job-skeleton-actions">
                <span className="careers-skeleton" />
                <span className="careers-skeleton" />
              </div>
            </article>
          </div>
        )}

        {!loading && error && (
          <div className="careers-jobs-state careers-jobs-error" role="alert">
            <span className="careers-state-icon"><LucideIcon name="alert" size={22} /></span>
            <h3>Open roles could not be loaded</h3>
            <p>{error}</p>
            <button type="button" className="button button-secondary button-small" onClick={onRetry}>Try again</button>
          </div>
        )}

        {!loading && !error && jobs.length === 0 && (
          <div className="careers-jobs-state" role="status">
            <span className="careers-state-icon"><LucideIcon name="briefcase" size={22} /></span>
            <h3>No open roles right now</h3>
            <p>New published openings will appear here. You can still send us a general application.</p>
          </div>
        )}

        {!loading && !error && jobs.length > 0 && (
          <div className="job-list">
            {visibleJobs.map((job) => {
              const expanded = expandedId === job.id;
              return (
                <article className="job-card" key={job.id}>
                  <div className="job-main">
                    <div className="job-head"><span className="job-dept">{job.department}</span><span className="job-posted">Posted {job.posted}</span></div>
                    <h3>{job.title}</h3>
                    <p>{job.summary}</p>
                    <ul className="job-meta">
                      <li><LucideIcon name="building" size={16} />{job.location}</li>
                      <li><LucideIcon name="clock" size={16} />{job.type}</li>
                      <li><LucideIcon name="user" size={16} />{job.experience}</li>
                    </ul>
                  </div>
                  <div className="job-actions">
                    <button type="button" className="button button-primary button-small" onClick={() => setApplying(job)}>Apply now <LucideIcon name="arrowRight" size={16} /></button>
                    <button type="button" className="job-toggle" aria-expanded={expanded} aria-controls={`${job.id}-details`} onClick={() => setExpandedId(expanded ? null : job.id)}>
                      {expanded ? "Hide details" : "View details"} <LucideIcon name="chevronDown" size={16} />
                    </button>
                  </div>
                  {expanded && (
                    <div className="job-details" id={`${job.id}-details`}>
                      <div><h4>What you&apos;ll do</h4><ul>{job.responsibilities.map((item) => <li key={item}>{item}</li>)}</ul></div>
                      <div><h4>What we&apos;re looking for</h4><ul>{job.requirements.map((item) => <li key={item}>{item}</li>)}</ul></div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        <div className="careers-general">
          <div>
            <h3>Don&apos;t see the right role?</h3>
            <p>Send us a general application and tell us how you could help. We&apos;ll keep it on file for future openings.</p>
          </div>
          <button type="button" className="button button-white" onClick={() => setApplying(null)}>General application <LucideIcon name="arrowRight" size={16} /></button>
        </div>
      </div>

      {applying !== undefined && <ApplyModal job={applying} onClose={closeModal} />}
    </section>
  );
}
