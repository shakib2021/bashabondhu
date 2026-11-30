import { vi } from 'vitest';
import { getStoredUser } from './authStorage';
import { requestApi } from './apiClient';
import { reportContent, reportProperty } from './propertyReportApi';

vi.mock('./authStorage', () => ({ getStoredUser: vi.fn() }));
vi.mock('./apiClient', () => ({ requestApi: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  getStoredUser.mockReturnValue({ token: 'user-token' });
});

test('submits property and content reports to their matching endpoints', async () => {
  requestApi
    .mockResolvedValueOnce({ report: { _id: 'property-report' } })
    .mockResolvedValueOnce({ report: { _id: 'comment-report' } })
    .mockResolvedValueOnce({ report: { _id: 'item-report' } })
    .mockResolvedValueOnce({ report: { _id: 'user-report' } });

  await expect(reportProperty('property/1', {
    category: 'scam',
    details: 'Incorrect rent.',
  })).resolves.toEqual({ _id: 'property-report' });
  await expect(reportContent({
    targetType: 'property-comment',
    targetId: 'comment/1',
    propertyId: 'property/1',
    category: 'spam',
    details: 'Repeated link.',
  })).resolves.toEqual({ _id: 'comment-report' });
  await expect(reportContent({
    targetType: 'marketplace-item',
    targetId: 'item/1',
    category: 'scam',
    details: 'Fake listing.',
  })).resolves.toEqual({ _id: 'item-report' });
  await expect(reportContent({
    targetType: 'user',
    targetId: 'user/1',
    category: 'harassment',
    details: 'Abusive messages.',
  })).resolves.toEqual({ _id: 'user-report' });

  expect(requestApi).toHaveBeenNthCalledWith(1, '/properties/property%2F1/reports', {
    method: 'POST',
    token: 'user-token',
    body: JSON.stringify({ category: 'scam', details: 'Incorrect rent.' }),
  });
  expect(requestApi).toHaveBeenNthCalledWith(2, '/properties/property%2F1/comments/comment%2F1/reports', {
    method: 'POST',
    token: 'user-token',
    body: JSON.stringify({ category: 'spam', details: 'Repeated link.' }),
  });
  expect(requestApi).toHaveBeenNthCalledWith(3, '/marketplace/items/item%2F1/reports', {
    method: 'POST',
    token: 'user-token',
    body: JSON.stringify({ category: 'scam', details: 'Fake listing.' }),
  });
  expect(requestApi).toHaveBeenNthCalledWith(4, '/users/user%2F1/reports', {
    method: 'POST',
    token: 'user-token',
    body: JSON.stringify({ category: 'harassment', details: 'Abusive messages.' }),
  });
});

test('rejects unsupported targets, missing sessions, and invalid confirmations', async () => {
  await expect(reportContent({
    targetType: 'unknown',
    targetId: 'target-1',
    category: 'other',
    details: '',
  })).rejects.toThrow('Choose a supported report target.');
  expect(requestApi).not.toHaveBeenCalled();

  requestApi
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce({});
  await expect(reportProperty('property-1', { category: 'scam', details: '' })).rejects.toThrow(
    'The backend returned an invalid report confirmation.',
  );
  await expect(reportContent({
    targetType: 'user',
    targetId: 'user-1',
    category: 'spam',
    details: '',
  })).rejects.toThrow('The backend returned an invalid report confirmation.');

  getStoredUser.mockReturnValue(null);
  await expect(reportProperty('property-1', { category: 'scam', details: '' })).rejects.toThrow(
    'Sign in to report a listing.',
  );
  await expect(reportContent({
    targetType: 'user',
    targetId: 'user-1',
    category: 'spam',
    details: '',
  })).rejects.toThrow('Sign in to submit a report.');
});
