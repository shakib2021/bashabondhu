import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import ChatInbox from './ChatInbox';
import MyMarketplace from './MyMarketplace';
import { getStoredUser } from '../../utils/authStorage';
import { getChatMessages, getMyChats, sendChatMessage } from '../../utils/chatApi';
import { createContactRequest, getMyContactRequest, getOwnerContactDetails } from '../../utils/propertyApi';
import {
  createVisitRequest,
  getMyVisitRequest,
  getOwnerVisitRequests,
  updateVisitRequest,
} from '../../utils/visitRequestApi';
import { getOwnerContactRequests, updateContactRequest } from '../../utils/contactRequestApi';
import {
  getMyMarketplaceItems,
  getMyMarketplaceOffers,
  markMarketplaceItemSold,
  respondToMarketplaceOffer,
} from '../../utils/marketplaceApi';

const socketState = vi.hoisted(() => {
  const handlers = {};
  const socket = {
    on: vi.fn((event, handler) => {
      handlers[event] = handler;
      return socket;
    }),
    disconnect: vi.fn(),
  };
  return { handlers, socket, io: vi.fn(() => socket) };
});

vi.mock('socket.io-client', () => ({ io: socketState.io }));
vi.mock('../../components/common/Navbar', () => ({ default: () => null }));
vi.mock('../../components/common/Footer', () => ({ default: () => null }));
vi.mock('../../utils/authStorage', () => ({ getStoredUser: vi.fn() }));
vi.mock('../../utils/chatApi', () => ({
  getChatMessages: vi.fn(),
  getMyChats: vi.fn(),
  sendChatMessage: vi.fn(),
}));
vi.mock('../../utils/propertyApi', () => ({
  createContactRequest: vi.fn(),
  getMyContactRequest: vi.fn(),
  getOwnerContactDetails: vi.fn(),
}));
vi.mock('../../utils/visitRequestApi', () => ({
  createVisitRequest: vi.fn(),
  getMyVisitRequest: vi.fn(),
  getOwnerVisitRequests: vi.fn(),
  updateVisitRequest: vi.fn(),
}));
vi.mock('../../utils/contactRequestApi', () => ({
  getOwnerContactRequests: vi.fn(),
  updateContactRequest: vi.fn(),
}));
vi.mock('../../utils/marketplaceApi', () => ({
  getMyMarketplaceItems: vi.fn(),
  getMyMarketplaceOffers: vi.fn(),
  markMarketplaceItemSold: vi.fn(),
  respondToMarketplaceOffer: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  Object.keys(socketState.handlers).forEach((event) => delete socketState.handlers[event]);
  socketState.socket.on.mockClear();
  getStoredUser.mockReturnValue({ id: 'tenant-id', token: 'tenant-token' });
  getMyContactRequest.mockResolvedValue(null);
  getOwnerContactDetails.mockResolvedValue(null);
  getMyVisitRequest.mockResolvedValue(null);
  getOwnerVisitRequests.mockResolvedValue([]);
  updateVisitRequest.mockResolvedValue({});
  getOwnerContactRequests.mockResolvedValue([]);
  updateContactRequest.mockResolvedValue({});
  getMyMarketplaceItems.mockResolvedValue([]);
  getMyMarketplaceOffers.mockResolvedValue([]);
  markMarketplaceItemSold.mockResolvedValue({});
  respondToMarketplaceOffer.mockResolvedValue({ _id: 'offer-1', amount: 900, status: 'accepted' });
  getMyChats.mockResolvedValue([{
    id: 'conversation-1',
    listingType: 'property',
    listingId: 'property-1',
    listingTitle: 'Sunny apartment',
    otherParticipant: { id: 'owner-id', fullName: 'Home Owner' },
    lastMessage: 'Is this available?',
    unreadCount: 0,
  }]);
  getChatMessages.mockResolvedValue([{
    id: 'message-1',
    senderId: 'owner-id',
    senderName: 'Home Owner',
    text: 'Yes, it is available.',
    createdAt: '2026-01-01T10:00:00.000Z',
  }]);
  sendChatMessage.mockResolvedValue({
    id: 'message-2',
    senderId: 'tenant-id',
    senderName: 'Home Seeker',
    text: 'Can I visit tomorrow?',
    createdAt: '2026-01-01T10:05:00.000Z',
  });
  createVisitRequest.mockResolvedValue({
    _id: 'visit-request-1',
    status: 'pending',
    visitAt: '2030-01-02T12:30:00.000Z',
  });
  createContactRequest.mockResolvedValue({ _id: 'contact-request-1', status: 'pending' });
});

test('loads a private conversation and lets the user send a reply', async () => {
  render(
    <MemoryRouter initialEntries={['/messages?conversation=conversation-1']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByText('Yes, it is available.')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Your message'), {
    target: { value: 'Can I visit tomorrow?' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));

  await waitFor(() => {
    expect(sendChatMessage).toHaveBeenCalledWith('conversation-1', 'Can I visit tomorrow?');
    expect(screen.getByText('Can I visit tomorrow?')).toBeInTheDocument();
  });
});

test('lets a marketplace seller accept an offer from its conversation', async () => {
  getStoredUser.mockReturnValue({ id: 'seller-id', token: 'seller-token', role: 'tenant' });
  getMyChats.mockResolvedValue([{
    id: 'marketplace-conversation',
    listingType: 'marketplace',
    listingId: 'item-1',
    listingTitle: 'Study desk',
    otherParticipant: { id: 'buyer-id', fullName: 'Buyer' },
    lastMessage: "I'd like to offer ৳900 for Study desk.",
    unreadCount: 0,
  }]);
  getMyMarketplaceItems.mockResolvedValue([{
    _id: 'item-1',
    status: 'available',
    offers: [{ _id: 'offer-1', buyerId: 'buyer-id', amount: 900, status: 'pending' }],
  }]);

  render(
    <MemoryRouter initialEntries={['/messages?conversation=marketplace-conversation']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByText('৳900')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Accept offer' }));

  await waitFor(() => {
    expect(respondToMarketplaceOffer).toHaveBeenCalledWith(
      'item-1',
      'offer-1',
      { status: 'accepted' },
    );
    expect(screen.getByText('Sold')).toBeInTheDocument();
  });
  expect(screen.queryByRole('button', { name: 'Accept offer' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Reject offer' })).not.toBeInTheDocument();
});

test('shows offer actions for marketplace listings in My listings', async () => {
  getStoredUser.mockReturnValue({ id: 'seller-id', token: 'seller-token', role: 'tenant' });
  getMyMarketplaceItems.mockResolvedValue([{
    _id: 'item-1',
    title: 'Study desk',
    price: 1200,
    location: 'Dhanmondi',
    status: 'available',
    offers: [{ _id: 'offer-1', buyerName: 'Buyer', amount: 900, status: 'pending' }],
  }]);

  render(
    <MemoryRouter initialEntries={['/marketplace/my-listings']}>
      <Routes>
        <Route path="/marketplace/my-listings" element={<MyMarketplace />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByText('৳900')).toBeInTheDocument();
  expect(screen.getByText('pending')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Accept offer' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Reject offer' })).toBeInTheDocument();
});

test('shows new chat messages received through Socket.IO immediately', async () => {
  getChatMessages.mockResolvedValue([
    {
      id: 'message-1',
      senderId: 'owner-id',
      senderName: 'Home Owner',
      text: 'Yes, it is available.',
      createdAt: '2026-01-01T10:00:00.000Z',
    },
    {
      id: 'message-3',
      senderId: 'owner-id',
      senderName: 'Home Owner',
      text: 'New real-time reply',
      createdAt: '2026-01-01T10:10:00.000Z',
    },
  ]);
  render(
    <MemoryRouter initialEntries={['/messages?conversation=conversation-1']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );

  await screen.findByText('Yes, it is available.');
  expect(socketState.io).toHaveBeenCalledWith(
    'http://localhost:5000',
    { auth: { token: 'tenant-token' } },
  );
  await act(async () => {
    socketState.handlers['chat:new-message']({
      conversationId: 'conversation-1',
      message: {
        id: 'message-3',
        senderId: 'owner-id',
        senderName: 'Home Owner',
        text: 'New real-time reply',
        createdAt: '2026-01-01T10:10:00.000Z',
      },
    });
  });

  expect(screen.getByText('New real-time reply')).toBeInTheDocument();
});

test('lets a tenant request owner contact details from the conversation', async () => {
  getStoredUser.mockReturnValue({ id: 'tenant-id', token: 'tenant-token', role: 'tenant' });
  render(
    <MemoryRouter initialEntries={['/messages?property=property-1']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );

  const requestButton = await screen.findByRole('button', { name: 'Request contact' });
  await waitFor(() => {
    expect(getMyContactRequest).toHaveBeenCalledWith('property-1');
  });
  await act(async () => {
    await Promise.resolve();
  });
  fireEvent.click(requestButton);

  await waitFor(() => {
    expect(createContactRequest).toHaveBeenCalledWith('property-1');
    expect(screen.getByText('Request sent · awaiting response')).toBeInTheDocument();
  });
});

test('shows owner contact details in chat after a request is accepted', async () => {
  getStoredUser.mockReturnValue({ id: 'tenant-id', token: 'tenant-token', role: 'tenant' });
  getMyContactRequest.mockResolvedValue({ _id: 'contact-request-1', status: 'accepted' });
  getOwnerContactDetails.mockResolvedValue({
    fullName: 'Home Owner',
    occupation: 'Engineer',
    phone: '+880123456789',
    email: 'owner@example.com',
  });
  render(
    <MemoryRouter initialEntries={['/messages?property=property-1']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByText('owner@example.com')).toHaveAttribute('href', 'mailto:owner@example.com');
  expect(screen.getByText('+880123456789')).toHaveAttribute('href', 'tel:+880123456789');
});

test.each([
  ['Accept', 'accepted'],
  ['Reject', 'rejected'],
])('lets the property owner %s a contact request in its conversation', async (action, status) => {
  getStoredUser.mockReturnValue({ id: 'owner-id', token: 'owner-token', role: 'owner' });
  getMyChats.mockResolvedValue([{
    id: 'conversation-1',
    listingType: 'property',
    listingId: 'property-1',
    listingTitle: 'Sunny apartment',
    otherParticipant: { id: 'tenant-id', fullName: 'Home Seeker' },
    lastMessage: 'Please share your contact details.',
    unreadCount: 0,
  }]);
  getOwnerContactRequests.mockResolvedValue([{
    _id: 'contact-request-1',
    requesterId: 'tenant-id',
    requesterName: 'Home Seeker',
    status: 'pending',
    property: { _id: 'property-1' },
  }]);
  updateContactRequest.mockResolvedValue({
    _id: 'contact-request-1',
    status,
  });

  render(
    <MemoryRouter initialEntries={['/messages?conversation=conversation-1']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByText('Home Seeker requested your contact details.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: action }));

  await waitFor(() => {
    expect(updateContactRequest).toHaveBeenCalledWith('contact-request-1', status);
    expect(screen.getByText(`Contact request ${status}`)).toBeInTheDocument();
  });
});

test('lets a tenant request a property visit from the conversation', async () => {
  getStoredUser.mockReturnValue({ id: 'tenant-id', token: 'tenant-token', role: 'tenant' });
  render(
    <MemoryRouter initialEntries={['/messages?property=property-1']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );

  const visitDateTimeInput = await screen.findByLabelText('Requested date and time');
  fireEvent.change(visitDateTimeInput, {
    target: { value: '2030-01-02T12:30' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Request visit' }));

  await waitFor(() => {
    expect(createVisitRequest).toHaveBeenCalledWith(
      'property-1',
      new Date('2030-01-02T12:30').toISOString(),
    );
    expect(screen.getByText('Visit pending')).toBeInTheDocument();
  });
});

test.each([
  ['Accept', 'accepted'],
  ['Reject', 'rejected'],
])('lets the property owner %s a visit request in its conversation', async (action, status) => {
  getStoredUser.mockReturnValue({ id: 'owner-id', token: 'owner-token', role: 'owner' });
  getMyChats.mockResolvedValue([{
    id: 'conversation-1',
    listingType: 'property',
    listingId: 'property-1',
    listingTitle: 'Sunny apartment',
    otherParticipant: { id: 'tenant-id', fullName: 'Home Seeker' },
    lastMessage: 'Can I visit?',
    unreadCount: 0,
  }]);
  getOwnerVisitRequests.mockResolvedValue([
    {
      _id: 'another-visit',
      requesterId: 'another-tenant',
      status: 'pending',
      visitAt: '2030-01-03T12:30:00.000Z',
      requesterName: 'Another tenant',
      property: { _id: 'property-1' },
    },
    {
      _id: 'visit-request-1',
      requesterId: 'tenant-id',
      status: 'pending',
      visitAt: '2030-01-02T12:30:00.000Z',
      requesterName: 'Home Seeker',
      property: { _id: 'property-1' },
    },
  ]);
  updateVisitRequest.mockResolvedValue({
    _id: 'visit-request-1',
    status,
    visitAt: '2030-01-02T12:30:00.000Z',
  });

  render(
    <MemoryRouter initialEntries={['/messages?conversation=conversation-1']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByText('Visit pending')).toBeInTheDocument();
  expect(screen.getByText('Home Seeker requested a visit.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: action }));

  await waitFor(() => {
    expect(updateVisitRequest).toHaveBeenCalledWith('visit-request-1', status);
    expect(screen.getByText(`Visit ${status}`)).toBeInTheDocument();
  });
});

test('shows an empty inbox and redirects users without a session', async () => {
  getMyChats.mockResolvedValueOnce([]);
  render(
    <MemoryRouter initialEntries={['/messages']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByText('No messages yet')).toBeInTheDocument();
  expect(screen.getByText('Your inbox is ready')).toBeInTheDocument();

  getStoredUser.mockReturnValue(null);
  render(
    <MemoryRouter initialEntries={['/messages']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
        <Route path="/login" element={<h1>Login page</h1>} />
      </Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByRole('heading', { name: 'Login page' })).toBeInTheDocument();
});

test('reports inbox and conversation loading errors', async () => {
  getMyChats.mockRejectedValueOnce(new Error('Inbox unavailable.'));
  const inbox = render(
    <MemoryRouter initialEntries={['/messages']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('Inbox unavailable.');
  inbox.unmount();

  getMyChats.mockResolvedValueOnce([{
    id: 'conversation-1',
    listingType: 'property',
    listingId: 'property-1',
    listingTitle: 'Sunny apartment',
    otherParticipant: { id: 'owner-id', fullName: 'Home Owner' },
    lastMessage: '',
    unreadCount: 0,
  }]);
  getChatMessages.mockRejectedValueOnce(new Error('Conversation unavailable.'));
  render(
    <MemoryRouter initialEntries={['/messages?conversation=conversation-1']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('Conversation unavailable.');
  expect(screen.getByText('Start the conversation')).toBeInTheDocument();
});

test('falls back to periodic refresh and ignores malformed or duplicate socket messages', async () => {
  render(
    <MemoryRouter initialEntries={['/messages?conversation=conversation-1']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByText('Yes, it is available.')).toBeInTheDocument();
  const initialChatLoads = getMyChats.mock.calls.length;

  await act(async () => {
    socketState.handlers.connect_error();
    socketState.handlers['chat:new-message']({
      conversationId: 123,
      message: { id: 'invalid-message', text: 'Invalid event' },
    });
  });
  expect(screen.getByRole('status')).toHaveTextContent(/refresh periodically/i);
  expect(getMyChats).toHaveBeenCalledTimes(initialChatLoads);

  await act(async () => {
    socketState.handlers['chat:new-message']({
      conversationId: 'conversation-1',
      message: {
        id: 'message-1',
        senderId: 'owner-id',
        senderName: 'Home Owner',
        text: 'Duplicate message',
        createdAt: '2026-01-01T10:00:00.000Z',
      },
    });
  });
  await waitFor(() => expect(getMyChats).toHaveBeenCalledTimes(initialChatLoads + 1));
  expect(screen.queryByText('Duplicate message')).not.toBeInTheDocument();
  expect(screen.getAllByText('Yes, it is available.')).toHaveLength(1);
});

test('handles failed chat sends and refreshes without duplicating an existing message', async () => {
  getMyChats
    .mockResolvedValueOnce([{
      id: 'conversation-1',
      listingType: 'property',
      listingId: 'property-1',
      listingTitle: 'Sunny apartment',
      otherParticipant: { id: 'owner-id', fullName: 'Home Owner' },
      lastMessage: 'Is this available?',
      unreadCount: 0,
    }])
    .mockRejectedValueOnce(new Error('Inbox refresh failed.'));
  sendChatMessage
    .mockRejectedValueOnce(new Error('Message was not sent.'))
    .mockResolvedValueOnce({
      id: 'message-1',
      senderId: 'owner-id',
      senderName: 'Home Owner',
      text: 'Yes, it is available.',
      createdAt: '2026-01-01T10:00:00.000Z',
    });
  render(
    <MemoryRouter initialEntries={['/messages?conversation=conversation-1']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByText('Yes, it is available.');

  fireEvent.change(screen.getByLabelText('Your message'), { target: { value: 'First attempt' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Message was not sent.');

  fireEvent.change(screen.getByLabelText('Your message'), { target: { value: 'Retry' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(/Message sent\. Inbox refresh failed\./);
  expect(document.querySelectorAll('.chat-message')).toHaveLength(1);
});

test('retries rejected contact and visit requests and reports request failures', async () => {
  getStoredUser.mockReturnValue({ id: 'tenant-id', token: 'tenant-token', role: 'tenant' });
  getMyContactRequest.mockResolvedValue({ _id: 'contact-request-1', status: 'rejected' });
  getMyVisitRequest.mockResolvedValue({
    _id: 'visit-request-1',
    status: 'rejected',
    visitAt: 'not-a-date',
  });
  createContactRequest.mockRejectedValue(new Error('Contact request failed.'));
  createVisitRequest.mockRejectedValue(new Error('Visit request failed.'));

  render(
    <MemoryRouter initialEntries={['/messages?property=property-1']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByText('Invalid date')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Request contact again' }));
  expect(await screen.findByText('Contact request failed.')).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Requested date and time'), {
    target: { value: '2030-01-02T12:30' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Request another visit' }));
  expect(await screen.findByText('Visit request failed.')).toBeInTheDocument();
});

test('shows owner-contact errors after an accepted contact request', async () => {
  getStoredUser.mockReturnValue({ id: 'tenant-id', token: 'tenant-token', role: 'tenant' });
  getMyContactRequest.mockResolvedValue({ _id: 'contact-request-1', status: 'accepted' });
  getOwnerContactDetails.mockRejectedValue(new Error('Owner contact is unavailable.'));

  render(
    <MemoryRouter initialEntries={['/messages?property=property-1']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByRole('alert')).toHaveTextContent('Owner contact is unavailable.');
  expect(screen.getByText('Request accepted')).toBeInTheDocument();
});

test('selects the first conversation and shows safe fallbacks for missing profile details', async () => {
  getStoredUser.mockReturnValue({ id: 'tenant-id', token: 'tenant-token', role: 'tenant' });
  getMyChats.mockResolvedValue([{
    id: 'conversation-1',
    listingType: 'property',
    listingId: 'property-1',
    listingTitle: 'Sunny apartment',
    otherParticipant: { id: 'owner-id', fullName: '' },
    lastMessage: '',
    unreadCount: 2,
  }]);
  getChatMessages.mockResolvedValue([{
    id: 'message-invalid-time',
    senderId: 'owner-id',
    senderName: 'Home Owner',
    text: 'A message with an invalid timestamp.',
    createdAt: 'not-a-date',
  }]);
  getMyContactRequest.mockResolvedValue({ _id: 'contact-request-1', status: 'accepted' });
  getMyVisitRequest.mockResolvedValue({
    _id: 'visit-request-1',
    status: 'accepted',
    visitAt: '2030-01-02T12:30:00.000Z',
  });
  getOwnerContactDetails.mockResolvedValue({ fullName: 'Home Owner' });

  render(
    <MemoryRouter initialEntries={['/messages']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByText('A message with an invalid timestamp.')).toBeInTheDocument();
  expect(screen.getByText('Recently')).toBeInTheDocument();
  expect(screen.getByText('Start the conversation')).toBeInTheDocument();
  expect(screen.getAllByText('B')).toHaveLength(2);
  expect(await screen.findByText('Occupation not provided')).toBeInTheDocument();
  expect(screen.getByText('Phone not provided')).toBeInTheDocument();
  expect(screen.getByText('Email not provided')).toBeInTheDocument();
  expect(screen.getByText('Visit accepted').closest('.chat-visit-state')).toHaveClass('is-accepted');
});

test('shows contact and visit request loading errors from the listing', async () => {
  getStoredUser.mockReturnValue({ id: 'tenant-id', token: 'tenant-token', role: 'tenant' });
  getMyContactRequest.mockRejectedValue(new Error('Contact status unavailable.'));
  getMyVisitRequest.mockRejectedValue(new Error('Visit status unavailable.'));

  render(
    <MemoryRouter initialEntries={['/messages?property=property-1']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByText('Contact status unavailable.')).toBeInTheDocument();
  expect(screen.getByText('Visit status unavailable.')).toBeInTheDocument();
});

test('refreshes other conversations after socket disconnect and reports refresh errors', async () => {
  getMyChats
    .mockResolvedValueOnce([{
      id: 'conversation-1',
      listingType: 'property',
      listingId: 'property-1',
      listingTitle: 'Sunny apartment',
      otherParticipant: { id: 'owner-id', fullName: 'Home Owner' },
      lastMessage: 'Is this available?',
      unreadCount: 0,
    }])
    .mockRejectedValueOnce(new Error('Inbox refresh failed.'));
  render(
    <MemoryRouter initialEntries={['/messages?conversation=conversation-1']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByText('Yes, it is available.');

  await act(async () => {
    socketState.handlers.disconnect();
    socketState.handlers['chat:new-message']({
      conversationId: 'another-conversation',
      message: { id: 'message-other', text: 'New message elsewhere' },
    });
  });

  expect(await screen.findByRole('alert')).toHaveTextContent('Inbox refresh failed.');
  expect(screen.getByRole('status')).toHaveTextContent(/refresh periodically/i);
});

test('rejects marketplace offers and keeps remaining pending offers available', async () => {
  getStoredUser.mockReturnValue({ id: 'seller-id', token: 'seller-token', role: 'tenant' });
  getMyChats.mockResolvedValue([{
    id: 'marketplace-conversation',
    listingType: 'marketplace',
    listingId: 'item-1',
    listingTitle: 'Study desk',
    otherParticipant: { id: 'buyer-id', fullName: 'Buyer' },
    lastMessage: 'Offer for Study desk.',
    unreadCount: 0,
  }]);
  getMyMarketplaceItems.mockResolvedValue([{
    _id: 'item-1',
    status: 'available',
    offers: [
      { _id: 'offer-1', buyerId: 'buyer-id', amount: 900, status: 'pending' },
      { _id: 'offer-2', buyerId: 'buyer-id', amount: 850, status: 'pending' },
      { _id: 'offer-3', buyerId: 'other-buyer', amount: 800, status: 'pending' },
    ],
  }]);
  respondToMarketplaceOffer.mockResolvedValue({
    _id: 'offer-1',
    buyerId: 'buyer-id',
    amount: 900,
    status: 'rejected',
  });

  render(
    <MemoryRouter initialEntries={['/messages?conversation=marketplace-conversation']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByText('৳900')).toBeInTheDocument();
  expect(screen.queryByText('৳800')).not.toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'Reject offer' })[0]);
  await waitFor(() => {
    expect(respondToMarketplaceOffer).toHaveBeenCalledWith(
      'item-1',
      'offer-1',
      { status: 'rejected' },
    );
    expect(screen.getByText('rejected')).toBeInTheDocument();
  });
  expect(screen.getByText('pending')).toBeInTheDocument();
});

test('reports marketplace offer loading and response errors', async () => {
  getMyChats.mockResolvedValue([{
    id: 'marketplace-conversation',
    listingType: 'marketplace',
    listingId: 'item-1',
    listingTitle: 'Study desk',
    otherParticipant: { id: 'buyer-id', fullName: 'Buyer' },
    lastMessage: 'Offer for Study desk.',
    unreadCount: 0,
  }]);
  getMyMarketplaceItems.mockRejectedValueOnce(new Error('Offers could not be loaded.'));
  const firstRender = render(
    <MemoryRouter initialEntries={['/messages?conversation=marketplace-conversation']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('Offers could not be loaded.');
  firstRender.unmount();

  getMyMarketplaceItems.mockResolvedValueOnce([{
    _id: 'item-1',
    status: 'available',
    offers: [{ _id: 'offer-1', buyerId: 'buyer-id', amount: 900, status: 'pending' }],
  }]);
  respondToMarketplaceOffer.mockRejectedValueOnce(new Error('Offer response failed.'));
  render(
    <MemoryRouter initialEntries={['/messages?conversation=marketplace-conversation']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Accept offer' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Offer response failed.');
});

test('shows sold marketplace listings without actions and hides offers when no item matches', async () => {
  getMyChats.mockResolvedValue([{
    id: 'marketplace-conversation',
    listingType: 'marketplace',
    listingId: 'item-1',
    listingTitle: 'Study desk',
    otherParticipant: { id: 'buyer-id', fullName: 'Buyer' },
    lastMessage: 'Offer for Study desk.',
    unreadCount: 0,
  }]);
  getMyMarketplaceItems.mockResolvedValueOnce([{ _id: 'item-1', status: 'sold' }]);
  const soldRender = render(
    <MemoryRouter initialEntries={['/messages?conversation=marketplace-conversation']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByText('Sold')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Accept offer' })).not.toBeInTheDocument();
  soldRender.unmount();

  getMyMarketplaceItems.mockResolvedValueOnce([]);
  render(
    <MemoryRouter initialEntries={['/messages?conversation=marketplace-conversation']}>
      <Routes>
        <Route path="/messages" element={<ChatInbox />} />
      </Routes>
    </MemoryRouter>,
  );
  await waitFor(() => expect(getMyMarketplaceItems).toHaveBeenCalledTimes(2));
  expect(screen.queryByRole('region', { name: 'Offers for this item' })).not.toBeInTheDocument();
});
