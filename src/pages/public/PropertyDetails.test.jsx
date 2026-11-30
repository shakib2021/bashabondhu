import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import { getStoredUser } from '../../utils/authStorage';
import { startChat } from '../../utils/chatApi';
import {
  createPropertyComment,
  createPropertyCommentReply,
  getPublicProperty,
} from '../../utils/propertyApi';
import PropertyDetails from './PropertyDetails';

vi.mock('../../components/common/Navbar', () => ({ default: () => null }));
vi.mock('../../components/common/Footer', () => ({ default: () => null }));
vi.mock('../../utils/authStorage', () => ({ getStoredUser: vi.fn() }));
vi.mock('../../utils/propertyApi', () => ({
  createPropertyComment: vi.fn(),
  createPropertyCommentReply: vi.fn(),
  getPublicProperty: vi.fn(),
}));
vi.mock('../../utils/chatApi', () => ({
  startChat: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  getStoredUser.mockReturnValue({ token: 'tenant-token', role: 'tenant' });
  getPublicProperty.mockResolvedValue({
    _id: 'property-1',
    title: 'Sunny apartment',
    description: 'A bright place to call home.',
    accommodation_type: 'Apartment',
    city: 'Dhaka',
    location: 'Gulshan',
    monthly_rent: 25000,
    number_of_rooms: 2,
    bedrooms: 1,
    bathrooms: 1,
    facilities: [],
    images: [],
    gender: 'any',
    status: 'Available',
    rating: 0,
    comments: [],
    owner: { fullName: 'Property Owner' },
  });
  createPropertyComment.mockResolvedValue({
    _id: 'new-comment',
    author: 'Tenant',
    text: 'Is parking included?',
    replies: [],
  });
  createPropertyCommentReply.mockResolvedValue({
    _id: 'new-reply',
    author: 'Tenant',
    text: 'Thanks for the details.',
  });
});

test('lets a tenant start a private chat with a property owner', async () => {
  startChat.mockResolvedValue({ id: 'conversation-1' });
  render(
    <MemoryRouter initialEntries={['/properties/property-1']}>
      <Routes>
        <Route path="/properties/:propertyId" element={<PropertyDetails />} />
      </Routes>
    </MemoryRouter>,
  );

  await screen.findByRole('heading', { name: 'Sunny apartment' });
  expect(screen.queryByLabelText('Requested date and time')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Request contact' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Your message to Property Owner'), {
    target: { value: 'Is the home available next month?' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

  await waitFor(() => {
    expect(startChat).toHaveBeenCalledWith(
      'property',
      'property-1',
      'Is the home available next month?',
    );
  });
});

test('navigates property photos and shows listing details, comments, and replies', async () => {
  getPublicProperty.mockResolvedValueOnce({
    _id: 'property-1',
    title: 'Verified family home',
    description: 'A furnished home.',
    accommodation_type: 'House',
    city: 'Dhaka',
    location: 'Uttara',
    address: '12 Lake Road',
    monthly_rent: 40000,
    number_of_rooms: 4,
    bedrooms: 3,
    bathrooms: 2,
    facilities: ['Parking', 'Wi-Fi'],
    images: ['', 'https://example.com/front.jpg', 'https://example.com/room.jpg'],
    gender: 'women',
    status: 'Available',
    rating: 4.8,
    createdAt: 'invalid-date',
    comments: [{
      _id: 'comment-1',
      author: 'Helpful Tenant',
      text: 'Is parking available?',
      createdAt: 'invalid-date',
      replies: [{
        _id: 'reply-1',
        author: 'Owner',
        text: 'Yes, parking is included.',
        createdAt: '2026-01-03T00:00:00.000Z',
      }],
    }],
    owner: { id: 'owner-id', fullName: 'Verified Owner', isVerified: true },
  });
  createPropertyComment.mockResolvedValueOnce({
    _id: 'new-comment',
    author: 'Tenant',
    text: 'Is parking included?',
    replies: [],
  });

  render(
    <MemoryRouter initialEntries={['/properties/property-1']}>
      <Routes>
        <Route path="/properties/:propertyId" element={<PropertyDetails />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByRole('heading', { name: 'Verified family home' })).toBeInTheDocument();
  const gallery = screen.getByLabelText('Property photo gallery');
  expect(screen.getByRole('img', { name: 'Verified family home, 1 of 2' })).toHaveAttribute(
    'src',
    'https://example.com/front.jpg',
  );
  fireEvent.keyDown(gallery, { key: 'ArrowRight' });
  expect(screen.getByRole('img', { name: 'Verified family home, 2 of 2' })).toHaveAttribute(
    'src',
    'https://example.com/room.jpg',
  );
  fireEvent.keyDown(gallery, { key: 'ArrowLeft' });
  fireEvent.click(screen.getByRole('button', { name: 'Show property photo 2' }));
  expect(screen.getByText('2 / 2')).toBeInTheDocument();

  expect(screen.getByText(/Popular/)).toBeInTheDocument();
  expect(screen.getAllByText('Verified owner')).toHaveLength(2);
  expect(screen.getByText('Women')).toBeInTheDocument();
  expect(screen.getByText('12 Lake Road')).toBeInTheDocument();
  expect(screen.getByText('Parking')).toBeInTheDocument();
  expect(screen.getAllByText('Recently').length).toBeGreaterThan(0);
  expect(screen.getByText('Yes, parking is included.')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Reply' }));
  fireEvent.change(screen.getByLabelText('Reply to Helpful Tenant'), {
    target: { value: 'Thanks for the details.' },
  });
  fireEvent.submit(screen.getByRole('button', { name: 'Post reply' }).closest('form'));
  await waitFor(() => {
    expect(createPropertyCommentReply).toHaveBeenCalledWith(
      'property-1',
      'comment-1',
      'Thanks for the details.',
    );
  });
  expect(await screen.findByText('Thanks for the details.')).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Share a question or comment'), {
    target: { value: 'Is parking included?' },
  });
  fireEvent.submit(screen.getByRole('button', { name: 'Post comment' }).closest('form'));
  expect(await screen.findByText('Is parking included?')).toBeInTheDocument();
  expect(createPropertyComment).toHaveBeenCalledWith('property-1', 'Is parking included?');
});

test('shows a sign-in prompt and omits the chat composer for the listing owner', async () => {
  getStoredUser.mockReturnValue(null);
  getPublicProperty.mockResolvedValueOnce({
    _id: 'property-1',
    title: 'Sunny apartment',
    description: '',
    accommodation_type: 'Apartment',
    city: 'Dhaka',
    location: 'Gulshan',
    monthly_rent: 25000,
    number_of_rooms: 2,
    bedrooms: 1,
    bathrooms: 1,
    facilities: [],
    images: [],
    gender: 'men',
    status: 'Rented',
    rating: 0,
    comments: [],
    owner: { id: 'owner-id' },
  });
  const visitorRender = render(
    <MemoryRouter initialEntries={['/properties/property-1']}>
      <Routes>
        <Route path="/properties/:propertyId" element={<PropertyDetails />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByText('Sign in')).toBeInTheDocument();
  expect(screen.getByText('Men')).toBeInTheDocument();
  expect(screen.getByText('The owner has not added a description yet.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Send message' })).not.toBeInTheDocument();

  visitorRender.unmount();
  getStoredUser.mockReturnValue({ id: 'owner-id', token: 'owner-token', role: 'owner' });
  getPublicProperty.mockResolvedValueOnce({
    _id: 'property-1',
    title: 'Sunny apartment',
    description: 'A bright place.',
    accommodation_type: 'Apartment',
    city: 'Dhaka',
    location: 'Gulshan',
    monthly_rent: 25000,
    number_of_rooms: 2,
    bedrooms: 1,
    bathrooms: 1,
    facilities: [],
    images: [],
    gender: 'men',
    status: 'Available',
    rating: 0,
    comments: [],
    owner: { id: 'owner-id' },
  });
  render(
    <MemoryRouter initialEntries={['/properties/property-1']}>
      <Routes>
        <Route path="/properties/:propertyId" element={<PropertyDetails />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByRole('heading', { name: 'Sunny apartment' });
  expect(screen.queryByRole('button', { name: 'Send message' })).not.toBeInTheDocument();
});

test('reports property, comment, and reply failures to the visitor', async () => {
  getPublicProperty.mockRejectedValueOnce(new Error('Property service unavailable.'));
  const failedLoad = render(
    <MemoryRouter initialEntries={['/properties/property-1']}>
      <Routes>
        <Route path="/properties/:propertyId" element={<PropertyDetails />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('Property service unavailable.');
  failedLoad.unmount();

  getPublicProperty.mockResolvedValueOnce({
    _id: 'property-1',
    title: 'Sunny apartment',
    description: 'A bright place.',
    accommodation_type: 'Apartment',
    city: 'Dhaka',
    location: 'Gulshan',
    monthly_rent: 25000,
    number_of_rooms: 2,
    bedrooms: 1,
    bathrooms: 1,
    facilities: [],
    images: [],
    gender: 'any',
    status: 'Available',
    rating: 0,
    comments: [{ _id: 'comment-1', author: 'Tenant', text: 'Question?', replies: [] }],
    owner: { id: 'owner-id', fullName: 'Owner' },
  });
  createPropertyComment.mockRejectedValueOnce(new Error('Comment submission failed.'));
  createPropertyCommentReply.mockRejectedValueOnce(new Error('Reply submission failed.'));
  render(
    <MemoryRouter initialEntries={['/properties/property-1']}>
      <Routes>
        <Route path="/properties/:propertyId" element={<PropertyDetails />} />
      </Routes>
    </MemoryRouter>,
  );

  await screen.findByRole('heading', { name: 'Sunny apartment' });
  fireEvent.change(screen.getByLabelText('Share a question or comment'), {
    target: { value: 'Another question' },
  });
  fireEvent.submit(screen.getByRole('button', { name: 'Post comment' }).closest('form'));
  await waitFor(() => {
    expect(createPropertyComment).toHaveBeenCalledWith('property-1', 'Another question');
  });
  expect(await screen.findByRole('alert')).toHaveTextContent('Comment submission failed.');

  fireEvent.click(screen.getByRole('button', { name: 'Reply' }));
  fireEvent.change(screen.getByLabelText('Reply to Tenant'), { target: { value: 'A reply' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Post reply' }).closest('form'));
  await waitFor(() => {
    expect(createPropertyCommentReply).toHaveBeenCalledWith('property-1', 'comment-1', 'A reply');
  });
  expect(await screen.findByText('Reply submission failed.')).toBeInTheDocument();
});
