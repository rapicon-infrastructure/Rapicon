// --------------------------------------------------
// SAVE GENERATED FILE — direct save, not a share-sheet chooser
// --------------------------------------------------
// react-native-share's Share.open() always shows a picker of apps/
// destinations — that's what a "share sheet" is for. A direct "save
// this to my device" action needs different, more specific native APIs:
//
//   images (either platform) → straight into Photos/Gallery, via
//     @react-native-camera-roll/camera-roll. No dialog beyond a one-time
//     photo-library permission prompt.
//
//   PDFs on Android → registered with the system Download Manager via
//     react-native-blob-util, so it lands in the Downloads app/notification
//     shade with no chooser.
//
//   PDFs on iOS → there is no silent, no-dialog "save to Files" API for
//     arbitrary (non-photo) file types on iOS. The share sheet's
//     "Save to Files" destination IS the sanctioned route Apple provides
//     for this. We fall back to it here, but only for this one case —
//     everything above it saves directly with no picker.

import { Platform } from "react-native";
import { CameraRoll } from "@react-native-camera-roll/camera-roll";
import ReactNativeBlobUtil from "react-native-blob-util";
import Share from "react-native-share";
import FileViewer from "react-native-file-viewer";

// Returns one of:
//   { ok: true, savedTo: "gallery" | "downloads" | "share-sheet" }
//   { ok: false, cancelled: true }               — user dismissed the iOS fallback sheet
//   { ok: false, error }                          — a real failure
export async function saveGeneratedFile({ localUri, mimeType, fileName }) {
  try {
    if (mimeType.startsWith("image/")) {
      await CameraRoll.save(localUri, { type: "photo" });
      return { ok: true, savedTo: "gallery" };
    }

    if (Platform.OS === "android") {
      const path = localUri.startsWith("file://") ? localUri.slice("file://".length) : localUri;
      await ReactNativeBlobUtil.android.addCompleteDownload({
        title: fileName,
        description: "Downloaded from AI Architect",
        mime: mimeType,
        path,
        showNotification: true,
      });
      return { ok: true, savedTo: "downloads" };
    }

    // iOS, non-image (i.e. the BOQ PDF): share sheet is the only route.
    await Share.open({
      url: localUri,
      type: mimeType,
      filename: fileName,
      failOnCancel: false,
    });
    return { ok: true, savedTo: "share-sheet" };
  } catch (error) {
    if (error?.message === "User did not share") {
      return { ok: false, cancelled: true };
    }
    return { ok: false, error };
  }
}

// "View" is a distinct action from "Download" (above) — it opens the
// file in whatever viewer app the OS already has for that mime type
// (Preview/Files/Adobe Acrobat for a PDF, Photos for an image, etc.),
// and does NOT save/register/share it anywhere. Falls back to the share
// sheet only if there's genuinely no app installed that can open it.
export async function openGeneratedFile({ localUri, mimeType }) {
  try {
    await FileViewer.open(localUri, { showOpenWithDialog: true, mimeType });
    return { ok: true };
  } catch (error) {
    try {
      await Share.open({ url: localUri, type: mimeType, failOnCancel: false });
      return { ok: true };
    } catch (shareError) {
      if (shareError?.message === "User did not share") {
        return { ok: false, cancelled: true };
      }
      return { ok: false, error: shareError };
    }
  }
}