import { vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import MarketplaceItemDetails from './MarketplaceItemDetails';
import { saveUserProfile } from '../../utils/authStorage';
import {
  createMarketplaceOrder,
  createMarketplaceComment,
  createMarketplaceCommentReply,
  createMarketplaceOffer,
  getMyMarketplaceOrder,
  getMarketplaceItem,
} from '../../utils/marketplaceApi';
import { startChat } from '../../utils/chatApi';

vi.mock('../../utils/marketplaceApi', () => ({
  createMarketplaceOrder: vi.fn(),
  createMarketplaceComment: vi.fn(),
  createMarketplaceCommentReply: vi.fn(),
  createMarketplaceOffer: vi.fn(),
  getMyMarketplaceOrder: vi.fn(),
  getMarketplaceItem: vi.fn(),
}));

vi.mock('../../utils/chatApi', () => ({
  startChat: vi.fn(),
}));

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  saveUserProfile(
    { id: 'buyer-id', email: 'buyer@example.com' },
    { fullName: 'Buyer' },
    'tenant',
    'buyer-token',
  );
  getMarketplaceItem.mockResolvedValue({
    _id: 'item-id',
    sellerId: 'seller-id',
    sellerName: 'Seller',
    title: 'Desk lamp',
    description: 'Works well.',
    price: 1200,
    condition: 'Good',
    location: 'Dhanmondi',
    status: 'available',
    images: [],
    comments: [],
  });
  createMarketplaceComment.mockResolvedValue({
    _id: 'comment-id',
    author: 'Buyer',
    text: 'Is pickup available?',
    replies: [],
  });
  createMarketplaceCommentReply.mockResolvedValue({
    _id: 'reply-id',
    author: 'Buyer',
    text: 'Thanks!',
  });
  createMarketplaceOrder.mockResolvedValue({ _id: 'order-id', status: 'pending', amount: 1200 });
  getMyMarketplaceOrder.mockResolvedValue(null);
  createMarketplaceOffer.mockResolvedValue({ amount: 900 });
  startChat.mockResolvedValue({ id: 'conversation-id' });
});

