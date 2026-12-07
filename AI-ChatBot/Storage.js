// --------------------------------------------------
// STORAGE HELPERS
// --------------------------------------------------

import * as Keychain from "react-native-keychain";
import {
  SESSION_STORAGE_KEY,
  PENDING_UPLOAD_KEY,
} from "./config";

async function safeGet(service) {
  try {
    const credentials = await Keychain.getGenericPassword({ service });
    // getGenericPassword resolves to `false` (not null/undefined) when
    // nothing is stored for that service — normalize that to null.
    if (!credentials) return null;
    return credentials.password;
  } catch (error) {
    console.warn("RAPICON: keychain read failed", service, error);
    return null;
  }
}

async function safeSet(service, value) {
  try {
    await Keychain.setGenericPassword(service, String(value), { service });
  } catch (error) {
    console.warn("RAPICON: keychain write failed", service, error);
  }
}

async function safeRemove(service) {
  try {
    await Keychain.resetGenericPassword({ service });
  } catch (error) {
    console.warn("RAPICON: keychain remove failed", service, error);
  }
}

// ---- Chat session id ----

export async function getSessionId() {
  return safeGet(SESSION_STORAGE_KEY);
}

export async function saveSessionId(id) {
  if (!id) return;
  await safeSet(SESSION_STORAGE_KEY, id);
}

export async function clearSessionId() {
  await safeRemove(SESSION_STORAGE_KEY);
}

export async function savePendingUpload(type) {
  await safeSet(PENDING_UPLOAD_KEY, type);
}

export async function takePendingUpload() {
  const type = await safeGet(PENDING_UPLOAD_KEY);
  await safeRemove(PENDING_UPLOAD_KEY);
  return type;
}

export async function clearPendingUpload() {
  await safeRemove(PENDING_UPLOAD_KEY);
}

// ---- Logout: wipe this user's chat data from the device ----

export async function clearChatStorage() {
  await Promise.all([
    safeRemove(SESSION_STORAGE_KEY),
    safeRemove(PENDING_UPLOAD_KEY),
    safeRemove("rapicon_pending_download"), // ← old PENDING_DOWNLOAD_KEY value, remove later
  ]);
}