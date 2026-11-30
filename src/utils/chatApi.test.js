import { vi } from 'vitest';
import { getStoredUser } from './authStorage';
import { requestApi } from './apiClient';
import { getChatMessages, getMyChats, sendChatMessage, startChat } from './chatApi';

vi.mock('./authStorage', () => ({ getStoredUser: vi.fn() }));
vi.mock('./apiClient', () => ({ requestApi: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  getStoredUser.mockReturnValue({ token: 'chat-token' });
});

test('starts chats, loads inbox and messages, and sends a reply', async () => {
  requestApi
    .mockResolvedValueOnce({ conversation: { id: 'conversation-1' } })
    .mockResolvedValueOnce({ chats: [{ id: 'conversation-1' }] })
    .mockResolvedValueOnce({ messages: [{ id: 'message-1' }] })
    .mockResolvedValueOnce({ message: { id: 'message-2' } });

  await expect(startChat('marketplace', 'item/1', 'Interested')).resolves.toEqual({ id: 'conversation-1' });
  await expect(getMyChats()).resolves.toEqual([{ id: 'conversation-1' }]);
  await expect(getChatMessages('conversation/1')).resolves.toEqual([{ id: 'message-1' }]);
  await expect(sendChatMessage('conversation/1', 'Hello')).resolves.toEqual({ id: 'message-2' });

  expect(requestApi).toHaveBeenNthCalledWith(1, '/chats/start', {
    method: 'POST',
    token: 'chat-token',
    body: JSON.stringify({ listingType: 'marketplace', listingId: 'item/1', text: 'Interested' }),
  });
  expect(requestApi).toHaveBeenNthCalledWith(2, '/chats', { token: 'chat-token' });
  expect(requestApi).toHaveBeenNthCalledWith(3, '/chats/conversation%2F1/messages', { token: 'chat-token' });
  expect(requestApi).toHaveBeenNthCalledWith(4, '/chats/conversation%2F1/messages', {
    method: 'POST',
    token: 'chat-token',
    body: JSON.stringify({ text: 'Hello' }),
  });
});

test('rejects invalid chat and message collections and requires a session', async () => {
  requestApi
    .mockResolvedValueOnce({ chats: null })
    .mockResolvedValueOnce({ messages: null });
  await expect(getMyChats()).rejects.toThrow('The backend returned an invalid chat list.');
  await expect(getChatMessages('conversation-1')).rejects.toThrow(
    'The backend returned invalid chat messages.',
  );

  getStoredUser.mockReturnValue(null);
  await expect(startChat('property', 'property-1', 'Hello')).rejects.toThrow('Sign in to use chat.');
  await expect(getMyChats()).rejects.toThrow('Sign in to use chat.');
  await expect(getChatMessages('conversation-1')).rejects.toThrow('Sign in to use chat.');
  await expect(sendChatMessage('conversation-1', 'Hello')).rejects.toThrow('Sign in to use chat.');
});
