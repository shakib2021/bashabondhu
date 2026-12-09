import { beforeEach, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { getNotifications, markNotificationRead } from '../../utils/notificationApi';
import { getStoredUser } from '../../utils/authStorage';
import NotificationMenu from './NotificationMenu';

vi.mock('../../utils/notificationApi', () => ({
  getNotifications: vi.fn(),
  markNotificationRead: vi.fn(),
}));

vi.mock('../../utils/authStorage', () => ({
  getStoredUser: vi.fn(),
}));

function renderMenu() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <NotificationMenu />
      <Routes>
        <Route path="*" element={<p>Current page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

function createNotification(overrides = {}) {
  return {
    _id: 'notification-1',
    type: 'property-comment',
    title: 'A new comment',
    message: 'A tenant left a comment.',
    propertyId: 'property-1',
    commentId: 'comment-1',
    isRead: false,
    createdAt: '2026-01-05T12:00:00.000Z',
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  getStoredUser.mockReturnValue({ token: 'signed-token', role: 'owner' });
  getNotifications.mockResolvedValue([]);
  markNotificationRead.mockResolvedValue({ isRead: true });
});

test('does not request notifications while signed out', async () => {
  getStoredUser.mockReturnValue(null);
  renderMenu();

  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));

  expect(screen.getByText('You’re all caught up.')).toBeInTheDocument();
  expect(getNotifications).not.toHaveBeenCalled();
});

test('shows notification loading errors when the inbox cannot be fetched', async () => {
  getNotifications.mockRejectedValue(new Error('Notifications are unavailable.'));
  renderMenu();

  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Notifications are unavailable.');
});

test('links notifications to the correct conversations and listing sections', async () => {
  getNotifications.mockResolvedValue([
    createNotification({ _id: 'chat', type: 'chat-message', chatId: 'chat 1', title: 'Chat message' }),
    createNotification({ _id: 'warning', type: 'admin-warning', title: 'Account warning' }),
    createNotification({
      _id: 'offer',
      type: 'marketplace-offer',
      marketplaceItemId: 'item-1',
      title: 'Offer received',
    }),
    createNotification({
      _id: 'decision',
      type: 'marketplace-offer-decision',
      marketplaceItemId: 'item-1',
      chatId: 'chat 2',
      title: 'Offer decision',
    }),
    createNotification({
      _id: 'order',
      type: 'marketplace-order',
      marketplaceItemId: 'item-1',
      title: 'Order received',
    }),
    createNotification({
      _id: 'order-decision',
      type: 'marketplace-order-decision',
      marketplaceItemId: 'item-1',
      title: 'Order decision',
    }),
    createNotification({
      _id: 'market-reply',
      marketplaceItemId: 'item-2',
      replyId: 'reply-2',
      title: 'Marketplace reply',
    }),
    createNotification({
      _id: 'market-comment',
      marketplaceItemId: 'item-3',
      commentId: 'comment-3',
      title: 'Marketplace comment',
    }),
    createNotification({ _id: 'contact', type: 'contact-request', title: 'Contact request' }),
    createNotification({
      _id: 'contact-answer',
      type: 'contact-request-decision',
      propertyId: 'property 2',
      title: 'Contact answer',
    }),
    createNotification({ _id: 'visit', type: 'visit-request', title: 'Visit request' }),
    createNotification({
      _id: 'visit-answer',
      type: 'visit-request-decision',
      propertyId: 'property-3',
      title: 'Visit answer',
    }),
    createNotification({ _id: 'property-reply', replyId: 'reply-4', title: 'Property reply' }),
    createNotification({
      _id: 'timed',
      title: 'Visit scheduled',
      visitAt: '2030-01-02T12:30:00.000Z',
      message: 'Your visit is scheduled.',
    }),
    createNotification({
      _id: 'invalid-time',
      title: 'Invalid date notice',
      visitAt: 'invalid',
      message: 'Your visit time is unavailable.',
    }),
  ]);
  renderMenu();
  await screen.findByRole('button', { name: 'Notifications, 15 unread' });
  fireEvent.click(screen.getByRole('button', { name: 'Notifications, 15 unread' }));
  expect(screen.getByText('9+')).toBeInTheDocument();

  expect(await screen.findByRole('link', { name: /Chat message/ })).toHaveAttribute(
    'href',
    '/messages?conversation=chat%201',
  );
  expect(screen.getByRole('link', { name: /Account warning/ })).toHaveAttribute('href', '/owner/profile');
  expect(screen.getByRole('link', { name: /Offer received/ })).toHaveAttribute(
    'href',
    '/marketplace/my-listings#listing-item-1',
  );
  expect(screen.getByRole('link', { name: /Offer decision/ })).toHaveAttribute(
    'href',
    '/messages?conversation=chat%202',
  );
  expect(screen.getByRole('link', { name: /Order received/ })).toHaveAttribute(
    'href',
    '/marketplace/my-listings#listing-item-1',
  );
  expect(screen.getByRole('link', { name: /Order decision/ })).toHaveAttribute(
    'href',
    '/marketplace/items/item-1',
  );
  expect(screen.getByRole('link', { name: /Marketplace reply/ })).toHaveAttribute(
    'href',
    '/marketplace/items/item-2#reply-reply-2',
  );
  expect(screen.getByRole('link', { name: /Marketplace comment/ })).toHaveAttribute(
    'href',
    '/marketplace/items/item-3#comment-comment-3',
  );
  expect(screen.getByRole('link', { name: /Contact request/ })).toHaveAttribute('href', '/owner/contact-requests');
  expect(screen.getByRole('link', { name: /Contact answer/ })).toHaveAttribute(
    'href',
    '/messages?property=property%202',
  );
  expect(screen.getByRole('link', { name: /Visit request/ })).toHaveAttribute('href', '/owner/visit-requests');
  expect(screen.getByRole('link', { name: /Visit answer/ })).toHaveAttribute(
    'href',
    '/messages?property=property-3',
  );
  expect(screen.getByRole('link', { name: /Property reply/ })).toHaveAttribute(
    'href',
    '/properties/property-1#reply-reply-4',
  );
  expect(screen.getByText(/Your visit is scheduled\. · /)).toBeInTheDocument();
  expect(screen.getByText('Your visit time is unavailable.')).toBeInTheDocument();
});

