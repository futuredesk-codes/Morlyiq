import { recordFailedAuthorizationSafely } from "../services/admin/auditService.js";

export const auditFailedAuthorizationResponses = (req, res, next) => {
  const sendJson = res.json.bind(res);
  let recorded = false;

  res.json = (payload) => {
    if (!recorded && res.statusCode === 403) {
      recorded = true;
      void recordFailedAuthorizationSafely({ req, payload });
    }
    return sendJson(payload);
  };

  next();
};
