import { beforeEach, expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { getMyWatchlist } from '../../utils/watchlistApi';
import WatchlistPanel from './WatchlistPanel';

vi.mock('../../utils/watchlistApi', () => ({
  getMyWatchlist: vi.fn(),
}));

vi.mock('./WatchlistButton', () => ({
  default: ({ propertyId, onChange }) => (
    <>
      <button type="button" onClick={() => onChange(false)}>Remove saved home {propertyId}</button>
      <button type="button" onClick={() => onChange(true)}>Keep saved home {propertyId}</button>
    </>
  ),
}));

beforeEach(() => {
  vi.clearAllMocks();
  getMyWatchlist.mockResolvedValue([]);
});

function renderWatchlist() {
  return render(
    <MemoryRouter>
      <WatchlistPanel />
    </MemoryRouter>,
  );
}

test('shows an empty state and retries a failed watchlist load', async () => {
  getMyWatchlist
    .mockRejectedValueOnce(new Error('Watchlist service unavailable.'))
    .mockResolvedValueOnce([]);
  renderWatchlist();

  expect(await screen.findByRole('alert')).toHaveTextContent('Watchlist service unavailable.');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText(/No saved homes yet/)).toBeInTheDocument();
  expect(getMyWatchlist).toHaveBeenCalledTimes(2);
});

test('uses fallback text for load errors and keeps a property when it remains watched', async () => {
  getMyWatchlist
    .mockRejectedValueOnce({})
    .mockResolvedValueOnce([{
      id: 'property-3',
      title: 'Garden flat',
      location: 'Banani',
      city: 'Dhaka',
      monthly_rent: 30000,
    }]);
  renderWatchlist();

  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your watchlist.');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Garden flat')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Keep saved home property-3' }));
  expect(screen.getByText('Garden flat')).toBeInTheDocument();
});

test('shows saved home links and removes an item after it is unwatched', async () => {
  getMyWatchlist.mockResolvedValue([
    {
      _id: 'property-1',
      title: 'Sunny apartment',
      location: 'Dhanmondi',
      city: 'Dhaka',
      monthly_rent: 25000,
      images: ['https://example.com/property.jpg'],
    },
    {
      id: 'property-2',
      title: 'Quiet room',
      location: 'Gulshan',
      city: 'Dhaka',
      monthly_rent: 18000,
      images: [],
    },
  ]);
  renderWatchlist();

  expect(await screen.findByRole('link', { name: /Sunny apartment/ })).toHaveAttribute(
    'href',
    '/properties/property-1',
  );
  expect(screen.getByRole('link', { name: /Quiet room/ })).toHaveAttribute('href', '/properties/property-2');
  expect(screen.getByText('2')).toBeInTheDocument();
  expect(document.querySelector('.watchlist-card img')).toHaveAttribute(
    'src',
    'https://example.com/property.jpg',
  );

  fireEvent.click(screen.getByRole('button', { name: 'Remove saved home property-1' }));

  expect(screen.queryByText('Sunny apartment')).not.toBeInTheDocument();
  expect(screen.getByText('Quiet room')).toBeInTheDocument();
  expect(screen.getByText('1')).toBeInTheDocument();
});
