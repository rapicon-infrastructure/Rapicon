// --------------------------------------------------
// AI ARCHITECT — REACT NATIVE CHAT WIDGET
// --------------------------------------------------
// Full native rewrite of the original DOM widget.js. Same request/response
// contract against the backend (chatbot / session / upload endpoints),
// same auto-upload-on-generate behaviour, same "check login before
// download" gate — implemented with your app's own Keychain-backed auth
// module (via authAdapter.js), native pickers, and react-native-fs/-share
// instead of the DOM/localStorage/<a download>.

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  PermissionsAndroid,
} from "react-native";
import { launchCamera, launchImageLibrary } from "react-native-image-picker";
import DocumentPicker from "react-native-document-picker";
import { saveGeneratedFile, openGeneratedFile } from "./saveFile";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import {
  GREETING_MESSAGE,
  DEFAULT_PLACEHOLDER,
  UPDATE_PLACEHOLDER,
  PLAN_STATUS_STEPS,
  ATTACHMENT_STATUS_STEPS,
  BOQ_STATUS_STEPS,
} from "./config";
import {
  getSessionId,
  saveSessionId,
  clearSessionId,
  savePendingDownload,
  takePendingDownload,
  savePendingUpload,
  takePendingUpload,
  clearPendingUpload,
} from "./Storage";
import { resolveAuth } from "./AuthAdapter";
import {
  sendChatMessage,
  fetchSession,
  safeWriteImageToCache,
  safeWritePdfToCache,
  friendlyErrorMessage,
  uploadGeneratedFile,
} from "./api";

import ChatBubble from "./Chatbubble";
import StatusBar from "./Statusbar";
import ProjectForm from "./Projectform";
import OutputOptionsCard from "./Outputoptionscard";
import GeneratedImageCard from "./Generatedimagecard";
import GeneratedBoqCard from "./Generatedboqcard";
import PreviewModal from "./Previewmodal";

let uid = 0;
const nextId = () => `item_${++uid}`;

// Chatsell function
function ChatShell({ children }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.backdrop,
        {
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 12,
          paddingLeft: insets.left + 12,
          paddingRight: insets.right + 12,
        },
      ]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {children}
      </KeyboardAvoidingView>
    </View>
  );
}

