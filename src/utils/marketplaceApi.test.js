import { vi } from 'vitest';
import {
  createMarketplaceItem,
  createMarketplaceComment,
  createMarketplaceOrder,
  createMarketplaceOffer,
  createMarketplaceCommentReply,
  getMyMarketplaceOrder,
  getMyMarketplaceOrders,
  getMarketplaceItem,
  getMarketplaceItems,
  getMyMarketplaceItems,
  getMyMarketplaceOffers,
  markMarketplaceItemSold,
  respondToMarketplaceOrder,
  respondToMarketplaceOffer,
} from './marketplaceApi';
import { saveUserProfile } from './authStorage';

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  saveUserProfile(
    { id: 'user-id', email: 'person@example.com' },
    { fullName: 'Marketplace User' },
    'tenant',
    'signed-token',
  );
});

test('publishes an item with uploaded photos for any signed-in role', async () => {
  const image = new File(['image'], 'chair.png', { type: 'image/png' });
  const fetchMock = vi.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({
      success: true,
      item: { _id: 'item-id', images: ['/api/marketplace/images/item-id/photo-id'] },
    }),
  });

  const item = await createMarketplaceItem({
    title: 'Chair',
    price: 1000,
    condition: 'Good',
    location: 'Dhaka',
  }, [image]);

  expect(fetchMock).toHaveBeenCalledWith(
    'http://localhost:5000/api/marketplace/items',
    expect.objectContaining({ method: 'POST' }),
  );
  expect(item.images[0]).toBe('http://localhost:5000/api/marketplace/images/item-id/photo-id');
});

test('searches public listings and submits offers with the signed-in session', async () => {
  const fetchMock = vi.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ success: true, items: [] }),
  });
  await getMarketplaceItems('study chair');
  expect(fetchMock).toHaveBeenLastCalledWith(
    'http://localhost:5000/api/marketplace/items?search=study%20chair',
    expect.any(Object),
  );

  fetchMock.mockResolvedValueOnce({
    ok: true,
    json: async () => ({ success: true, offer: { amount: 900 } }),
  });
  await createMarketplaceOffer('item-id', { amount: 900 });
  expect(fetchMock).toHaveBeenLastCalledWith(
    'http://localhost:5000/api/marketplace/items/item-id/offers',
    expect.objectContaining({ method: 'POST' }),
  );
});

test('posts marketplace comments and replies through separate comment endpoints', async () => {
  const fetchMock = vi.spyOn(global, 'fetch')
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, comment: { _id: 'comment-id', text: 'Is pickup available?' } }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, reply: { _id: 'reply-id', text: 'Yes, after 5pm.' } }),
    });

  await createMarketplaceComment('item-id', 'Is pickup available?');
  await createMarketplaceCommentReply('item-id', 'comment-id', 'Yes, after 5pm.');

  expect(fetchMock).toHaveBeenNthCalledWith(
    1,
    'http://localhost:5000/api/marketplace/items/item-id/comments',
    expect.objectContaining({ method: 'POST' }),
  );
  expect(fetchMock).toHaveBeenNthCalledWith(
    2,
    'http://localhost:5000/api/marketplace/items/item-id/comments/comment-id/replies',
    expect.objectContaining({ method: 'POST' }),
  );
});

