import { getStoredUser } from './authStorage';
import { requestApi } from './apiClient';

/** Returns the signed-in chat session or prompts the user to sign in. */
function getSession() {
  const session = getStoredUser();
  if (!session?.token) {
    throw new Error('Sign in to use chat.');
  }
  return session;
}

/** Starts or reuses a conversation for a listing and its initial message. */
export async function startChat(listingType, listingId, text) {
  const session = getSession();
  const result = await requestApi('/chats/start', {
    method: 'POST',
    token: session.token,
    body: JSON.stringify({ listingType, listingId, text }),
  });
  return result.conversation;
}

/** Fetches the signed-in user's conversations. */
export async function getMyChats() {
  const session = getSession();
  const result = await requestApi('/chats', { token: session.token });
  if (!Array.isArray(result.chats)) {
    throw new Error('The backend returned an invalid chat list.');
  }
  return result.chats;
}

/** Fetches messages belonging to a conversation. */
export async function getChatMessages(conversationId) {
  const session = getSession();
  const result = await requestApi(`/chats/${encodeURIComponent(conversationId)}/messages`, {
    token: session.token,
  });
  if (!Array.isArray(result.messages)) {
    throw new Error('The backend returned invalid chat messages.');
  }
  return result.messages;
}

/** Sends a message to an existing conversation. */
export async function sendChatMessage(conversationId, text) {
  const session = getSession();
  const result = await requestApi(`/chats/${encodeURIComponent(conversationId)}/messages`, {
    method: 'POST',
    token: session.token,
    body: JSON.stringify({ text }),
  });
  return result.message;
}
