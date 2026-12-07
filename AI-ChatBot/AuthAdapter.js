// --------------------------------------------------
// AUTH ADAPTER — bridges to your existing auth.js
// --------------------------------------------------
// Your auth.js already stores { token, userId, name, phone } in Keychain
// (service "rapicon-auth") and exposes checkToken(), which validates the
// JWT's expiry and clears storage automatically if it's expired. The
// widget uses that directly via resolveAuth() below instead of keeping
// any auth state of its own.
//
// auth.js is bundled alongside this widget as a working copy of the file
// you shared. If your real file lives elsewhere in the project (it
// almost certainly does — e.g. `src/utils/auth.js`), point the import
// below at that real path and delete the bundled copy so there's only
// one source of truth for your Keychain entry:
//   import { checkToken } from "../../utils/auth";
import { checkToken } from "../utils/authStorage";

// Returns { token, userId, name, phone } or null (not logged in, or the
// stored JWT has expired — checkToken() already clears it in that case).
export async function resolveAuth() {
  return checkToken();
}