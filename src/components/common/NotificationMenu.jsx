import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { getNotifications, markNotificationRead } from '../../utils/notificationApi';
import { getStoredUser } from '../../utils/authStorage';

/** Resolve a notification to the related message, listing, or request destination. */
function notificationHref(notification) {
  // Decision notifications link directly to the conversation containing the seller's response.
  if (notification.type === 'chat-message' && notification.chatId) {
    return `/messages?conversation=${encodeURIComponent(notification.chatId)}`;
  }
  if (notification.type === 'admin-warning') {
    return getStoredUser()?.role === 'owner' ? '/owner/profile' : '/tenant/dashboard';
  }
  if (notification.marketplaceItemId) {
    if (notification.type === 'marketplace-offer' || notification.type === 'marketplace-order') {
      return `/marketplace/my-listings#listing-${notification.marketplaceItemId}`;
    }
    if (notification.type === 'marketplace-offer-decision') {
      return notification.chatId
        ? `/messages?conversation=${encodeURIComponent(notification.chatId)}`
        : '/marketplace/my-listings#my-offers';
    }
    if (notification.type === 'marketplace-order-decision') {
      return `/marketplace/items/${notification.marketplaceItemId}`;
    }
    const anchor = notification.replyId
      ? `reply-${notification.replyId}`
      : `comment-${notification.commentId}`;
    return `/marketplace/items/${notification.marketplaceItemId}#${anchor}`;
  }
  if (notification.type === 'contact-request') return '/owner/contact-requests';
  if (notification.type === 'contact-request-decision') {
    return `/messages?property=${encodeURIComponent(notification.propertyId)}`;
  }
  if (notification.type === 'visit-request') return '/owner/visit-requests';
  if (notification.type === 'visit-request-decision') {
    return `/messages?property=${encodeURIComponent(notification.propertyId)}`;
  }
  const anchor = notification.replyId
    ? `reply-${notification.replyId}`
    : `comment-${notification.commentId}`;
  return `/properties/${notification.propertyId}#${anchor}`;
}

/** Add a formatted visit time to notifications that include a visit appointment. */
function formatNotificationMessage(notification) {
  if (!notification.visitAt) return notification.message;
  const visitAt = new Date(notification.visitAt);
  if (Number.isNaN(visitAt.getTime())) return notification.message;
  const formattedVisitAt = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(visitAt);
  return `${notification.message} · ${formattedVisitAt}`;
}

/** Render the notification menu and keep unread state synchronized with the API. */
function NotificationMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(getStoredUser()?.token));
  const [loadError, setLoadError] = useState('');
  const [readError, setReadError] = useState('');
  const unreadCount = notifications.filter((notification) => !notification.isRead).length;

  useEffect(() => {
    let isMounted = true;
    if (!getStoredUser()?.token) return () => { isMounted = false; };

    /** Refresh notifications without updating state after unmount. */
    const loadNotifications = async () => {
      try {
        const items = await getNotifications();
        if (isMounted) {
          setNotifications(items);
          setLoadError('');
        }
      } catch (error) {
        if (isMounted) setLoadError(error.message || 'Could not load notifications.');
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadNotifications();
    const intervalId = window.setInterval(loadNotifications, 30000);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
    };
  }, []);

  /** Close the menu and optimistically mark an unread notification as read. */
  const handleNotificationClick = (notification) => {
    setIsOpen(false);
    setReadError('');
    if (notification.isRead) return;

    // Update immediately for a responsive menu, then restore unread state if the API call fails.
    setNotifications((current) => current.map((item) => (
      item._id === notification._id ? { ...item, isRead: true } : item
    )));
    markNotificationRead(notification._id).catch((error) => {
      setNotifications((current) => current.map((item) => (
        item._id === notification._id ? { ...item, isRead: false } : item
      )));
      setReadError(error.message || 'Could not mark the notification as read.');
    });
  };

  return (
    <div className="owner-notification-wrap">
      <button
        className="owner-notification-button"
        type="button"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <Bell aria-hidden="true" />
        {unreadCount > 0 && <span className="owner-notification-count">{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>
      {isOpen && (
        <section className="owner-notification-panel" aria-label="Notifications">
          <header className="owner-notification-heading">
            <strong>Notifications</strong>
            {unreadCount > 0 && <span>{unreadCount} unread</span>}
          </header>
          {loadError ? (
            <p className="owner-notification-message" role="alert">{loadError}</p>
          ) : isLoading ? (
            <p className="owner-notification-message" role="status">Loading notifications…</p>
          ) : notifications.length === 0 ? (
            <p className="owner-notification-message">You’re all caught up.</p>
          ) : (
            <div className="owner-notification-list">
              {notifications.map((notification) => (
                <Link
                  className={`owner-notification-item${notification.isRead ? '' : ' is-unread'}`}
                  key={notification._id}
                  to={notificationHref(notification)}
                  onClick={() => handleNotificationClick(notification)}
                >
                  <span className="owner-notification-item-title">{notification.title}</span>
                  <span className="owner-notification-item-message">{formatNotificationMessage(notification)}</span>
                  <time dateTime={notification.createdAt}>{new Date(notification.createdAt).toLocaleString()}</time>
                </Link>
              ))}
            </div>
          )}
          {readError && <p className="owner-notification-error" role="alert">{readError}</p>}
        </section>
      )}
    </div>
  );
}

export default NotificationMenu;