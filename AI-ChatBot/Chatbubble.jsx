import React from "react";
import { View, Text, StyleSheet } from "react-native";

export default function ChatBubble({ text, role }) {
  if (!text) return null;
  const isUser = role === "user";

  return (
    <View style={[styles.bubble, isUser ? styles.user : styles.ai]}>
      <Text style={[styles.text, isUser && styles.userText]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    marginBottom: 12,
    padding: 12,
    borderRadius: 14,
    maxWidth: "86%",
  },
  ai: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e3e6ea",
    alignSelf: "flex-start",
  },
  user: {
    backgroundColor: "#132b45",
    alignSelf: "flex-end",
  },
  text: {
    fontSize: 14,
    lineHeight: 20,
    color: "#1f2937",
  },
  userText: {
    color: "#ffffff",
  },
});