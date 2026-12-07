import React, { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react';
import { getNotificationsAPI, markAllNotificationsReadAPI, getUnreadCountAPI } from './NotificationAPI';
import { useAuth } from '../utils/AuthContext';
import { AppState } from 'react-native';

const NotificationContext = createContext();

export function NotificationProvider({ children }) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const { isLoggedIn } = useAuth();

  const refreshUnreadCount = useCallback(async () => {
    try {
      setUnreadCount(await getUnreadCountAPI());
    } catch (error) {
      console.log('Failed to load unread count:', error);
    }
  }, []);

  useEffect(() => {
    if (!isLoggedIn) {
      setUnreadCount(0);
      setNotifications([]);
      return;
    }

    refreshUnreadCount();   // bell badge is correct from app start

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshUnreadCount();
    });
    return () => sub.remove();
  }, [isLoggedIn, refreshUnreadCount]);

  const fetchNotifications = useCallback(async (pageNum = 1) => {
    try {
      setLoading(true);
      const result = await getNotificationsAPI(pageNum);
      if (pageNum === 1) {
        setNotifications(result.content);
      } else {
        setNotifications(prev => {
          const seen = new Set(prev.map(n => n.id));
          return [...prev, ...result.content.filter(n => !seen.has(n.id))];
        });
      }
      setTotalPages(result.totalPages);
      setPage(pageNum);
      refreshUnreadCount(); // update badge count after fetching notifications
    } catch (error) {
      console.log('Failed to fetch notifications:', error);
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadCount]);

  const decrementUnread = useCallback(() => {
    setUnreadCount(prev => Math.max(0, prev - 1));
  }, []);

  const markOneRead = useCallback((id) => {
    setNotifications(prev =>
      prev.map(n => (n.id === id ? { ...n, read: true } : n))
    );
  }, []);

  const markAllRead = useCallback(async () => {
    try {
      await markAllNotificationsReadAPI();
      setUnreadCount(0);
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch (error) {
      console.log('Failed to mark all read:', error);
    }
  }, []);

  const value = useMemo(() => ({
    unreadCount, notifications, loading, page, totalPages,
    fetchNotifications, decrementUnread, markOneRead, markAllRead,
    setUnreadCount, refreshUnreadCount,
  }), [unreadCount, notifications, loading, page, totalPages,
      fetchNotifications, decrementUnread, markOneRead, markAllRead, refreshUnreadCount]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}