import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import MyMarketplace from './MyMarketplace';
import { getStoredUser } from '../../utils/authStorage';
import {
  getMyMarketplaceItems,
  getMyMarketplaceOrders,
  getMyMarketplaceOffers,
  markMarketplaceItemSold,
  respondToMarketplaceOrder,
} from '../../utils/marketplaceApi';

vi.mock('../../components/common/Navbar', () => ({ default: () => null }));
vi.mock('../../components/common/Footer', () => ({ default: () => null }));
vi.mock('../../utils/authStorage', () => ({ getStoredUser: vi.fn() }));
vi.mock('../../utils/marketplaceApi', () => ({
  getMyMarketplaceItems: vi.fn(),
  getMyMarketplaceOrders: vi.fn(),
  getMyMarketplaceOffers: vi.fn(),
  markMarketplaceItemSold: vi.fn(),
  respondToMarketplaceOrder: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  getStoredUser.mockReturnValue({ token: 'seller-token' });
  getMyMarketplaceItems.mockResolvedValue([]);
  getMyMarketplaceOrders.mockResolvedValue([]);
  getMyMarketplaceOffers.mockResolvedValue([]);
  markMarketplaceItemSold.mockResolvedValue({
    _id: 'desk-id',
    title: 'Study desk',
    price: 2500,
    location: 'Uttara',
    status: 'sold',
    offers: [],
  });
  respondToMarketplaceOrder.mockResolvedValue({
    order: { _id: 'order-id', status: 'accepted' },
    item: {
      _id: 'desk-id',
      title: 'Study desk',
      price: 2500,
      location: 'Uttara',
      status: 'sold',
      orders: [{ _id: 'order-id', buyerName: 'Amina', amount: 2500, status: 'accepted' }],
    },
  });
});

function renderWorkspace() {
  return render(
    <MemoryRouter initialEntries={['/marketplace/my-listings']}>
      <Routes>
        <Route path="/marketplace/my-listings" element={<MyMarketplace />} />
        <Route path="/login" element={<p>Sign in required</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

test('redirects signed-out visitors and shows empty sections for a seller with no activity', async () => {
  getStoredUser.mockReturnValue(null);
  const { unmount } = renderWorkspace();
  expect(screen.getByText('Sign in required')).toBeInTheDocument();
  unmount();

  getStoredUser.mockReturnValue({ token: 'seller-token' });
  renderWorkspace();
  expect(await screen.findByText(/You haven’t listed an item yet/)).toBeInTheDocument();
  expect(screen.getByText(/You haven’t made any offers yet/)).toBeInTheDocument();
  expect(screen.getByText(/You haven’t placed an order yet/)).toBeInTheDocument();
});

test('shows a load error with fallback text and retries the workspace request', async () => {
  getMyMarketplaceItems
    .mockRejectedValueOnce({})
    .mockResolvedValueOnce([]);
  renderWorkspace();

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not load your marketplace workspace.',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText(/You haven’t listed an item yet/)).toBeInTheDocument();
  expect(getMyMarketplaceItems).toHaveBeenCalledTimes(2);
});

test('shows buyer orders and lets sellers accept pending orders', async () => {
  getMyMarketplaceItems.mockResolvedValueOnce([{
    _id: 'desk-id',
    title: 'Study desk',
    price: 2500,
    location: 'Uttara',
    status: 'available',
    orders: [{ _id: 'order-id', buyerName: 'Amina', amount: 2500, status: 'pending' }],
  }]);
  getMyMarketplaceOrders.mockResolvedValueOnce([{
    item: { _id: 'chair-id', title: 'Reading chair', sellerName: 'Rahim' },
    order: { _id: 'buyer-order-id', amount: 1800, status: 'accepted' },
  }]);
  renderWorkspace();

  expect(await screen.findByRole('heading', { name: 'Reading chair' })).toBeInTheDocument();
  expect(screen.getByText('Contact the seller to arrange payment and pickup offline.')).toBeInTheDocument();
  expect(screen.getByText('Amina')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Accept order' }));

  expect(await screen.findByText('Sold')).toBeInTheDocument();
  expect(respondToMarketplaceOrder).toHaveBeenCalledWith(
    'desk-id',
    'order-id',
    { status: 'accepted' },
  );
});

test('shows listings and buyer offers, then marks an item sold while keeping it visible', async () => {
  getMyMarketplaceItems.mockResolvedValueOnce([
    {
      _id: 'desk-id',
      title: 'Study desk',
      price: 2500,
      location: 'Uttara',
      status: 'available',
      offers: [{ _id: 'offer-1', buyerName: 'Amina', amount: 2200, status: 'pending' }],
    },
    {
      _id: 'lamp-id',
      title: 'Desk lamp',
      price: 900,
      location: 'Mirpur',
      status: 'sold',
    },
  ]);
  getMyMarketplaceOffers.mockResolvedValueOnce([{
    item: { _id: 'chair-id', title: 'Reading chair', sellerName: 'Rahim' },
    offer: { _id: 'buyer-offer-1', amount: 1800, status: 'pending' },
  }]);
  renderWorkspace();

  const desk = await screen.findByRole('heading', { name: 'Study desk' });
  expect(desk).toBeInTheDocument();
  expect(screen.getByText('Amina')).toBeInTheDocument();
  expect(screen.getByText('Buyer offers (1)')).toBeInTheDocument();
  expect(screen.getByText('No offers yet.')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Reading chair' })).toBeInTheDocument();
  expect(screen.getByText('Seller: Rahim')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Mark as sold' }));
  expect(await screen.findByText('Sold')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Study desk' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Mark as sold' })).not.toBeInTheDocument();
  expect(markMarketplaceItemSold).toHaveBeenCalledWith('desk-id');
});

test('shows an action error when marking a listing sold fails', async () => {
  getMyMarketplaceItems.mockResolvedValueOnce([{
    _id: 'desk-id',
    title: 'Study desk',
    price: 2500,
    location: 'Uttara',
    status: 'available',
  }]);
  markMarketplaceItemSold.mockRejectedValueOnce(new Error('Could not update listing.'));
  renderWorkspace();

  await screen.findByRole('heading', { name: 'Study desk' });
  fireEvent.click(screen.getByRole('button', { name: 'Mark as sold' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not update listing.');
});

test('uses fallback text when marking a listing sold fails without an error message', async () => {
  getMyMarketplaceItems.mockResolvedValueOnce([{
    _id: 'desk-id',
    title: 'Study desk',
    price: 2500,
    location: 'Uttara',
    status: 'available',
  }]);
  markMarketplaceItemSold.mockRejectedValueOnce({});
  renderWorkspace();

  await screen.findByRole('heading', { name: 'Study desk' });
  fireEvent.click(screen.getByRole('button', { name: 'Mark as sold' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not mark this item as sold.');
});
