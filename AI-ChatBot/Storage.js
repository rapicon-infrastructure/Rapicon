// --------------------------------------------------
// STORAGE HELPERS
// --------------------------------------------------
// This module only owns the chat session id and the two pending-action
// flags, each under its own small Keychain service. Auth is NOT handled
// here — see authAdapter.js, which reads token/userId/name/phone straight
// from your existing auth module instead of duplicating that state.

import * as Keychain from "react-native-keychain";
import {
  SESSION_STORAGE_KEY,
  PENDING_DOWNLOAD_KEY,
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

// ---- Pending download (user tapped Download while logged out) ----

export async function savePendingDownload(type) {
  await safeSet(PENDING_DOWNLOAD_KEY, type);
}

export async function takePendingDownload() {
  const type = await safeGet(PENDING_DOWNLOAD_KEY);
  await safeRemove(PENDING_DOWNLOAD_KEY);
  return type;
}

// ---- Pending upload (auto-upload failed, most likely logged out) ----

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