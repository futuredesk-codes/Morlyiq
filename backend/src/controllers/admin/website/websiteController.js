import fs from "fs";
import path from "path";
import { WebsiteApplication } from "../../../models/website/WebsiteApplication.js";
import { WebsiteDemoRequest } from "../../../models/website/WebsiteDemoRequest.js";
import { WebsiteJob } from "../../../models/website/WebsiteJob.js";
import { WebsiteUser } from "../../../models/website/WebsiteUser.js";
import { resumeUploadDir } from "../../../middlewares/website/resumeUpload.js";
import { sendWebsiteDemoInvitation } from "../../../services/admin/emailService.js";

const clean = (value) => String(value || "").trim();
const list = (value) => clean(value).split(/\r?\n/).map(clean).filter(Boolean).slice(0, 20);
const idOf = (record) => String(record._id || record.id);
const csvDate = (value) => value ? new Date(value).toISOString() : "";
const csvCell = (value) => {
  let text = String(value ?? "");
  // Prevent spreadsheet apps from evaluating user-controlled values as formulas.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
};

export const exportWebsiteUsers = async (_req, res) => {
  const users = await WebsiteUser.find()
    .select("_id name email status createdAt updatedAt lastLoginAt passwordChangedAt")
    .sort({ createdAt: -1 })
    .lean();
  const rows = [
    ["User ID", "Name", "Email", "Status", "Signed up", "Last sign in", "Password changed", "Updated"],
    ...users.map((user) => [
      idOf(user),
      user.name,
      user.email,
      user.status,
      csvDate(user.createdAt),
      csvDate(user.lastLoginAt),
      csvDate(user.passwordChangedAt),
      csvDate(user.updatedAt),
    ]),
  ];
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="morlyiq-website-users-${new Date().toISOString().slice(0, 10)}.csv"`);
  return res.status(200).send(`\uFEFF${csv}`);
};

export const viewApplicationResume = async (req, res) => {
  const application = await WebsiteApplication.findById(req.params.id).select("resume resumeName");
  if (!application) {
    return res.status(404).json({ success: false, code: "NOT_FOUND", message: "Application not found" });
  }
  const storedName = clean(application.resume?.storedName);
  if (!storedName || path.basename(storedName) !== storedName) {
    return res.status(404).json({ success: false, code: "RESUME_NOT_FOUND", message: "This application has no stored resume PDF" });
  }
  const absolutePath = path.join(resumeUploadDir, storedName);
  if (!fs.existsSync(absolutePath)) {
    return res.status(404).json({ success: false, code: "RESUME_NOT_FOUND", message: "The stored resume PDF is unavailable" });
  }
  const originalName = clean(application.resume?.originalName || application.resumeName || "resume.pdf")
    .replace(/[\r\n"]/g, "_");
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="${originalName}"`);
  return res.sendFile(absolutePath);
};

export const getWebsiteOverview = async (_req, res) => {
  const [users, demos, jobs, applications, counts] = await Promise.all([
    WebsiteUser.find().select("name email status lastLoginAt createdAt").sort({ createdAt: -1 }).limit(250).lean(),
    WebsiteDemoRequest.find().sort({ createdAt: -1 }).limit(250).lean(),
    WebsiteJob.find().sort({ createdAt: -1 }).limit(250).lean(),
    WebsiteApplication.find().sort({ createdAt: -1 }).limit(250).lean(),
    Promise.all([
      WebsiteUser.countDocuments(),
      WebsiteUser.countDocuments({ lastLoginAt: { $ne: null } }),
      WebsiteDemoRequest.countDocuments({ status: "new" }),
      WebsiteApplication.countDocuments({ status: "new" }),
      WebsiteJob.countDocuments({ status: "published" }),
    ]),
  ]);

  return res.json({
    success: true,
    data: {
      summary: {
        websiteUsers: counts[0],
        signedInUsers: counts[1],
        newDemoRequests: counts[2],
        newApplications: counts[3],
        publishedJobs: counts[4],
      },
      users: users.map((item) => ({ id: idOf(item), ...item, _id: undefined })),
      demoRequests: demos.map((item) => ({ id: idOf(item), ...item, _id: undefined })),
      jobs: jobs.map((item) => ({ id: idOf(item), ...item, _id: undefined })),
      applications: applications.map((item) => ({ id: idOf(item), ...item, _id: undefined })),
    },
  });
};