test('creates orders, loads buyer order history and the current order, and responds to orders', async () => {
  const fetchMock = vi.spyOn(global, 'fetch')
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, order: { _id: 'order-id', status: 'pending' } }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        orders: [{
          order: { _id: 'order-id', status: 'pending' },
          item: { _id: 'item-id', images: ['/api/marketplace/images/item-id/photo'] },
        }],
      }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, order: { _id: 'order-id', status: 'pending' } }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        order: { _id: 'order-id', status: 'accepted' },
        item: { _id: 'item-id', images: [] },
      }),
    });

  await createMarketplaceOrder('item-id');
  const [buyerOrder] = await getMyMarketplaceOrders();
  const currentOrder = await getMyMarketplaceOrder('item-id');
  const response = await respondToMarketplaceOrder('item-id', 'order-id', { status: 'accepted' });

  expect(buyerOrder.item.images[0]).toBe('http://localhost:5000/api/marketplace/images/item-id/photo');
  expect(currentOrder.status).toBe('pending');
  expect(response.order.status).toBe('accepted');
  expect(fetchMock).toHaveBeenNthCalledWith(
    1,
    'http://localhost:5000/api/marketplace/items/item-id/orders',
    expect.objectContaining({ method: 'POST', body: JSON.stringify({}) }),
  );
  expect(fetchMock).toHaveBeenNthCalledWith(
    2,
    'http://localhost:5000/api/marketplace/my-orders',
    expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer signed-token' }) }),
  );
  expect(fetchMock).toHaveBeenNthCalledWith(
    3,
    'http://localhost:5000/api/marketplace/items/item-id/my-order',
    expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer signed-token' }) }),
  );
  expect(fetchMock).toHaveBeenNthCalledWith(
    4,
    'http://localhost:5000/api/marketplace/items/item-id/orders/order-id',
    expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ status: 'accepted' }),
    }),
  );
});

test('loads marketplace details, seller listings, buyer offers, and updates offer or item status', async () => {
  const fetchMock = vi.spyOn(global, 'fetch')
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        item: { _id: 'item-id', images: ['/api/marketplace/images/item-id/photo'] },
      }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        items: [{ _id: 'item-id', images: ['/api/marketplace/images/item-id/photo'] }],
      }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        offers: [{ offer: { _id: 'offer-id' }, item: { _id: 'item-id', images: ['/api/marketplace/images/item-id/photo'] } }],
      }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, offer: { _id: 'offer-id', status: 'accepted' } }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, item: { _id: 'item-id', images: [] } }),
    });

  const detail = await getMarketplaceItem('item/id');
  const [listing] = await getMyMarketplaceItems();
  const [buyerOffer] = await getMyMarketplaceOffers();
  const updatedOffer = await respondToMarketplaceOffer('item/id', 'offer/id', { status: 'accepted' });
  const soldItem = await markMarketplaceItemSold('item/id');

  expect(detail.images[0]).toBe('http://localhost:5000/api/marketplace/images/item-id/photo');
  expect(listing.images[0]).toBe('http://localhost:5000/api/marketplace/images/item-id/photo');
  expect(buyerOffer.item.images[0]).toBe('http://localhost:5000/api/marketplace/images/item-id/photo');
  expect(updatedOffer.status).toBe('accepted');
  expect(soldItem._id).toBe('item-id');
  expect(fetchMock).toHaveBeenNthCalledWith(
    4,
    'http://localhost:5000/api/marketplace/items/item%2Fid/offers/offer%2Fid',
    expect.objectContaining({ method: 'PATCH' }),
  );
  expect(fetchMock).toHaveBeenNthCalledWith(
    5,
    'http://localhost:5000/api/marketplace/items/item%2Fid/status',
    expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ status: 'sold' }),
    }),
  );
});

test('rejects invalid marketplace responses and requires a session for seller actions', async () => {
  const fetchMock = vi.spyOn(global, 'fetch')
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, items: null }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, item: null }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, items: null }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, offers: null }) });

  await expect(getMarketplaceItems()).rejects.toThrow('The backend returned an invalid marketplace list.');
  await expect(getMarketplaceItem('item-id')).rejects.toThrow('The backend returned invalid item details.');
  await expect(getMyMarketplaceItems()).rejects.toThrow('The backend returned an invalid marketplace list.');
  await expect(getMyMarketplaceOffers()).rejects.toThrow('The backend returned an invalid offer list.');

  localStorage.clear();
  await expect(getMyMarketplaceItems()).rejects.toThrow('Sign in to use the marketplace.');
  await expect(markMarketplaceItemSold('item-id')).rejects.toThrow('Sign in to use the marketplace.');
  expect(fetchMock).toHaveBeenCalledTimes(4);
});
