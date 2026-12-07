import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from "react-native";

const FIELDS = [
  { key: "project_type", label: "Project Type", placeholder: "e.g. Residential house, villa, clinic, office", required: true },
  { key: "plot_size", label: "Plot Size", placeholder: "Example: 30x40 ft", required: true },
  { key: "bhk", label: "BHK", placeholder: "e.g. 3 BHK, 4 bedrooms, 1 guest room", required: true },
  { key: "floors", label: "Floors", placeholder: "e.g. Ground floor, G+1, G+2", required: true },
  { key: "facing", label: "Facing", placeholder: "e.g. North, East, road-facing (optional)", required: false },
  { key: "parking", label: "Parking", placeholder: "e.g. 1 car, 2 bikes, no parking (optional)", required: false },
  { key: "additional_requirements", label: "Additional Requirements", placeholder: "Guest room, study, store, utility...", required: false, multiline: true },
];

export default function ProjectForm({ onGenerate }) {
  const [values, setValues] = useState({});

  const setField = (key, val) => setValues((prev) => ({ ...prev, [key]: val }));

  const requiredMissing = FIELDS.some(
    (f) => f.required && !(values[f.key] || "").trim()
  );

  const handleSubmit = () => {
    if (requiredMissing) return;

    const details = FIELDS.map(
      (f) => `${f.label}: ${values[f.key]?.trim() || (f.required ? "" : "None")}`
    ).join("\n");

    onGenerate(
      "Generate only a 2D floor plan using these requirements:\n" + details
    );
  };

  return (
    <View style={styles.wrapper}>
      <Text style={styles.title}>Create Your Project</Text>
      <Text style={styles.subtitle}>Fill details to generate your 2D floor plan</Text>

      {FIELDS.map((field) => (
        <View key={field.key} style={styles.fieldGroup}>
          <Text style={styles.label}>{field.label}</Text>
          <TextInput
            style={[styles.input, field.multiline && styles.textarea]}
            placeholder={field.placeholder}
            placeholderTextColor="#94a3b8"
            value={values[field.key] || ""}
            onChangeText={(text) => setField(field.key, text)}
            multiline={field.multiline}
            numberOfLines={field.multiline ? 3 : 1}
          />
        </View>
      ))}

      <TouchableOpacity
        style={[styles.button, requiredMissing && styles.buttonDisabled]}
        onPress={handleSubmit}
        disabled={requiredMissing}
      >
        <Text style={styles.buttonText}>Generate 2D Floor Plan</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    padding: 14,
    marginBottom: 12,
    backgroundColor: "#f0f4f8",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 16,
  },
  title: { fontSize: 17, fontWeight: "700", color: "#172b4d", marginBottom: 4 },
  subtitle: { fontSize: 12, color: "#7b8494", marginBottom: 16, lineHeight: 17 },
  fieldGroup: { marginBottom: 12 },
  label: { fontSize: 12, fontWeight: "700", color: "#334155", marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: "#0f172a",
    backgroundColor: "#ffffff",
  },
  textarea: { minHeight: 70, textAlignVertical: "top" },
  button: {
    marginTop: 6,
    paddingVertical: 13,
    borderRadius: 10,
    backgroundColor: "#1d4ed8",
    alignItems: "center",
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: "#ffffff", fontSize: 13, fontWeight: "800" },
});