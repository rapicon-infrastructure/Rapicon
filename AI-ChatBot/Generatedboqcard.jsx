import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";

export default function GeneratedBoqCard({ onView, onDownload }) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>📄 Preliminary BOQ PDF</Text>

      <View style={styles.actions}>
        <TouchableOpacity style={[styles.action, styles.viewBtn]} onPress={onView}>
          <Text style={styles.viewText}>View PDF</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.action, styles.downloadBtn]} onPress={onDownload}>
          <Text style={styles.downloadText}>Download BOQ PDF</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#ffffff",
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e2e5e8",
  },
  title: { fontSize: 13, fontWeight: "700", color: "#132b45", marginBottom: 10 },
  actions: { flexDirection: "row", gap: 8 },
  action: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: "center" },
  viewBtn: { backgroundColor: "#e9edf2" },
  downloadBtn: { backgroundColor: "#132b45" },
  viewText: { color: "#132b45", fontWeight: "600", fontSize: 13 },
  downloadText: { color: "#ffffff", fontWeight: "600", fontSize: 13 },
});