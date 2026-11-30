import { vi } from 'vitest';
import {
  createContactRequest,
  createProperty,
  createPropertyComment,
  createPropertyCommentReply,
  deleteProperty,
  getMyContactRequest,
  getMyProperties,
  getOwnerContactDetails,
  getPublicProperties,
  getPublicProperty,
  updateProperty,
} from './propertyApi';

const originalFetch = global.fetch;

beforeEach(() => {
  localStorage.setItem('bashabondhu.user', JSON.stringify({
    email: 'owner@example.com',
    role: 'owner',
    token: 'owner-token',
  }));
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      success: true,
      property: {
        _id: 'property-id',
        images: ['/api/property-images/property-id/photo-one', '/api/property-images/property-id/photo-two'],
      },
    }),
  });
});

afterEach(() => {
  global.fetch = originalFetch;
  localStorage.removeItem('bashabondhu.user');
});

test('sends property photos as multipart files and returns a usable image URL', async () => {
  const image = new File(['actual image bytes'], 'room.png', { type: 'image/png' });
  const secondImage = new File(['kitchen image bytes'], 'kitchen.png', { type: 'image/png' });
  const property = {
    title: 'Sunny room',
    images: [],
  };

  const savedProperty = await createProperty(property, [image, secondImage]);

  expect(global.fetch).toHaveBeenCalledTimes(1);
  const [url, options] = global.fetch.mock.calls[0];
  expect(url).toBe('http://localhost:5000/api/properties');
  expect(options.headers).toEqual({ Authorization: 'Bearer owner-token' });
  expect(options.body).toBeInstanceOf(FormData);
  expect(options.body.get('property')).toBe(JSON.stringify(property));
  expect(options.body.getAll('images')).toHaveLength(2);
  expect(options.body.get('images').name).toBe('room.png');
  expect(options.body.getAll('images')[1].name).toBe('kitchen.png');
  expect(savedProperty.images).toEqual([
    'http://localhost:5000/api/property-images/property-id/photo-one',
    'http://localhost:5000/api/property-images/property-id/photo-two',
  ]);
});

test('updates owner listings with retained photos and newly selected files', async () => {
  const photo = new File(['new image bytes'], 'new-room.png', { type: 'image/png' });
  const property = {
    title: 'Updated room',
    images: ['http://localhost:5000/api/property-images/property-id/photo-one'],
  };

  await updateProperty('property-id', property, [photo]);

  expect(global.fetch).toHaveBeenCalledTimes(1);
  const [url, options] = global.fetch.mock.calls[0];
  expect(url).toBe('http://localhost:5000/api/properties/property-id');
  expect(options.method).toBe('PUT');
  expect(options.body).toBeInstanceOf(FormData);
  expect(options.body.get('property')).toBe(JSON.stringify(property));
  expect(options.body.getAll('images')).toHaveLength(1);
  expect(options.body.get('images').name).toBe('new-room.png');
});

test('deletes an owner listing using the authenticated API', async () => {
  await deleteProperty('property-id');

  expect(global.fetch).toHaveBeenCalledWith(
    'http://localhost:5000/api/properties/property-id',
    expect.objectContaining({
      method: 'DELETE',
      headers: { Authorization: 'Bearer owner-token' },
    }),
  );
});

test('loads public and owner listings and supports property discussion and contact requests', async () => {
  global.fetch = vi.fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        properties: [{ _id: 'mine', images: ['/api/property-images/mine/photo'] }],
      }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        properties: [{ _id: 'public', images: ['/api/property-images/public/photo'] }],
      }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        property: { _id: 'detail', images: [], comments: [] },
      }),
    })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, comment: { _id: 'comment' } }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, reply: { _id: 'reply' } }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, contactRequest: null }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, owner: { fullName: 'Owner' } }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, contactRequest: { status: 'pending' } }) });

  const [myProperties] = await getMyProperties();
  const [publicProperty] = await getPublicProperties();
  expect(myProperties.images[0]).toBe('http://localhost:5000/api/property-images/mine/photo');
  expect(publicProperty.images[0]).toBe('http://localhost:5000/api/property-images/public/photo');
  await expect(getPublicProperty('detail/1')).resolves.toMatchObject({ _id: 'detail', comments: [] });
  await expect(createPropertyComment('detail/1', 'Question')).resolves.toEqual({ _id: 'comment' });
  await expect(createPropertyCommentReply('detail/1', 'comment/1', 'Answer')).resolves.toEqual({ _id: 'reply' });
  await expect(getMyContactRequest('detail/1')).resolves.toBeNull();
  await expect(getOwnerContactDetails('detail/1')).resolves.toEqual({ fullName: 'Owner' });
  await expect(createContactRequest('detail/1')).resolves.toEqual({ status: 'pending' });

  expect(global.fetch).toHaveBeenNthCalledWith(
    4,
    'http://localhost:5000/api/properties/detail%2F1/comments',
    expect.objectContaining({ method: 'POST' }),
  );
  expect(global.fetch).toHaveBeenNthCalledWith(
    5,
    'http://localhost:5000/api/properties/detail%2F1/comments/comment%2F1/replies',
    expect.objectContaining({ method: 'POST' }),
  );
});

test('rejects invalid property responses and handles requests without a session', async () => {
  global.fetch = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, properties: null }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, property: { comments: null } }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, owner: null }) });

  await expect(getMyProperties()).rejects.toThrow('The backend returned an invalid property list. Please try again.');
  await expect(getPublicProperty('property-id')).rejects.toThrow(
    'The backend returned invalid property details. Please try again.',
  );
  await expect(getOwnerContactDetails('property-id')).rejects.toThrow(
    'The backend returned invalid owner contact details.',
  );

  localStorage.removeItem('bashabondhu.user');
  await expect(getMyContactRequest('property-id')).resolves.toBeNull();
  await expect(createPropertyComment('property-id', 'Question')).rejects.toThrow('Sign in to leave a comment.');
  await expect(createPropertyCommentReply('property-id', 'comment-id', 'Answer')).rejects.toThrow(
    'Sign in to reply to a comment.',
  );
  await expect(getOwnerContactDetails('property-id')).rejects.toThrow('Sign in to view owner contact details.');
  await expect(createContactRequest('property-id')).rejects.toThrow('Sign in as a tenant to request contact.');
});
