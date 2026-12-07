// --------------------------------------------------
// CONFIG
// --------------------------------------------------
// React Native has no concept of a "relative" API call against the page
// that's currently open (there is no page). Set your real backend origin
// here — the same one the widget.js version was hitting via "/api/...".

export const API_BASE_URL = "https://rapiconinfra.com";

export const API_URL = `${API_BASE_URL}/api/chat/chatbot`;
export const SESSION_URL = `${API_BASE_URL}/api/chat/session`;
export const UPLOAD_URL = `${API_BASE_URL}/api/ai/design`;

// Keychain "service" names for the two things this widget itself owns —
// the session id and the pending-action flags. Auth is deliberately NOT
// listed here: it's read from your own auth.js (service "rapicon-auth"),
// see storage.js.

export const SESSION_STORAGE_KEY = "rapicon_ai_session_id";
export const PENDING_DOWNLOAD_KEY = "rapicon_pending_download";
export const PENDING_UPLOAD_KEY = "rapicon_pending_upload";

export const GREETING_MESSAGE =
  "Hey! I'm your AI Architect — ready to turn your plot into a plan.";

export const DEFAULT_PLACEHOLDER =
  "Describe your architecture requirements.. plot size 30X40 3bhk 3 floors and 1 parking.";

export const UPDATE_PLACEHOLDER = "What would you like to change?";

export const PLAN_STATUS_STEPS = [
  "Understanding your requirements...",
  "Planning the spaces...",
  "Sketching your floor plan...",
  "Generating your plan...",
  "Finalizing your design...",
];

export const ATTACHMENT_STATUS_STEPS = [
  "Reading your attachment...",
  "Understanding the site and requirements...",
  "Preparing your architectural plan...",
  "Generating your plan...",
  "Finalizing your design...",
];

export const BOQ_STATUS_STEPS = [
  "Understanding your project details...",
  "Preparing quantities...",
  "Calculating the preliminary BOQ...",
  "Creating your BOQ PDF...",
  "Finalizing the document...",
];

export const OUTPUT_OPTIONS = [
  { type: "elevation", label: "Generate Elevation", icon: "🏠" },
  { type: "working_drawings", label: "All Working Drawings", icon: "📐" },
  { type: "boq", label: "Generate BOQ", icon: "📋" },
];