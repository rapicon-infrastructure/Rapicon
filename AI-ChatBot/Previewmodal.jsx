import React from "react";
import { View, Image, TouchableOpacity, Text, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function PreviewModal({ visible, uri, onClose }) {
  const insets = useSafeAreaInsets();

  if (!visible || !uri) return null;

  return (
    <View style={styles.backdrop}>
      <TouchableOpacity
        style={[styles.closeButton, { top: insets.top + 12 }]}
        onPress={onClose}
      >
        <Text style={styles.closeText}>×</Text>
      </TouchableOpacity>

      <Image source={{ uri }} style={styles.image} resizeMode="contain" />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.9)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    zIndex: 100,
    elevation: 100,
  },
  image: { width: "100%", height: "80%" },
  closeButton: {
    position: "absolute",
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 101,
  },
  closeText: { fontSize: 24, color: "#132b45", lineHeight: 26 },
});