test('uses tenant destination for warnings and updates read state after opening an alert', async () => {
  getStoredUser.mockReturnValue({ token: 'signed-token', role: 'tenant' });
  getNotifications.mockResolvedValue([
    createNotification({ type: 'admin-warning', title: 'Tenant notice' }),
  ]);
  renderMenu();

  const notificationButton = await screen.findByRole('button', { name: 'Notifications, 1 unread' });
  fireEvent.click(notificationButton);
  const link = await screen.findByRole('link', { name: /Tenant notice/ });
  expect(link).toHaveAttribute('href', '/tenant/dashboard');
  fireEvent.click(link);

  await waitFor(() => expect(markNotificationRead).toHaveBeenCalledWith('notification-1'));
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  expect(screen.getByRole('link', { name: /Tenant notice/ })).not.toHaveClass('is-unread');
  fireEvent.click(screen.getByRole('link', { name: /Tenant notice/ }));
  expect(markNotificationRead).toHaveBeenCalledTimes(1);
});

test('restores unread status and reports a failed read update', async () => {
  getNotifications.mockResolvedValue([createNotification({ type: 'admin-warning', title: 'Policy notice' })]);
  markNotificationRead.mockRejectedValue(new Error('Could not update read status.'));
  renderMenu();

  const notificationButton = await screen.findByRole('button', { name: 'Notifications, 1 unread' });
  fireEvent.click(notificationButton);
  fireEvent.click(await screen.findByRole('link', { name: /Policy notice/ }));
  await waitFor(() => expect(markNotificationRead).toHaveBeenCalledWith('notification-1'));
  fireEvent.click(screen.getByRole('button', { name: 'Notifications, 1 unread' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Could not update read status.');
  expect(screen.getByRole('link', { name: /Policy notice/ })).toHaveClass('is-unread');
  expect(screen.getByRole('link', { name: /Policy notice/ })).toHaveAttribute('href', '/owner/profile');
});
