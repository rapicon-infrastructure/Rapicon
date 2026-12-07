import React from "react";
import { View, Image, TouchableOpacity, Text, StyleSheet } from "react-native";

export default function GeneratedImageCard({ uri, onPreview, onDownload, onUpdate }) {
  return (
    <View style={styles.card}>
      <TouchableOpacity onPress={onPreview} activeOpacity={0.9}>
        <Image source={{ uri }} style={styles.image} resizeMode="cover" />
      </TouchableOpacity>

      <View style={styles.actions}>
        <TouchableOpacity style={[styles.action, styles.previewBtn]} onPress={onPreview}>
          <Text style={styles.previewText}>Preview</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.action, styles.downloadBtn]} onPress={onDownload}>
          <Text style={styles.downloadText}>Download</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.action, styles.updateBtn]} onPress={onUpdate}>
          <Text style={styles.previewText}>Update</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#ffffff",
    padding: 8,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e2e5e8",
  },
  image: { width: "100%", height: 220, borderRadius: 8 },
  actions: { flexDirection: "row", gap: 8, marginTop: 9 },
  action: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: "center" },
  previewBtn: { backgroundColor: "#e9edf2" },
  updateBtn: { backgroundColor: "#e9edf2" },
  downloadBtn: { backgroundColor: "#132b45" },
  previewText: { color: "#132b45", fontWeight: "600", fontSize: 13 },
  downloadText: { color: "#ffffff", fontWeight: "600", fontSize: 13 },
});