import { api } from "./http.js";

export const fetchSubscriptionApi = () => api("/billing/subscription");
