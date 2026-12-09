import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { getAdminPosts, getAdminReports, removeAdminPost, updateAdminReport } from '../utils/adminApi';
import {
  getAdminOwnerVerifications,
  getOwnerVerificationDocument,
  reviewOwnerVerification,
} from '../utils/ownerVerificationApi';
import AdminPosts from './AdminPosts';
import AdminReports from './AdminReports';
import OwnerVerifications from './OwnerVerifications';

vi.mock('../utils/adminApi', () => ({
  getAdminPosts: vi.fn(),
  getAdminReports: vi.fn(),
  removeAdminPost: vi.fn(),
  updateAdminReport: vi.fn(),
}));

vi.mock('../utils/ownerVerificationApi', () => ({
  getAdminOwnerVerifications: vi.fn(),
  getOwnerVerificationDocument: vi.fn(),
  reviewOwnerVerification: vi.fn(),
}));

const postList = [
  {
    id: 'post-1',
    title: 'Sunny apartment',
    city: 'Dhaka',
    location: 'Dhanmondi',
    owner: { fullName: 'Rina Owner', email: 'rina@example.com' },
    monthlyRent: 25000,
    status: 'Available',
    createdAt: '2026-01-02T00:00:00.000Z',
  },
  {
    id: 'post-2',
    title: 'Quiet room',
    city: 'Dhaka',
    location: '',
    owner: { fullName: '', email: 'owner@example.com' },
    monthlyRent: 18000,
    status: 'Rented',
  },
];

const reports = [
  {
    id: 'report-1',
    propertyId: 'property-1',
    propertyTitle: 'Sunny apartment',
    category: 'misleading-details',
    details: 'The rent is incorrect.',
    status: 'pending',
    createdAt: '2026-01-03T00:00:00.000Z',
  },
  {
    id: 'report-2',
    propertyId: 'property-2',
    propertyTitle: '',
    category: 'spam',
    details: '',
    status: 'reviewed',
  },
];

const verification = {
  id: 'verification-1',
  owner: { fullName: 'Rina Owner', email: 'rina@example.com' },
  submittedAt: '2026-01-04T00:00:00.000Z',
  nidName: 'Rina Rahman',
  nidNumber: '1234567890',
};

const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

beforeEach(() => {
  vi.clearAllMocks();
  getAdminPosts.mockResolvedValue(postList);
  removeAdminPost.mockResolvedValue({});
  getAdminReports.mockResolvedValue(reports);
  updateAdminReport.mockResolvedValue({});
  getAdminOwnerVerifications.mockResolvedValue([verification]);
  getOwnerVerificationDocument.mockResolvedValue(new Blob(['NID image']));
  reviewOwnerVerification.mockResolvedValue({});
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn((blob) => `blob:${blob.size}`),
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: vi.fn(),
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  if (originalCreateObjectURL) {
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: originalCreateObjectURL });
  } else {
    delete URL.createObjectURL;
  }
  if (originalRevokeObjectURL) {
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: originalRevokeObjectURL });
  } else {
    delete URL.revokeObjectURL;
  }
});

test('searches published posts across location and owner fields', async () => {
  render(<AdminPosts />);

  expect(await screen.findByText('Sunny apartment')).toBeInTheDocument();
  expect(screen.getByText('2 posts')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search posts' }), {
    target: { value: 'RINA@EXAMPLE.COM' },
  });

  expect(screen.getByText('1 posts')).toBeInTheDocument();
  expect(screen.getByText('Sunny apartment')).toBeInTheDocument();
  expect(screen.queryByText('Quiet room')).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search posts' }), {
    target: { value: 'not found' },
  });
  expect(screen.getByText('No posts match your search.')).toBeInTheDocument();
});

test('shows and removes buy and sell posts', async () => {
  getAdminPosts.mockResolvedValueOnce([{
    id: 'item-1',
    type: 'marketplace',
    title: 'Used chair',
    location: 'Dhanmondi',
    price: 3500,
    condition: 'Good',
    status: 'available',
    owner: { fullName: 'Rina Seller', email: 'rina@example.com' },
  }]);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  render(<AdminPosts />);

  expect(await screen.findByText('Used chair')).toBeInTheDocument();
  expect(screen.getByText('Buy & sell · Dhanmondi · Good')).toBeInTheDocument();
  expect(screen.getByText('৳3,500')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
  await waitFor(() => expect(removeAdminPost).toHaveBeenCalledWith('item-1', 'marketplace'));
  expect(screen.queryByText('Used chair')).not.toBeInTheDocument();
});

test('cancels post removal when declined and removes a post after confirmation', async () => {
  const confirm = vi.spyOn(window, 'confirm')
    .mockReturnValueOnce(false)
    .mockReturnValueOnce(true);
  render(<AdminPosts />);

  await screen.findByText('Sunny apartment');
  fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[0]);
  expect(removeAdminPost).not.toHaveBeenCalled();

  fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[0]);
  await waitFor(() => expect(removeAdminPost).toHaveBeenCalledWith('post-1', 'property'));
  expect(screen.queryByText('Sunny apartment')).not.toBeInTheDocument();
  expect(screen.getByText('Quiet room')).toBeInTheDocument();
  confirm.mockRestore();
});

