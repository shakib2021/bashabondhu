import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import ChatComposer from './ChatComposer';
import { getStoredUser } from '../../utils/authStorage';
import { startChat } from '../../utils/chatApi';

vi.mock('../../utils/authStorage', () => ({ getStoredUser: vi.fn() }));
vi.mock('../../utils/chatApi', () => ({ startChat: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  getStoredUser.mockReturnValue({ token: 'tenant-token' });
  startChat.mockResolvedValue({ id: 'conversation 1' });
});

function renderComposer() {
  return render(
    <MemoryRouter initialEntries={['/properties/property-1']}>
      <Routes>
        <Route
          path="/properties/property-1"
          element={(
            <ChatComposer
              listingType="property"
              listingId="property-1"
              listingTitle="Sunny apartment"
              recipientName="Owner"
              returnTo="/properties/property-1"
            />
          )}
        />
        <Route path="/messages" element={<p>Conversation opened</p>} />
        <Route path="/login" element={<p>Sign in page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

test('prompts visitors to sign in and does not send an empty message', () => {
  getStoredUser.mockReturnValue(null);
  const { unmount } = renderComposer();
  expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
  unmount();

  getStoredUser.mockReturnValue({ token: 'tenant-token' });
  renderComposer();
  fireEvent.submit(screen.getByLabelText('Your message to Owner').closest('form'));
  expect(startChat).not.toHaveBeenCalled();
});

test('sends a trimmed message and navigates to its conversation', async () => {
  let resolveChat;
  startChat.mockReturnValueOnce(new Promise((resolve) => {
    resolveChat = resolve;
  }));
  renderComposer();
  const input = screen.getByLabelText('Your message to Owner');
  fireEvent.change(input, { target: { value: '  Is the apartment available?  ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
  expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled();
  resolveChat({ id: 'conversation 1' });

  expect(await screen.findByText('Conversation opened')).toBeInTheDocument();
  expect(startChat).toHaveBeenCalledWith('property', 'property-1', 'Is the apartment available?');
});

test('shows a fallback error when the chat request fails without a message', async () => {
  startChat.mockRejectedValueOnce({});
  renderComposer();
  fireEvent.change(screen.getByLabelText('Your message to Owner'), {
    target: { value: 'I have a question.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Could not send your message.');
});