export const scheduleWebsiteDemo = async (req, res) => {
  const contactAt = new Date(req.body.contactAt);
  const timeZone = clean(req.body.timeZone) || "UTC";
  const durationMinutes = Number(req.body.durationMinutes || 30);
  const note = clean(req.body.note);
  if (Number.isNaN(contactAt.getTime()) || contactAt.getTime() < Date.now() + 5 * 60_000) {
    return res.status(422).json({ success: false, code: "INVALID_SCHEDULE_TIME", message: "Choose a contact time at least 5 minutes in the future" });
  }
  if (contactAt.getTime() > Date.now() + 366 * 24 * 60 * 60_000) {
    return res.status(422).json({ success: false, code: "INVALID_SCHEDULE_TIME", message: "Choose a contact time within the next year" });
  }
  if (![15, 30, 45, 60, 90].includes(durationMinutes)) {
    return res.status(422).json({ success: false, code: "INVALID_DURATION", message: "Choose a valid demo duration" });
  }
  if (note.length > 1000) {
    return res.status(422).json({ success: false, code: "INVALID_NOTE", message: "The invitation note must be 1000 characters or fewer" });
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(contactAt);
  } catch {
    return res.status(422).json({ success: false, code: "INVALID_TIME_ZONE", message: "Choose a valid timezone" });
  }

  const demo = await WebsiteDemoRequest.findById(req.params.id);
  if (!demo) return res.status(404).json({ success: false, code: "NOT_FOUND", message: "Demo request not found" });
  if (demo.status === "closed") {
    return res.status(409).json({ success: false, code: "DEMO_REQUEST_CLOSED", message: "Reopen this demo request before scheduling it" });
  }

  const delivery = await sendWebsiteDemoInvitation({
    to: demo.email,
    name: demo.name,
    practiceName: demo.practice,
    contactAt,
    durationMinutes,
    timeZone,
    note,
    requestId: demo.id,
  });
  demo.schedule = {
    contactAt,
    durationMinutes,
    timeZone,
    note,
    invitedAt: delivery.sent ? new Date() : null,
    invitedBy: req.adminUser._id,
    emailStatus: delivery.sent ? "sent" : "failed",
    lastEmailError: delivery.sent ? "" : delivery.reason,
  };
  if (delivery.sent) demo.status = "scheduled";
  await demo.save();
  if (!delivery.sent) {
    return res.status(502).json({ success: false, code: "DEMO_INVITATION_EMAIL_FAILED", message: delivery.reason || "The demo invitation email could not be sent" });
  }
  const record = demo.toObject();
  return res.json({ success: true, message: "Demo invitation email sent", data: { record: { id: demo.id, ...record, _id: undefined } } });
};

export const createWebsiteJob = async (req, res) => {
  const data = {
    title: clean(req.body.title),
    department: clean(req.body.department),
    location: clean(req.body.location),
    type: clean(req.body.type),
    experience: clean(req.body.experience),
    summary: clean(req.body.summary),
    responsibilities: list(req.body.responsibilities),
    requirements: list(req.body.requirements),
    status: ["draft", "published"].includes(req.body.status) ? req.body.status : "draft",
    createdBy: req.adminUser._id,
  };
  if (!data.title || !data.department || !data.location || !data.type || !data.experience || !data.summary) {
    return res.status(422).json({ success: false, code: "VALIDATION_ERROR", message: "Complete all required job fields" });
  }
  if (data.status === "published") data.publishedAt = new Date();
  const job = await WebsiteJob.create(data);
  return res.status(201).json({ success: true, message: "Website job created", data: { job: { id: job.id, ...job.toObject(), _id: undefined } } });
};

export const updateWebsiteJobStatus = async (req, res) => {
  const status = clean(req.body.status);
  if (!["draft", "published", "closed"].includes(status)) {
    return res.status(422).json({ success: false, code: "VALIDATION_ERROR", message: "Choose a valid job status" });
  }
  const job = await WebsiteJob.findById(req.params.id);
  if (!job) return res.status(404).json({ success: false, code: "NOT_FOUND", message: "Website job not found" });
  job.status = status;
  if (status === "published" && !job.publishedAt) job.publishedAt = new Date();
  await job.save();
  return res.json({ success: true, message: "Website job updated", data: { job: { id: job.id, ...job.toObject(), _id: undefined } } });
};

export const updateWebsiteRecordStatus = async (req, res) => {
  const configs = {
    demos: { model: WebsiteDemoRequest, statuses: ["new", "contacted", "scheduled", "closed"] },
    applications: { model: WebsiteApplication, statuses: ["new", "reviewing", "shortlisted", "rejected", "hired"] },
  };
  const config = configs[req.params.type];
  const status = clean(req.body.status);
  if (!config || !config.statuses.includes(status)) {
    return res.status(422).json({ success: false, code: "VALIDATION_ERROR", message: "Choose a valid status" });
  }
  const record = await config.model.findByIdAndUpdate(req.params.id, { status }, { new: true });
  if (!record) return res.status(404).json({ success: false, code: "NOT_FOUND", message: "Website record not found" });
  return res.json({ success: true, message: "Website record updated", data: { record: { id: record.id, ...record.toObject(), _id: undefined } } });
};