test('creates an offer and starts a product conversation with the offered amount', async () => {
  render(
    <MemoryRouter initialEntries={['/marketplace/items/item-id']}>
      <Routes>
        <Route path="/marketplace/items/:itemId" element={<MarketplaceItemDetails />} />
        <Route path="/messages" element={<p>Conversation opened</p>} />
      </Routes>
    </MemoryRouter>,
  );

  await screen.findByRole('heading', { name: 'Desk lamp' });
  fireEvent.change(screen.getByLabelText('Your offer (৳)'), { target: { value: '900' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send offer' }));

  expect(await screen.findByText('Conversation opened')).toBeInTheDocument();
  expect(createMarketplaceOffer).toHaveBeenCalledWith('item-id', { amount: 900 });
  expect(startChat).toHaveBeenCalledWith(
    'marketplace',
    'item-id',
    "I'd like to offer ৳900 for Desk lamp.",
  );
});

test('places an order, starts a seller chat, and shows the pending order state', async () => {
  render(
    <MemoryRouter initialEntries={['/marketplace/items/item-id']}>
      <Routes>
        <Route path="/marketplace/items/:itemId" element={<MarketplaceItemDetails />} />
        <Route path="/messages" element={<p>Conversation opened</p>} />
      </Routes>
    </MemoryRouter>,
  );

  await screen.findByRole('heading', { name: 'Desk lamp' });
  fireEvent.click(screen.getByRole('button', { name: 'Place order' }));

  expect(await screen.findByText(/Your order request was sent/)).toBeInTheDocument();
  expect(createMarketplaceOrder).toHaveBeenCalledWith('item-id');
  expect(startChat).toHaveBeenCalledWith(
    'marketplace',
    'item-id',
    'I placed an order request for Desk lamp. Can we arrange payment and pickup?',
  );
  expect(screen.getByRole('button', { name: 'Order request sent' })).toBeDisabled();
  expect(screen.getByRole('link', { name: 'Message the seller' })).toHaveAttribute(
    'href',
    '/messages?conversation=conversation-id',
  );
});

test('shows an existing pending order without allowing a duplicate request', async () => {
  getMyMarketplaceOrder.mockResolvedValueOnce({ _id: 'order-id', status: 'pending' });
  render(
    <MemoryRouter initialEntries={['/marketplace/items/item-id']}>
      <Routes>
        <Route path="/marketplace/items/:itemId" element={<MarketplaceItemDetails />} />
      </Routes>
    </MemoryRouter>,
  );

  const placeOrderButton = await screen.findByRole('button', { name: 'Order request sent' });
  expect(placeOrderButton).toBeDisabled();
  expect(screen.getByText('Your order request is awaiting the seller’s response.')).toBeInTheDocument();
  expect(createMarketplaceOrder).not.toHaveBeenCalled();
});

test('offers private seller chat alongside public comments and replies', async () => {
  render(
    <MemoryRouter initialEntries={['/marketplace/items/item-id']}>
      <Routes>
        <Route path="/marketplace/items/:itemId" element={<MarketplaceItemDetails />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByRole('heading', { name: 'Desk lamp' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Message Seller' })).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Share a question or comment'), {
    target: { value: 'Is pickup available?' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Post comment' }));

  expect(await screen.findByText('Is pickup available?')).toBeInTheDocument();
  await waitFor(() => {
    expect(createMarketplaceComment).toHaveBeenCalledWith('item-id', 'Is pickup available?');
  });

  fireEvent.click(screen.getByRole('button', { name: 'Reply' }));
  fireEvent.change(screen.getByLabelText('Reply to Buyer'), { target: { value: 'Thanks!' } });
  fireEvent.click(screen.getByRole('button', { name: 'Post reply' }));

  await waitFor(() => {
    expect(createMarketplaceCommentReply).toHaveBeenCalledWith('item-id', 'comment-id', 'Thanks!');
    expect(screen.getByText('Thanks!')).toBeInTheDocument();
  });

  fireEvent.change(screen.getByLabelText('Your message to Seller'), {
    target: { value: 'Could I pick this up today?' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
  await waitFor(() => {
    expect(startChat).toHaveBeenCalledWith('marketplace', 'item-id', 'Could I pick this up today?');
  });
});

test('shows a useful notice when an offer is rejected or cannot start a conversation', async () => {
  createMarketplaceOffer.mockRejectedValueOnce(new Error('Offers are paused.'));
  render(
    <MemoryRouter initialEntries={['/marketplace/items/item-id']}>
      <Routes>
        <Route path="/marketplace/items/:itemId" element={<MarketplaceItemDetails />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByRole('heading', { name: 'Desk lamp' });
  fireEvent.change(screen.getByLabelText('Your offer (৳)'), { target: { value: '800' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send offer' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Offers are paused.');
  expect(startChat).not.toHaveBeenCalled();

  createMarketplaceOffer.mockResolvedValueOnce({ amount: 800 });
  startChat.mockRejectedValueOnce(new Error('Chat service is unavailable.'));
  fireEvent.click(screen.getByRole('button', { name: 'Send offer' }));
  expect(await screen.findByRole('status')).toHaveTextContent(
    'Your offer was sent, but a conversation could not be started: Chat service is unavailable.',
  );
});

test('shows the sign-in prompt for visitors and an owner notice on the seller’s own item', async () => {
  localStorage.clear();
  const visitorRender = render(
    <MemoryRouter initialEntries={['/marketplace/items/item-id']}>
      <Routes>
        <Route path="/marketplace/items/:itemId" element={<MarketplaceItemDetails />} />
      </Routes>
    </MemoryRouter>,
  );

  await screen.findByRole('heading', { name: 'Desk lamp' });
  expect(screen.getByRole('link', { name: 'Sign in to continue' })).toHaveAttribute(
    'href',
    '/login',
  );
  expect(screen.getByText(/to join the conversation/)).toBeInTheDocument();
  visitorRender.unmount();

  saveUserProfile(
    { id: 'seller-id', email: 'seller@example.com' },
    { fullName: 'Seller' },
    'tenant',
    'seller-token',
  );
  getMarketplaceItem.mockResolvedValueOnce({
    _id: 'item-id',
    sellerId: 'seller-id',
    title: 'Desk lamp',
    price: 1200,
    status: 'sold',
    images: ['https://example.com/lamp.png'],
    comments: [],
  });
  const { unmount } = render(
    <MemoryRouter initialEntries={['/marketplace/items/item-id']}>
      <Routes>
        <Route path="/marketplace/items/:itemId" element={<MarketplaceItemDetails />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByText('Sold')).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Desk lamp, view 1' })).toHaveAttribute(
    'src',
    'https://example.com/lamp.png',
  );
  expect(screen.queryByRole('heading', { name: 'Make an offer' })).not.toBeInTheDocument();
  expect(screen.getByText('This is your listing. Respond to buyer offers from your messages.')).toBeInTheDocument();
  unmount();
});

test('keeps existing comments visible when posting a comment or reply fails', async () => {
  getMarketplaceItem.mockResolvedValueOnce({
    _id: 'item-id',
    sellerId: 'seller-id',
    sellerName: 'Seller',
    title: 'Desk lamp',
    price: 1200,
    condition: 'Good',
    location: 'Dhanmondi',
    status: 'available',
    images: [],
    comments: [{
      _id: 'comment-id',
      author: 'Buyer',
      text: 'Is pickup available?',
      createdAt: '',
      replies: [{ author: 'Seller', text: 'Yes, this week.', createdAt: '' }],
    }],
  });
  createMarketplaceComment.mockRejectedValueOnce(new Error('Comment could not be posted.'));
  createMarketplaceCommentReply.mockRejectedValueOnce(new Error('Reply could not be posted.'));
  render(
    <MemoryRouter initialEntries={['/marketplace/items/item-id']}>
      <Routes>
        <Route path="/marketplace/items/:itemId" element={<MarketplaceItemDetails />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findAllByText('Recently')).toHaveLength(2);
  expect(screen.getByText('Yes, this week.')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Share a question or comment'), {
    target: { value: 'A new question' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Post comment' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Comment could not be posted.');

  fireEvent.click(screen.getByRole('button', { name: 'Reply' }));
  fireEvent.change(screen.getByLabelText('Reply to Buyer'), { target: { value: 'A reply' } });
  fireEvent.click(screen.getByRole('button', { name: 'Post reply' }));
  expect(await screen.findByText('Reply could not be posted.')).toBeInTheDocument();
  expect(screen.getByText('Is pickup available?')).toBeInTheDocument();
});
