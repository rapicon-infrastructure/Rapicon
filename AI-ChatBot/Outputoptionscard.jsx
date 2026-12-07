import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { OUTPUT_OPTIONS } from "./config";

export default function OutputOptionsCard({ generatedOutputs, onSelect }) {
  const remaining = OUTPUT_OPTIONS.filter((o) => !generatedOutputs.has(o.type));

  if (remaining.length === 0) return null;

  return (
    <View style={styles.wrapper}>
      <Text style={styles.title}>What would you like to generate next?</Text>

      <View style={styles.grid}>
        {remaining.map((option) => (
          <TouchableOpacity
            key={option.type}
            style={styles.button}
            onPress={() => onSelect(option.type)}
          >
            <View style={styles.icon}>
              <Text>{option.icon}</Text>
            </View>
            <Text style={styles.label}>{option.label}</Text>
            <Text style={styles.arrow}>→</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginVertical: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 16,
    backgroundColor: "#ffffff",
  },
  title: { fontSize: 14, fontWeight: "600", color: "#1f2937", marginBottom: 12 },
  grid: { gap: 10 },
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    backgroundColor: "#ffffff",
  },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: "#eff6ff",
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontSize: 14, fontWeight: "500", color: "#1f2937", flex: 1 },
  arrow: { color: "#6b7280", fontSize: 18 },
});