test('shows post loading failures and removal errors', async () => {
  getAdminPosts.mockRejectedValueOnce(new Error('Posts are unavailable.'));
  const { unmount } = render(<AdminPosts />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Posts are unavailable.');
  expect(screen.getByText('Posts could not be loaded.')).toBeInTheDocument();
  unmount();

  getAdminPosts.mockResolvedValueOnce([postList[0]]);
  removeAdminPost.mockRejectedValueOnce(new Error('Removal failed.'));
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  render(<AdminPosts />);
  await screen.findByText('Sunny apartment');
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Removal failed.');
});

test('filters reports and records reviewed and dismissed outcomes', async () => {
  getAdminReports.mockResolvedValue([
    reports[0],
    { ...reports[0], id: 'report-3', propertyId: 'property-3', status: 'pending' },
    reports[1],
  ]);
  render(<AdminReports />);

  expect(await screen.findAllByText('Sunny apartment')).toHaveLength(2);
  expect(screen.getByText('2 reports')).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'Mark reviewed' })[0]);
  await waitFor(() => expect(updateAdminReport).toHaveBeenCalledWith('report-1', 'reviewed'));
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Mark reviewed' })).toHaveLength(1));
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  await waitFor(() => expect(updateAdminReport).toHaveBeenCalledWith('report-3', 'dismissed'));

  fireEvent.change(screen.getByRole('combobox', { name: 'Filter reports' }), { target: { value: 'all' } });
  expect(screen.getByText('3 reports')).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: 'View listing' })[0]).toHaveAttribute('href', '/properties/property-1');
  expect(screen.getByText('Property report')).toBeInTheDocument();
  expect(screen.getByText(/Date unavailable/)).toBeInTheDocument();
  expect(screen.getByText('No additional details were provided.')).toBeInTheDocument();
});

test('shows empty report filters, load errors, and review errors', async () => {
  getAdminReports.mockResolvedValueOnce([]);
  const { unmount } = render(<AdminReports />);
  expect(await screen.findByText('There are no pending reports.')).toBeInTheDocument();
  unmount();

  getAdminReports.mockRejectedValueOnce(new Error('Reports are unavailable.'));
  render(<AdminReports />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Reports are unavailable.');
});

test('loads private NID images, requires a rejection reason, and approves a request', async () => {
  render(<OwnerVerifications />);

  expect(await screen.findByRole('img', { name: 'Front of submitted NID' })).toHaveAttribute('src', 'blob:9');
  expect(screen.getByRole('img', { name: 'Back of submitted NID' })).toBeInTheDocument();
  const rejectButton = screen.getByRole('button', { name: 'Reject' });
  expect(rejectButton).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Rejection reason (required to reject)'), {
    target: { value: 'The submitted name does not match.' },
  });
  expect(rejectButton).toBeEnabled();

  fireEvent.click(screen.getByRole('button', { name: 'Approve verification' }));
  await waitFor(() => {
    expect(reviewOwnerVerification).toHaveBeenCalledWith('verification-1', 'approve', 'The submitted name does not match.');
  });
  expect(await screen.findByText('There are no owner verifications waiting for review.')).toBeInTheDocument();
  expect(URL.revokeObjectURL).toHaveBeenCalled();
});

test('rejects a verification with the supplied reason and displays document errors', async () => {
  render(<OwnerVerifications />);
  await screen.findByRole('img', { name: 'Front of submitted NID' });
  fireEvent.change(screen.getByLabelText('Rejection reason (required to reject)'), {
    target: { value: 'Please upload a readable document.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
  await waitFor(() => {
    expect(reviewOwnerVerification).toHaveBeenCalledWith(
      'verification-1',
      'reject',
      'Please upload a readable document.',
    );
  });

  getAdminOwnerVerifications.mockResolvedValueOnce([verification]);
  getOwnerVerificationDocument.mockRejectedValueOnce(new Error('NID image unavailable.'));
  render(<OwnerVerifications />);
  expect(await screen.findByRole('alert')).toHaveTextContent('NID image unavailable.');
  expect(screen.getByRole('button', { name: 'Approve verification' })).toBeDisabled();
});

test('reports verification-list and review failures without hiding the request', async () => {
  getAdminOwnerVerifications.mockRejectedValueOnce(new Error('Verification queue unavailable.'));
  const { unmount } = render(<OwnerVerifications />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Verification queue unavailable.');
  unmount();

  getAdminOwnerVerifications.mockResolvedValueOnce([verification]);
  reviewOwnerVerification.mockRejectedValueOnce(new Error('Review failed.'));
  render(<OwnerVerifications />);
  await screen.findByRole('img', { name: 'Front of submitted NID' });
  fireEvent.click(screen.getByRole('button', { name: 'Approve verification' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Review failed.');
  expect(screen.getByRole('heading', { name: 'Rina Owner' })).toBeInTheDocument();
});
