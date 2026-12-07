import React, { useEffect, useCallback, useLayoutEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useNotifications } from './NotificationContext';
import { markNotificationReadAPI } from './NotificationAPI';
import NotificationNavigator from './NotificationNavigator';

export default function NotificationScreen() {
  const navigation = useNavigation();
  const {
    notifications,
    unreadCount,
    loading,
    page,
    totalPages,
    fetchNotifications,
    decrementUnread,
    refreshUnreadCount,
    markOneRead,
    markAllRead,
  } = useNotifications();

  const [refreshing, setRefreshing] = useState(false);

  // "Mark all read" button in the navigation header
  useLayoutEffect(() => {
    const disabled = !(unreadCount > 0);
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity onPress={markAllRead} disabled={disabled} hitSlop={10}>
          <Text style={[styles.headerBtnText, disabled && styles.headerBtnDisabled]}>
            Mark all read
          </Text>
        </TouchableOpacity>
      ),
    });
  }, [navigation, unreadCount, markAllRead]);

  // Fetch on mount
  useEffect(() => {
    fetchNotifications(1);
  }, [fetchNotifications]);

  // Pull-to-refresh
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchNotifications(1);
    } finally {
      setRefreshing(false);
    }
  }, [fetchNotifications]);

  // Infinite scroll: load next page
  const onEndReached = useCallback(() => {
    if (!loading && page < totalPages) {
      fetchNotifications(page + 1);
    }
  }, [loading, page, totalPages, fetchNotifications]);

  // Tap a notification
  const handleNotificationPress = useCallback(async (item) => {
    try {
      if (!item.read) {
        markOneRead(item.id);   // dot disappears immediately
        decrementUnread();      // badge count changes with it
        await markNotificationReadAPI(item.id);
      }

      // Navigate to the relevant screen (add when ready)
      NotificationNavigator.navigate({ type: item.type, entityId: item.entityId });
    } catch (error) {
      console.log('Failed to handle notification press:', error);
    }
  }, [decrementUnread, markOneRead]);

  const renderItem = useCallback(({ item }) => (
    <TouchableOpacity
      style={[styles.item, !item.read && styles.itemUnread]}
      onPress={() => handleNotificationPress(item)}
      activeOpacity={0.7}
    >
      <View style={styles.itemContent}>
        {!item.read && <View style={styles.unreadDot} />}

        <View style={styles.textContainer}>
          <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
          <Text style={styles.body} numberOfLines={2}>{item.body}</Text>
          <Text style={styles.time}>{formatTime(item.createdAt)}</Text>
        </View>
      </View>
    </TouchableOpacity>
  ), [handleNotificationPress]);

  // Spinner at the bottom only while loading more (not during pull-to-refresh)
  const renderFooter = () =>
    loading && !refreshing && notifications.length > 0
      ? <ActivityIndicator style={styles.loader} />
      : null;

  const renderEmpty = () => {
    if (loading) {
      return <ActivityIndicator style={styles.loader} />; // first load: no "empty" flash
    }
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>No notifications yet</Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={notifications}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={renderFooter}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={notifications.length === 0 ? styles.emptyContainer : undefined}
      />
    </View>
  );
}

// Format timestamp to relative time
function formatTime(dateString) {
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '';

  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  headerBtnText: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  headerBtnDisabled: { opacity: 0.5 },
  item: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
    backgroundColor: '#fff',
  },
  itemUnread: { backgroundColor: '#F0F4FF' },
  itemContent: { flexDirection: 'row', alignItems: 'flex-start' },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4A6CF7',
    marginTop: 6,
    marginRight: 10,
  },
  textContainer: { flex: 1 },
  title: { fontSize: 15, fontWeight: '600', color: '#111', marginBottom: 3 },
  body: { fontSize: 13, color: '#555', lineHeight: 18, marginBottom: 5 },
  time: { fontSize: 11, color: '#999' },
  loader: { paddingVertical: 16 },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyText: { fontSize: 15, color: '#999' },
  emptyContainer: { flexGrow: 1 },
});