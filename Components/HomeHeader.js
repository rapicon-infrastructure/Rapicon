import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useNotifications } from '../Notifications/NotificationContext'; // fix path

const HomeHeader = ({ query, onChangeQuery}) => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { unreadCount } = useNotifications();

  return (
    <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={18} color="#8A94A6" />
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={onChangeQuery}
          placeholder="Search products"
          placeholderTextColor="#8A94A6"
          returnKeyType="search"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => onChangeQuery('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color="#8A94A6" />
          </TouchableOpacity>
        )}
      </View>

      <TouchableOpacity
        style={styles.bell}
        onPress={() => navigation.navigate('Notification')}
        hitSlop={8}
      >
        <Ionicons name="notifications-outline" size={24} color="#FFF" />
        {unreadCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A3A5C',
    paddingHorizontal: 14,
    paddingBottom: 12,
    gap: 12,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 12,
    paddingHorizontal: 10,
    height: 42,
    gap: 6,
  },
  input: { flex: 1, fontSize: 14, color: '#000', paddingVertical: 0 },
  bell: { padding: 4 },
  badge: {
    position: 'absolute', top: -2, right: -4,
    minWidth: 16, height: 16, borderRadius: 8,
    backgroundColor: '#DC2626',
    alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
});

export default HomeHeader;