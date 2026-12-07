// --------------------------------------------------
// API
// --------------------------------------------------
// In RN, a FormData file part is { uri, name, type } — not a Blob like
// on web. For attachments picked on-device, the uri is already a local
// file:// (or content://, on some Android pickers) path. For
// server-generated base64 content we want to re-upload (auto-upload-on-
// generate, and retry-on-login), we first write it to a temp file with
// react-native-fs, then attach that uri the same way.

import RNFS from "react-native-fs";
import { API_URL, SESSION_URL, UPLOAD_URL } from "./config";

// message: string
// sessionId: string | null
// attachment: { uri, name, mimeType } | null   (from image/document picker)
// outputType: "elevation" | "working_drawings" | "boq" | null — sent as
// its own field alongside the free-text message, in case your backend
// can key off an explicit value instead of parsing the sentence. Purely
// additive: omit it (or have the backend ignore it) and nothing changes.
export async function sendChatMessage({ message, sessionId, attachment, outputType }) {
  const formData = new FormData();

  if (sessionId) {
    formData.append("session_id", sessionId);
  }

  formData.append("message", message || "");

  if (outputType) {
    formData.append("output_type", outputType);
  }

  if (attachment) {
    formData.append("file", {
      uri: attachment.uri,
      name: attachment.name || "attachment",
      type: attachment.mimeType || guessMimeType(attachment.name),
    });
  }

  const response = await fetch(API_URL, {
    method: "POST",
    body: formData,
    headers: { "Content-Type": "multipart/form-data" },
  });

  if (!response.ok) {
    let serverMessage = "The architectural service could not process your request.";
    try {
      const errorData = await response.json();
      if (errorData.message) {
        serverMessage = errorData.message;
      } else if (typeof errorData.detail === "string") {
        serverMessage = errorData.detail;
      } else {
        serverMessage = statusFallbackMessage(response.status);
      }
    } catch (_) {
      // non-JSON error body
      serverMessage = statusFallbackMessage(response.status);
    }
    throw new Error(serverMessage);
  }

  return response.json();
}

function statusFallbackMessage(status) {
  if (status === 400) {
    return "The request could not be processed. Please check your requirements and try again.";
  }
  if (status === 413) {
    return "The uploaded file is too large. Please upload a smaller file.";
  }
  if (status >= 500) {
    return "The architectural service encountered a processing problem. Please try again.";
  }
  return `The architectural service could not process your request (${status}).`;
}

export async function fetchSession(sessionId) {
  const response = await fetch(`${SESSION_URL}/${encodeURIComponent(sessionId)}`);
  if (!response.ok) {
    return null;
  }
  return response.json();
}

// Writes a base64 payload (image or pdf, no data: prefix needed) to the
// app's cache dir, so it can be attached to a FormData upload or opened
// with react-native-share. Returns a file:// uri (RNFS paths are bare
// filesystem paths — Image/Share/fetch all expect the file:// scheme).
export async function writeBase64ToCache(base64, fileName) {
  const path = `${RNFS.CachesDirectoryPath}/${fileName}`;
  const cleaned = stripDataUriPrefix(base64);
  await RNFS.writeFile(path, cleaned, "base64");
  return `file://${path}`;
}

// Every generated image/pdf MUST get its own unique file name, never a
// fixed one. RN's <Image> component (and iOS/Android's native image
// loaders under it) caches by URI. If every floor plan / elevation /
// working-drawing write reused "ai-architecture-plan.png", each new
// generation would silently overwrite the previous one's bytes on disk
// at the identical path — so an older card's cached preview could show
// whatever the *latest* generation happened to be, and Download would
// share whatever's currently sitting at that shared path rather than
// that specific card's own image. A unique name per write is what
// makes each card's URI (and therefore its cache entry, and its
// on-disk content) actually belong to that card.
let fileCounter = 0;
function uniqueFileName(baseName) {
  const dot = baseName.lastIndexOf(".");
  const stem = dot === -1 ? baseName : baseName.slice(0, dot);
  const ext = dot === -1 ? "" : baseName.slice(dot);
  fileCounter += 1;
  return `${stem}-${Date.now()}-${fileCounter}${ext}`;
}

// Same as writeBase64ToCache, but never throws — returns
// { localUri } on success or { error: <user-facing message> } when the
// payload is empty or fails to decode/write, so the caller can show a
// message in the chat instead of crashing.
export async function safeWriteImageToCache(base64) {
  if (!base64 || !String(base64).trim()) {
    return {
      error:
        "The architectural image was generated, but the image data was empty. Please try generating it again.",
    };
  }
  try {
    const localUri = await writeBase64ToCache(base64, uniqueFileName("ai-architecture-plan.png"));
    return { localUri };
  } catch (error) {
    console.error("RAPICON: invalid generated image data", error);
    return {
      error:
        "The architectural image was generated, but the image data could not be displayed. Please try generating it again.",
    };
  }
}

export async function safeWritePdfToCache(base64) {
  if (!base64 || !String(base64).trim()) {
    return {
      error: "The BOQ was generated, but the PDF data was empty. Please try generating the BOQ again.",
    };
  }
  try {
    const localUri = await writeBase64ToCache(base64, uniqueFileName("rapicon-preliminary-boq.pdf"));
    return { localUri };
  } catch (error) {
    console.error("RAPICON: invalid boq pdf data", error);
    return {
      error:
        "The BOQ was generated, but the PDF data could not be displayed. Please try generating the BOQ again.",
    };
  }
}

// Uploads a generated file (already written to a local uri) to the
// backend, same as the original's uploadGeneratedFile(). Throws on
// failure so the caller can mark it as pending-retry.
export async function uploadGeneratedFile({ localUri, fileName, mimeType, userId, sessionId, token }) {
  const formData = new FormData();
  formData.append("userId", userId || "");
  formData.append("sessionId", sessionId || "");
  formData.append("files", {
    uri: localUri,
    name: fileName,
    type: mimeType,
  });

  const headers = { "Content-Type": "multipart/form-data" };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(UPLOAD_URL, {
    method: "POST",
    headers,
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`Upload failed: ${response.status}`);
  }

  return response.json();
}

function stripDataUriPrefix(base64) {
  const cleaned = (base64 || "").trim();
  const commaIndex = cleaned.indexOf(",");
  if (cleaned.startsWith("data:") && commaIndex !== -1) {
    return cleaned.slice(commaIndex + 1);
  }
  return cleaned;
}

// Maps a thrown fetch/network error to the same friendly copy the web
// widget shows, instead of leaking "TypeError: Network request failed"
// into the chat.
export function friendlyErrorMessage(error) {
  const text = String(error?.message || "").toLowerCase();

  if (
    text.includes("network request failed") ||
    text.includes("load failed") ||
    text.includes("failed to fetch") ||
    text.includes("networkerror") ||
    text.includes("network error")
  ) {
    return "The architectural service could not be reached right now. Please check your connection and try again.";
  }

  if (text.includes("timeout") || text.includes("timed out")) {
    return "The architectural service took too long to respond. Please try again.";
  }

  if (text.includes("500") || text.includes("internal server error")) {
    return "The architectural service encountered a processing problem. Please try again.";
  }

  // Falls through to whatever sendChatMessage already produced (a
  // specific server message, or one of the statusFallbackMessage()
  // strings above) if none of the network-ish patterns matched.
  return error?.message || "The architectural request could not be processed right now. Please try again.";
}

function guessMimeType(name) {
  if (!name) return "application/octet-stream";
  const lower = name.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  return "application/octet-stream";
}