// Props:
//   token, userId        — override the app's own stored auth if you ever
//                           need to (rare — the widget normally reads
//                           token/userId/name/phone itself via
//                           authAdapter.js -> your authStorage.checkToken()).
//   isLoggedIn            — optional; flip this true right after login to
//                           trigger the pending-download/-upload retry
//                           immediately. Not required — the widget also
//                           re-checks auth on its own via refreshAuth().
//   onRequireLogin(type)  — called when Download is tapped while logged
//                           out. Navigate to your login screen from here.
const AIArchitectWidget = forwardRef(function AIArchitectWidget(
  { token, userId, isLoggedIn, onRequireLogin },
  ref
) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [inputText, setInputText] = useState("");
  const [attachment, setAttachment] = useState(null);
  const [sending, setSending] = useState(false);
  const [statusSteps, setStatusSteps] = useState(null);
  const [restoring, setRestoring] = useState(false);
  const [previewUri, setPreviewUri] = useState(null);
  const [placeholder, setPlaceholder] = useState(DEFAULT_PLACEHOLDER);
  const [authUser, setAuthUser] = useState(null); // { token, userId, name, phone } | null

  const sessionIdRef = useRef(null);
  const projectGenerationActiveRef = useRef(false);
  const generatedOutputsRef = useRef(new Set());
  const pendingOutputTypeRef = useRef(null);
  const listRef = useRef(null);

  useImperativeHandle(ref, () => ({
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle: () => setOpen((o) => !o),
    // Call this right after your login/logout flow completes so the
    // widget re-reads Keychain immediately, instead of waiting for the
    // next isLoggedIn prop change or the next app open.
    refreshAuth: () => loadAuthUser().then(() => resumeAfterLogin()),
  }));

  // Merges an explicit token/userId prop (rare override) with whatever
  // your app's own authStorage has in Keychain right now.
  async function resolveAuthState() {
    if (token && userId) return { token, userId };
    const auth = authUser || (await resolveAuth());
    return {
      token: token || auth?.token || null,
      userId: userId || auth?.userId || null,
    };
  }

  async function loadAuthUser() {
    const auth = await resolveAuth();
    setAuthUser(auth);
    return auth;
  }

  function greetingFor(auth) {
    const firstName = auth?.name?.trim()?.split(" ")[0];
    return firstName
      ? `Hey ${firstName}! I'm your AI Architect — ready to turn your plot into a plan.`
      : GREETING_MESSAGE;
  }

  // ---- bootstrap ----

  useEffect(() => {
    bootstrap();
  }, []);

  // Re-run the pending-download/pending-upload retry whenever the host
  // app tells us login state changed (mirrors the original's
  // restoreSession().then(...) block that ran on every page load).
  useEffect(() => {
    if (isLoggedIn) {
      loadAuthUser().then(() => resumeAfterLogin());
    }
  }, [isLoggedIn]);

  async function bootstrap() {
    const auth = await loadAuthUser();
    const storedSessionId = await getSessionId();
    sessionIdRef.current = storedSessionId;

    if (storedSessionId) {
      await restoreSession(storedSessionId);
    } else {
      showFreshChat(auth);
    }

    await resumeAfterLogin();
  }

  function showFreshChat(auth) {
    setItems([
      { id: nextId(), type: "text-ai", text: greetingFor(auth !== undefined ? auth : authUser) },
      { id: nextId(), type: "project-form" },
    ]);
  }

  async function restoreSession(id) {
    setRestoring(true);
    try {
      const data = await fetchSession(id);

      if (!data) {
        await clearSessionId();
        sessionIdRef.current = null;
        setItems([
          {
            id: nextId(),
            type: "text-ai",
            text: "Your previous architectural session is no longer available. Please start a new chat.",
          },
          { id: nextId(), type: "text-ai", text: greetingFor(authUser) },
          { id: nextId(), type: "project-form" },
        ]);
        return;
      }

      const restoredItems = (data.messages || [])
        .filter((m) => m && m.content)
        .map((m) => ({
          id: nextId(),
          type: m.role === "user" ? "text-user" : "text-ai",
          text: m.content,
        }));

      // Restores every generated result from this session (elevation,
      // working drawings, BOQ, the floor plan itself) instead of just
      // the single most-recent one, and re-marks which output options
      // were already generated so they don't get offered again.
      const generatedResults = Array.isArray(data.generated_results) ? data.generated_results : [];

      if (generatedResults.length > 0) {
        for (const result of generatedResults) {
          if (!result || !result.type) continue;

          if (result.type === "boq" && result.pdf) {
            const { localUri, error } = await safeWritePdfToCache(result.pdf);
            restoredItems.push(
              localUri
                ? { id: nextId(), type: "boq", localUri }
                : { id: nextId(), type: "text-ai", text: error }
            );
            generatedOutputsRef.current.add("boq");
            continue;
          }

          if (result.image) {
            const { localUri, error } = await safeWriteImageToCache(result.image);
            restoredItems.push(
              localUri
                ? { id: nextId(), type: "image", localUri }
                : { id: nextId(), type: "text-ai", text: error }
            );

            if (result.type === "elevation") generatedOutputsRef.current.add("elevation");
            if (result.type === "working_drawings") generatedOutputsRef.current.add("working_drawings");
            // "floor_plan" isn't one of the offerable output options, so
            // it's restored as a card but not added to generatedOutputs.
          }
        }
      } else if (data.last_output_type === "boq" && data.last_boq_pdf) {
        // Backward-compatible fallback for older session payloads that
        // only carried a single last result.
        const { localUri, error } = await safeWritePdfToCache(data.last_boq_pdf);
        restoredItems.push(
          localUri ? { id: nextId(), type: "boq", localUri } : { id: nextId(), type: "text-ai", text: error }
        );
      } else if (data.last_image) {
        const { localUri, error } = await safeWriteImageToCache(data.last_image);
        restoredItems.push(
          localUri ? { id: nextId(), type: "image", localUri } : { id: nextId(), type: "text-ai", text: error }
        );
      }

      if (restoredItems.length === 0) {
        restoredItems.push({ id: nextId(), type: "text-ai", text: greetingFor(authUser) });
      }

      setItems(restoredItems);
    } catch (error) {
      console.warn("RAPICON session restore error:", error);
      showFreshChat();
    } finally {
      setRestoring(false);
    }
  }

  // Retries any upload that failed earlier (most likely because the user
  // wasn't logged in at generation time), and finishes a download the
  // user tapped before being sent to log in.
  async function resumeAfterLogin() {
    const { token: resolvedToken, userId: resolvedUserId } = await resolveAuthState();
    const loggedIn = Boolean(resolvedToken && resolvedUserId);

    const pendingUploadType = await takePendingUpload();
    if (pendingUploadType && loggedIn) {
      const match = [...items].reverse().find((i) => i.type === pendingUploadType);
      if (match) {
        retryUpload(match, pendingUploadType, resolvedToken, resolvedUserId);
      } else {
        await savePendingUpload(pendingUploadType);
      }
    } else if (pendingUploadType) {
      await savePendingUpload(pendingUploadType);
    }

    const pendingDownloadType = await takePendingDownload();
    if (pendingDownloadType) {
      if (!loggedIn) {
        await savePendingDownload(pendingDownloadType);
        return;
      }
      const match = [...items].reverse().find((i) => i.type === pendingDownloadType);
      if (match) {
        downloadFile(match);
      }
    }
  }

  async function retryUpload(item, type, resolvedToken, resolvedUserId) {
    try {
      await uploadGeneratedFile({
        localUri: item.localUri,
        fileName: type === "boq" ? "rapicon-preliminary-boq.pdf" : "ai-architecture-plan.png",
        mimeType: type === "boq" ? "application/pdf" : "image/png",
        userId: resolvedUserId,
        sessionId: sessionIdRef.current,
        token: resolvedToken,
      });
      await clearPendingUpload();
    } catch (error) {
      console.warn("RAPICON: retry upload failed", error);
      await savePendingUpload(type);
    }
  }

  // Fires the moment a file is generated — no click required, regardless
  // of login state. Never gates on auth itself; that's the Download
  // button's job via requireAuth().
  async function autoUpload(item, type) {
    try {
      const { token: resolvedToken, userId: resolvedUserId } = await resolveAuthState();

      await uploadGeneratedFile({
        localUri: item.localUri,
        fileName: type === "boq" ? "rapicon-preliminary-boq.pdf" : "ai-architecture-plan.png",
        mimeType: type === "boq" ? "application/pdf" : "image/png",
        userId: resolvedUserId,
        sessionId: sessionIdRef.current,
        token: resolvedToken,
      });
      await clearPendingUpload();
    } catch (error) {
      // console.warn, not .error: this is an already-handled failure
      // (saved for retry below), not a crash — .error would trip RN's
      // full-screen LogBox overlay in dev and look like one.
      console.warn("RAPICON: auto-upload failed", error);
      await savePendingUpload(type);
    }
  }

  // ---- auth gate for downloads ----

  async function ensureAuth(pendingType) {
    const { token: resolvedToken, userId: resolvedUserId } = await resolveAuthState();

    if (!resolvedToken || !resolvedUserId) {
      await savePendingDownload(pendingType);
      onRequireLogin?.(pendingType);
      return false;
    }
    return true;
  }

  async function downloadFile(item) {
    const fileName = item.type === "boq" ? "rapicon-preliminary-boq.pdf" : "ai-architecture-plan.png";
    const mimeType = item.type === "boq" ? "application/pdf" : "image/png";

    const result = await saveGeneratedFile({ localUri: item.localUri, mimeType, fileName });

    if (result.ok) {
      if (result.savedTo === "gallery") {
        Alert.alert("Saved", "Saved to your Photos.");
      } else if (result.savedTo === "downloads") {
        Alert.alert("Saved", "Saved to your Downloads.");
      }
      // "share-sheet" needs no extra alert — the native sheet already
      // confirms once the user picks a destination.
      return;
    }

    if (result.cancelled) return; // user dismissed the iOS share sheet — not an error

    console.warn("RAPICON: download/save failed", result.error);
    Alert.alert("Download failed", "Something went wrong saving the file.");
  }

  async function handleView(item) {
    const mimeType = item.type === "boq" ? "application/pdf" : "image/png";
    const result = await openGeneratedFile({ localUri: item.localUri, mimeType });
    if (!result.ok && !result.cancelled) {
      console.warn("RAPICON: view failed", result.error);
      Alert.alert("Couldn't open file", "No app on this device could open the file.");
    }
  }

  async function handleDownload(item) {
    const ok = await ensureAuth(item.type);
    if (!ok) return;
    await downloadFile(item);
  }

  // ---- attachments ----

  // react-native-image-picker handles the iOS permission prompt itself,
  // but on Android CAMERA is a dangerous permission that must be
  // requested explicitly before launchCamera() is called.
  async function ensureAndroidCameraPermission() {
    if (Platform.OS !== "android") return true;
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.CAMERA,
      {
        title: "Camera permission",
        message: "Enable camera access to take a photo of your plot.",
      }
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  }

  async function pickFromCamera() {
    const ok = await ensureAndroidCameraPermission();
    if (!ok) {
      Alert.alert("Camera permission needed", "Enable camera access to take a photo.");
      return;
    }

    const result = await launchCamera({ mediaType: "photo", quality: 0.85, saveToPhotos: false });
    if (result.didCancel || result.errorCode) return;

    const asset = result.assets?.[0];
    if (asset) {
      setAttachment({ uri: asset.uri, name: asset.fileName || "photo.jpg", mimeType: asset.type || "image/jpeg" });
    }
  }

  function pickAttachment() {
    Alert.alert("Attach", "Choose a file type", [
      { text: "Photo", onPress: pickImageFromLibrary },
      { text: "PDF", onPress: pickPdf },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  async function pickImageFromLibrary() {
    // The image library picker uses the system picker UI on both
    // platforms and doesn't require an explicit permission request for
    // most RN versions/OS levels; react-native-image-picker surfaces a
    // permission-denied errorCode if it does.
    const result = await launchImageLibrary({ mediaType: "photo", quality: 0.85 });
    if (result.didCancel) return;
    if (result.errorCode) {
      Alert.alert("Photo permission needed", "Enable photo access to attach an image.");
      return;
    }

    const asset = result.assets?.[0];
    if (asset) {
      setAttachment({ uri: asset.uri, name: asset.fileName || "photo.jpg", mimeType: asset.type || "image/jpeg" });
    }
  }

  async function pickPdf() {
    try {
      const res = await DocumentPicker.pickSingle({ type: [DocumentPicker.types.pdf] });
      setAttachment({ uri: res.uri, name: res.name || "document.pdf", mimeType: "application/pdf" });
    } catch (error) {
      if (!DocumentPicker.isCancel(error)) {
        console.warn("RAPICON: pdf pick failed", error);
        Alert.alert("Couldn't attach file", "Something went wrong selecting the PDF.");
      }
    }
  }

  // ---- output options / project form ----

  function showNextOutputOptionsIfNeeded() {
    if (pendingOutputTypeRef.current && !projectGenerationActiveRef.current) {
      pendingOutputTypeRef.current = null;
      setTimeout(() => {
        setItems((prev) => [...prev, { id: nextId(), type: "output-options" }]);
      }, 400);
    }
  }

  function handleOutputOptionSelect(outputType) {
    generatedOutputsRef.current.add(outputType);
    pendingOutputTypeRef.current = outputType;

    setItems((prev) => prev.filter((i) => i.type !== "output-options"));

    const messages = {
      elevation: "Generate elevation only using the master floor plan. Do not regenerate the floor plan.",
      working_drawings: "Generate all working drawings using the master floor plan. Do not regenerate the floor plan.",
      boq: "Generate BOQ using the master floor plan. Do not regenerate the floor plan.",
    };

    submitMessage(messages[outputType], undefined, outputType);
  }

  function handleProjectFormGenerate(detailsMessage) {
    projectGenerationActiveRef.current = true;
    setItems((prev) => prev.filter((i) => i.type !== "project-form"));
    submitMessage(detailsMessage, undefined, "floor_plan");
  }

  // ---- send ----

  async function handleSendPress() {
    const message = inputText.trim();
    if (!message && !attachment) return;
    await submitMessage(message, attachment);
  }

  async function submitMessage(message, attachmentOverride, outputType) {
    const activeAttachment = attachmentOverride !== undefined ? attachmentOverride : attachment;

    setItems((prev) => [
      ...prev,
      { id: nextId(), type: "text-user", text: message || `📎 ${activeAttachment?.name}` },
    ]);

    setInputText("");
    setSending(true);
    setStatusSteps(activeAttachment ? ATTACHMENT_STATUS_STEPS : PLAN_STATUS_STEPS);

    try {
      const data = await sendChatMessage({
        message,
        sessionId: sessionIdRef.current,
        attachment: activeAttachment,
        outputType,
      });

      if (data.session_id) {
        sessionIdRef.current = data.session_id;
        await saveSessionId(data.session_id);
      }

      if (data.type === "error") {
        setItems((prev) => [
          ...prev,
          {
            id: nextId(),
            type: "text-ai",
            text: data.message || "The requested architectural output could not be generated. Please try again.",
          },
        ]);
        setPlaceholder(DEFAULT_PLACEHOLDER);
      } else if (data.type === "boq") {
        setStatusSteps(BOQ_STATUS_STEPS);
        if (data.message) {
          setItems((prev) => [...prev, { id: nextId(), type: "text-ai", text: data.message }]);
        }
        if (data.pdf) {
          const { localUri, error } = await safeWritePdfToCache(data.pdf);
          if (localUri) {
            const item = { id: nextId(), type: "boq", localUri };
            setItems((prev) => [...prev, item]);
            autoUpload(item, "boq");
          } else {
            setItems((prev) => [...prev, { id: nextId(), type: "text-ai", text: error }]);
          }
        }
        showNextOutputOptionsIfNeeded();
        setPlaceholder(DEFAULT_PLACEHOLDER);
      } else if (data.type === "invalid") {
        setItems((prev) => [
          ...prev,
          {
            id: nextId(),
            type: "text-ai",
            text: data.message || "Invalid request. I can only help with construction and architecture-related topics.",
          },
        ]);
        setPlaceholder(DEFAULT_PLACEHOLDER);
      } else if (data.type === "message") {
        setItems((prev) => [...prev, { id: nextId(), type: "text-ai", text: data.message }]);
      } else if (data.type === "image") {
        if (data.message) {
          setItems((prev) => [...prev, { id: nextId(), type: "text-ai", text: data.message }]);
        }
        if (data.image) {
          const { localUri, error } = await safeWriteImageToCache(data.image);
          if (localUri) {
            const item = { id: nextId(), type: "image", localUri };
            setItems((prev) => [...prev, item]);
            autoUpload(item, "image");

            if (projectGenerationActiveRef.current) {
              projectGenerationActiveRef.current = false;
              generatedOutputsRef.current = new Set();
              setTimeout(() => {
                setItems((prev) => [...prev, { id: nextId(), type: "output-options" }]);
              }, 400);
            } else {
              showNextOutputOptionsIfNeeded();
            }
          } else {
            setItems((prev) => [...prev, { id: nextId(), type: "text-ai", text: error }]);
          }
        }
        setPlaceholder(DEFAULT_PLACEHOLDER);
      }
    } catch (error) {
      console.warn("RAPICON AI error:", error);
      setItems((prev) => [...prev, { id: nextId(), type: "text-ai", text: friendlyErrorMessage(error) }]);
    } finally {
      setSending(false);
      setStatusSteps(null);
      setAttachment(null);
    }
  }

  function handleNewChat() {
    if (sending) return;
    clearSessionId();
    sessionIdRef.current = null;
    projectGenerationActiveRef.current = false;
    generatedOutputsRef.current = new Set();
    pendingOutputTypeRef.current = null;
    setAttachment(null);
    setPlaceholder(DEFAULT_PLACEHOLDER);
    showFreshChat();
  }

  function handleUpdatePress(item) {
    setPlaceholder(UPDATE_PLACEHOLDER);
  }

  // ---- render ----

  function renderItem({ item }) {
    switch (item.type) {
      case "text-ai":
        return <ChatBubble text={item.text} role="ai" />;
      case "text-user":
        return <ChatBubble text={item.text} role="user" />;
      case "project-form":
        return <ProjectForm onGenerate={handleProjectFormGenerate} />;
      case "output-options":
        return (
          <OutputOptionsCard
            generatedOutputs={generatedOutputsRef.current}
            onSelect={handleOutputOptionSelect}
          />
        );
      case "image":
        return (
          <GeneratedImageCard
            uri={item.localUri}
            onPreview={() => setPreviewUri(item.localUri)}
            onDownload={() => handleDownload(item)}
            onUpdate={() => handleUpdatePress(item)}
          />
        );
      case "boq":
        return (
          <GeneratedBoqCard
            onView={() => handleView(item)}
            onDownload={() => handleDownload(item)}
          />
        );
      default:
        return null;
    }
  }

  return (
    <>
      <TouchableOpacity style={styles.fab} onPress={() => setOpen((o) => !o)}>
        <Text style={styles.fabIcon}>{open ? "×" : "🏠"}</Text>
      </TouchableOpacity>

	<Modal
  visible={open}
  animationType="fade"
  transparent
  statusBarTranslucent
  onRequestClose={() => setOpen(false)}
>
  <SafeAreaProvider>
    <ChatShell>
      {/* everything that was inside the old <View style={styles.card}> ... </View> */}
      <View style={styles.card}>
            <View style={styles.header}>
              <Text style={styles.title}>AI Architect</Text>
              <View style={styles.headerActions}>
                <TouchableOpacity style={styles.newChatBtn} onPress={handleNewChat} disabled={sending}>
                  <Text style={styles.newChatText}>+ New Chat</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setOpen(false)}>
                  <Text style={styles.closeText}>×</Text>
                </TouchableOpacity>
              </View>
            </View>

            {restoring ? (
              <View style={styles.centered}>
                <ActivityIndicator color="#132b45" />
                <Text style={styles.restoringText}>Restoring your previous chat...</Text>
              </View>
            ) : (
              <FlatList
                ref={listRef}
                style={styles.chat}
                contentContainerStyle={styles.chatContent}
                data={items}
                keyExtractor={(i) => i.id}
                renderItem={renderItem}
                onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
              />
            )}

            <View style={styles.inputArea}>
              {statusSteps ? <StatusBar steps={statusSteps} /> : null}

              {attachment ? (
                <View style={styles.filePreview}>
                  <Text style={styles.fileName} numberOfLines={1}>
                    📎 {attachment.name}
                  </Text>
                  <TouchableOpacity onPress={() => setAttachment(null)}>
                    <Text style={styles.fileRemove}>×</Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              <View style={styles.inputRow}>
                <TouchableOpacity style={styles.toolBtn} onPress={pickFromCamera} disabled={sending}>
                  <Text>📷</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.toolBtn} onPress={pickAttachment} disabled={sending}>
                  <Text>📎</Text>
                </TouchableOpacity>

                <TextInput
                  style={styles.input}
                  value={inputText}
                  onChangeText={setInputText}
                  placeholder={placeholder}
                  placeholderTextColor="#9aa3ad"
                  multiline
                  editable={!sending}
                />

                <TouchableOpacity
                  style={[styles.sendBtn, sending && styles.sendBtnDisabled]}
                  onPress={handleSendPress}
                  disabled={sending}
                >
                  <Text style={styles.sendIcon}>➤</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
    </ChatShell>
    
    <PreviewModal visible={Boolean(previewUri)} uri={previewUri} onClose={() => setPreviewUri(null)} />
  </SafeAreaProvider>
</Modal>

    </>
  );
});

export default AIArchitectWidget;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#132b45",
    alignItems: "center",
    justifyContent: "center",
    elevation: 8,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    zIndex: 999,
  },
  fabIcon: { fontSize: 24, color: "#fff" },
  // Dims the screen behind the chat and, via its padding, is what leaves
  // space around all four corners — the card below fills whatever's left.
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    
  },
  card: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 22,
    overflow: "hidden",
    elevation: 12,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
  },
  header: {
    backgroundColor: "#132b45",
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: { color: "#fff", fontSize: 16, fontWeight: "700" },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 10 },
  newChatBtn: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.4)",
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 9,
  },
  newChatText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  closeText: { color: "#fff", fontSize: 24 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  restoringText: { color: "#6b7280", fontSize: 13 },
  chat: { flex: 1, backgroundColor: "#f6f7f9" },
  chatContent: { padding: 16 },
  inputArea: { borderTopWidth: 1, borderTopColor: "#ddd", padding: 10, backgroundColor: "#fff" },
  filePreview: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: "#d9dee4",
    backgroundColor: "#f7f9fb",
    borderRadius: 9,
  },
  fileName: { flex: 1, fontSize: 12, color: "#1f2937" },
  fileRemove: { fontSize: 16, color: "#6b7280", paddingHorizontal: 6 },
  inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  toolBtn: {
    width: 42,
    height: 42,
    borderWidth: 1,
    borderColor: "#ccd2d8",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: "#ccd2d8",
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 10,
    fontSize: 14,
    color: "#1f2937",
  },
  sendBtn: {
    width: 48,
    height: 42,
    borderRadius: 10,
    backgroundColor: "#132b45",
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: { opacity: 0.55 },
  sendIcon: { color: "#fff", fontSize: 18 },
});