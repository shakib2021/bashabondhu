import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import SellMarketplaceItem from './SellMarketplaceItem';
import { getStoredUser } from '../../utils/authStorage';
import { createMarketplaceItem } from '../../utils/marketplaceApi';

vi.mock('../../components/common/Navbar', () => ({ default: () => null }));
vi.mock('../../components/common/Footer', () => ({ default: () => null }));
vi.mock('../../utils/authStorage', () => ({ getStoredUser: vi.fn() }));
vi.mock('../../utils/marketplaceApi', () => ({ createMarketplaceItem: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  getStoredUser.mockReturnValue({ token: 'seller-token' });
  createMarketplaceItem.mockResolvedValue({ _id: 'item-1' });
});

function renderSellPage() {
  return render(
    <MemoryRouter initialEntries={['/marketplace/sell']}>
      <Routes>
        <Route path="/marketplace/sell" element={<SellMarketplaceItem />} />
        <Route path="/marketplace/items/:itemId" element={<p>Listing published</p>} />
        <Route path="/login" element={<p>Sign in required</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

function sizedImage(name, size) {
  const file = new File(['image'], name, { type: 'image/png' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

function fillListingForm() {
  fireEvent.change(screen.getByLabelText('Item name'), { target: { value: 'Study desk' } });
  fireEvent.change(screen.getByLabelText('Description (optional)'), {
    target: { value: 'Solid wood, good condition.' },
  });
  fireEvent.change(screen.getByLabelText('Price (৳)'), { target: { value: '2500' } });
  fireEvent.change(screen.getByLabelText('Location'), { target: { value: 'Uttara, Dhaka' } });
}

test('redirects signed-out visitors to sign in', () => {
  getStoredUser.mockReturnValue(null);

  renderSellPage();

  expect(screen.getByText('Sign in required')).toBeInTheDocument();
});

test('validates photo count, individual size, and aggregate size', () => {
  renderSellPage();
  const input = screen.getByLabelText(/Photos/);

  fireEvent.change(input, {
    target: { files: Array.from({ length: 7 }, (_, index) => sizedImage(`${index}.png`, 10)) },
  });
  expect(screen.getByRole('alert')).toHaveTextContent('Choose up to 6 photos.');

  fireEvent.change(input, {
    target: { files: [sizedImage('large.png', 5 * 1024 * 1024 + 1)] },
  });
  expect(screen.getByRole('alert')).toHaveTextContent('Each photo must be 5 MB or smaller.');

  fireEvent.change(input, {
    target: {
      files: [
        sizedImage('one.png', 4 * 1024 * 1024),
        sizedImage('two.png', 4 * 1024 * 1024),
        sizedImage('three.png', 4 * 1024 * 1024 + 1),
      ],
    },
  });
  expect(screen.getByRole('alert')).toHaveTextContent('Your photos must total 12 MB or less.');
});

test('publishes the listing details and selected photos then opens the listing', async () => {
  renderSellPage();
  fillListingForm();
  const image = new File(['photo'], 'desk.png', { type: 'image/png' });
  fireEvent.change(screen.getByLabelText(/Photos/), { target: { files: [image] } });

  expect(screen.getByText('1 photo selected')).toBeInTheDocument();
  fireEvent.submit(screen.getByRole('button', { name: 'Publish listing' }).closest('form'));

  expect(await screen.findByText('Listing published')).toBeInTheDocument();
  expect(createMarketplaceItem).toHaveBeenCalledWith({
    title: 'Study desk',
    description: 'Solid wood, good condition.',
    price: 2500,
    condition: 'Good',
    location: 'Uttara, Dhaka',
  }, [image]);
});

test('shows a publish error and allows the user to retry', async () => {
  createMarketplaceItem.mockRejectedValueOnce(new Error('Could not save this listing.'));
  renderSellPage();
  fillListingForm();
  fireEvent.submit(screen.getByRole('button', { name: 'Publish listing' }).closest('form'));

  expect(await screen.findByRole('alert')).toHaveTextContent('Could not save this listing.');
  expect(screen.getByRole('button', { name: 'Publish listing' })).toBeEnabled();
});
