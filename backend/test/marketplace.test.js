const assert = require('node:assert/strict');
const { beforeEach, test } = require('node:test');
const mongoose = require('mongoose');
const request = require('supertest');
const { createApp } = require('../src/app');

const sellerId = '650000000000000000000101';
const buyerId = '650000000000000000000102';
const itemId = '650000000000000000000103';
const secondBuyerId = '650000000000000000000105';
const users = new Map([
  [sellerId, { _id: sellerId, fullName: 'Tenant Seller', email: 'seller@example.com', role: 'tenant', accountStatus: 'active' }],
  [buyerId, { _id: buyerId, fullName: 'Owner Buyer', email: 'buyer@example.com', role: 'owner', accountStatus: 'active' }],
  [secondBuyerId, { _id: secondBuyerId, fullName: 'Second Buyer', email: 'second@example.com', role: 'tenant', accountStatus: 'active' }],
]);
const items = [];

function createMarketplaceModel() {
  const matches = (item, query) => Object.entries(query).every(([field, value]) => {
    if (field === 'offers.buyerId') {
      return item.offers.some((offer) => String(offer.buyerId) === String(value));
    }
    if (field === 'orders.buyerId') {
      return item.orders.some((order) => String(order.buyerId) === String(value));
    }
    if (value && Array.isArray(value.$in)) {
      return value.$in.includes(item[field]);
    }
    return String(item[field]) === String(value);
  });
  return {
    async create(fields) {
      const item = {
        _id: itemId,
        status: 'available',
        images: [],
        offers: [],
        orders: [],
        comments: [],
        createdAt: new Date(),
        ...fields,
        images: (fields.images || []).map((image) => ({
          ...image,
          data: Buffer.from(image.data.value(true)),
        })),
        async save() {},
        toObject() {
          return {
            ...this,
            save: undefined,
            toObject: undefined,
          };
        },
      };
      items.push(item);
      return item;
    },
    find(query) {
      const results = items.filter((item) => matches(item, query));
      return {
        sort() { return this; },
        async lean() { return results; },
      };
    },
    findById(id) {
      const item = items.find((entry) => String(entry._id) === String(id));
      return {
        lean: async () => item || null,
        then(resolve, reject) {
          return Promise.resolve(item || null).then(resolve, reject);
        },
      };
    },
    async findOneAndUpdate(query, update) {
      const item = items.find((entry) => (
        String(entry._id) === String(query._id)
        && (!query.status || entry.status === query.status)
        && (!query.orders || !itemHasPendingOrder(entry))
        && (!query['comments._id'] || entry.comments.some(
          (comment) => String(comment._id) === String(query['comments._id']),
        ))
      ));
      if (!item) return null;
      if (update.$push.comments) {
        const [comment] = update.$push.comments.$each;
        item.comments.push({
          _id: new mongoose.Types.ObjectId(),
          replies: [],
          createdAt: new Date(),
          ...comment,
        });
      } else if (update.$push['comments.$.replies']) {
        const comment = item.comments.find((entry) => (
          String(entry._id) === String(query['comments._id'])
        ));
        const [reply] = update.$push['comments.$.replies'].$each;
        comment.replies.push({
          _id: new mongoose.Types.ObjectId(),
          createdAt: new Date(),
          ...reply,
        });
      } else if (update.$push.orders) {
        item.orders.push({
          _id: new mongoose.Types.ObjectId(),
          createdAt: new Date(),
          ...update.$push.orders,
        });
      }
      return item;
    },
  };
}

function itemHasPendingOrder(item) {
  return item.orders.some((order) => order.status === 'pending');
}

let app;
let marketplaceItems;

beforeEach(() => {
  items.length = 0;
  for (const user of users.values()) user.notifications = [];
  marketplaceItems = createMarketplaceModel();
  app = createApp({
    UserModel: {
      findById: async (id) => users.get(String(id)) || null,
      async findOneAndUpdate(query, update) {
        const user = users.get(String(query._id));
        if (!user || (query.accountStatus && user.accountStatus !== query.accountStatus)) return null;
        user.notifications.push(...update.$push.notifications.$each.map((notification) => ({
          _id: new mongoose.Types.ObjectId(),
          isRead: false,
          ...notification,
        })));
        return user;
      },
    },
    MarketplaceItemModel: marketplaceItems,
    tokenVerifier(token) {
      if (token === 'seller-token') return sellerId;
      if (token === 'buyer-token') return buyerId;
      throw new Error('Invalid token.');
    },
    jwtSecret: 'test-secret',
    clientOrigins: 'http://localhost:3000',
  });
});

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

test('allows a regular tenant to publish a marketplace listing without admin approval', async () => {
  const response = await request(app)
    .post('/api/marketplace/items')
    .set(auth('seller-token'))
    .send({
      title: 'Desk lamp',
      description: 'Works well.',
      price: 1200,
      condition: 'Good',
      location: 'Dhanmondi, Dhaka',
    });

  assert.equal(response.status, 201);
  assert.equal(response.body.item.sellerName, 'Tenant Seller');
  assert.equal(response.body.item.status, 'available');
  assert.equal(response.body.item.price, 1200);
});

test('lets users of different roles offer and respond to listings', async () => {
  const item = await marketplaceItems.create({
    title: 'Study chair',
    price: 2500,
    condition: 'Good',
    location: 'Dhaka',
    sellerId,
    sellerName: 'Tenant Seller',
  });

  const offerResponse = await request(app)
    .post(`/api/marketplace/items/${itemId}/offers`)
    .set(auth('buyer-token'))
    .send({ amount: 2000 });
  assert.equal(offerResponse.status, 201);
  assert.equal(offerResponse.body.offer.status, 'pending');
  assert.equal(Object.hasOwn(offerResponse.body.offer, 'buyerEmail'), false);
  assert.equal(users.get(sellerId).notifications[0].type, 'marketplace-offer');

  const offerId = '650000000000000000000104';
  item.offers[0]._id = offerId;
  item.offers.push({
    _id: '650000000000000000000106',
    buyerId: secondBuyerId,
    buyerName: 'Second Buyer',
    amount: 1900,
    status: 'pending',
  });
  const sellerResponse = await request(app)
    .patch(`/api/marketplace/items/${itemId}/offers/${offerId}`)
    .set(auth('seller-token'))
    .send({ status: 'accepted' });
  assert.equal(sellerResponse.status, 200);
  assert.equal(sellerResponse.body.offer.status, 'accepted');
  assert.equal(item.status, 'sold');
  assert.equal(users.get(buyerId).notifications[0].type, 'marketplace-offer-decision');
  assert.equal(item.offers[1].status, 'rejected');
  assert.equal(users.get(secondBuyerId).notifications[0].title, 'Your offer was rejected');

  const publicItemsResponse = await request(app).get('/api/marketplace/items');
  assert.equal(publicItemsResponse.status, 200);
  assert.equal(publicItemsResponse.body.items[0].status, 'sold');

  const soldResponse = await request(app)
    .patch(`/api/marketplace/items/${itemId}/status`)
    .set(auth('seller-token'))
    .send({ status: 'sold' });
  assert.equal(soldResponse.status, 200);
  assert.equal(soldResponse.body.item.status, 'sold');
});

test('rejects invalid, self-directed, and sold-item marketplace offers', async () => {
  const invalidItemResponse = await request(app)
    .post('/api/marketplace/items/not-an-id/offers')
    .set(auth('buyer-token'))
    .send({ amount: 100 });
  assert.equal(invalidItemResponse.status, 404);

  const item = await marketplaceItems.create({
    title: 'Desk lamp',
    price: 1200,
    condition: 'Good',
    location: 'Dhanmondi',
    sellerId,
    sellerName: 'Tenant Seller',
  });

  const ownOfferResponse = await request(app)
    .post(`/api/marketplace/items/${itemId}/offers`)
    .set(auth('seller-token'))
    .send({ amount: 1000 });
  assert.equal(ownOfferResponse.status, 403);

  const invalidAmountResponse = await request(app)
    .post(`/api/marketplace/items/${itemId}/offers`)
    .set(auth('buyer-token'))
    .send({ amount: 0 });
  assert.equal(invalidAmountResponse.status, 400);

  item.status = 'sold';
  const soldItemResponse = await request(app)
    .post(`/api/marketplace/items/${itemId}/offers`)
    .set(auth('buyer-token'))
    .send({ amount: 1000 });
  assert.equal(soldItemResponse.status, 409);
});

test('creates a pending order, prevents duplicate requests, and exposes buyer and seller order views', async () => {
  const item = await marketplaceItems.create({
    title: 'Desk lamp',
    price: 1200,
    condition: 'Good',
    location: 'Dhanmondi',
    sellerId,
    sellerName: 'Tenant Seller',
  });

  const orderResponse = await request(app)
    .post(`/api/marketplace/items/${itemId}/orders`)
    .set(auth('buyer-token'))
    .send({});
  assert.equal(orderResponse.status, 201);
  assert.equal(orderResponse.body.order.status, 'pending');
  assert.equal(orderResponse.body.order.amount, 1200);
  assert.equal(Object.hasOwn(orderResponse.body.order, 'buyerEmail'), false);
  assert.equal(users.get(sellerId).notifications[0].type, 'marketplace-order');
  assert.equal(item.status, 'available');

  const publicItemsResponse = await request(app).get('/api/marketplace/items');
  assert.equal(Object.hasOwn(publicItemsResponse.body.items[0], 'orders'), false);

  const duplicateResponse = await request(app)
    .post(`/api/marketplace/items/${itemId}/orders`)
    .set(auth('buyer-token'))
    .send({});
  assert.equal(duplicateResponse.status, 409);

  const buyerOrdersResponse = await request(app)
    .get('/api/marketplace/my-orders')
    .set(auth('buyer-token'));
  assert.equal(buyerOrdersResponse.status, 200);
  assert.equal(buyerOrdersResponse.body.orders.length, 1);
  assert.equal(buyerOrdersResponse.body.orders[0].item.title, 'Desk lamp');
  assert.equal(buyerOrdersResponse.body.orders[0].order.status, 'pending');

  const currentOrderResponse = await request(app)
    .get(`/api/marketplace/items/${itemId}/my-order`)
    .set(auth('buyer-token'));
  assert.equal(currentOrderResponse.body.order.status, 'pending');

  const sellerItemsResponse = await request(app)
    .get('/api/marketplace/my-items')
    .set(auth('seller-token'));
  assert.equal(sellerItemsResponse.body.items[0].orders[0].buyerName, 'Owner Buyer');
});

test('lets sellers reject order requests so the buyer can submit a new request', async () => {
  const item = await marketplaceItems.create({
    title: 'Desk lamp',
    price: 1200,
    condition: 'Good',
    location: 'Dhanmondi',
    sellerId,
    sellerName: 'Tenant Seller',
  });
  const firstOrderResponse = await request(app)
    .post(`/api/marketplace/items/${itemId}/orders`)
    .set(auth('buyer-token'))
    .send({});
  const firstOrderId = firstOrderResponse.body.order._id;

  const rejectResponse = await request(app)
    .patch(`/api/marketplace/items/${itemId}/orders/${firstOrderId}`)
    .set(auth('seller-token'))
    .send({ status: 'rejected' });
  assert.equal(rejectResponse.status, 200);
  assert.equal(rejectResponse.body.order.status, 'rejected');
  assert.equal(item.status, 'available');
  assert.ok(users.get(buyerId).notifications.some(
    (notification) => notification.type === 'marketplace-order-decision',
  ));

  const secondOrderResponse = await request(app)
    .post(`/api/marketplace/items/${itemId}/orders`)
    .set(auth('buyer-token'))
    .send({});
  assert.equal(secondOrderResponse.status, 201);
  assert.equal(item.orders.length, 2);
});

test('lets the seller accept or reject an order and closes competing offers when accepted', async () => {
  const item = await marketplaceItems.create({
    title: 'Study chair',
    price: 2500,
    condition: 'Good',
    location: 'Dhaka',
    sellerId,
    sellerName: 'Tenant Seller',
  });
  item.offers.push({
    _id: new mongoose.Types.ObjectId(),
    buyerId: buyerId,
    buyerName: 'Owner Buyer',
    amount: 2000,
    status: 'pending',
  });

  const orderResponse = await request(app)
    .post(`/api/marketplace/items/${itemId}/orders`)
    .set(auth('buyer-token'))
    .send({});
  const orderId = orderResponse.body.order._id;
  const acceptResponse = await request(app)
    .patch(`/api/marketplace/items/${itemId}/orders/${orderId}`)
    .set(auth('seller-token'))
    .send({ status: 'accepted' });

  assert.equal(acceptResponse.status, 200);
  assert.equal(acceptResponse.body.order.status, 'accepted');
  assert.equal(item.status, 'sold');
  assert.equal(item.offers[0].status, 'rejected');
  assert.ok(users.get(buyerId).notifications.some(
    (notification) => notification.type === 'marketplace-order-decision',
  ));
});

test('allows comments and replies and notifies the item seller and comment author', async () => {
  await marketplaceItems.create({
    title: 'Desk lamp',
    price: 1200,
    condition: 'Good',
    location: 'Dhanmondi',
    sellerId,
    sellerName: 'Tenant Seller',
  });

  const commentResponse = await request(app)
    .post(`/api/marketplace/items/${itemId}/comments`)
    .set(auth('buyer-token'))
    .send({ text: 'Is pickup available?' });
  assert.equal(commentResponse.status, 201);
  const comment = commentResponse.body.comment;
  assert.equal(comment.text, 'Is pickup available?');
  assert.equal(String(users.get(sellerId).notifications[0].marketplaceItemId), itemId);
  assert.equal(String(users.get(sellerId).notifications[0].commentId), comment._id);

  const replyResponse = await request(app)
    .post(`/api/marketplace/items/${itemId}/comments/${comment._id}/replies`)
    .set(auth('seller-token'))
    .send({ text: 'Yes, pickup is available.' });
  assert.equal(replyResponse.status, 201);
  assert.equal(replyResponse.body.reply.text, 'Yes, pickup is available.');
  assert.equal(String(users.get(buyerId).notifications[0].marketplaceItemId), itemId);
  assert.equal(String(users.get(buyerId).notifications[0].replyId), replyResponse.body.reply._id);

  const notificationsResponse = await request(app)
    .get('/api/users/me/notifications')
    .set(auth('buyer-token'));
  assert.equal(notificationsResponse.status, 200);
  assert.equal(String(notificationsResponse.body.notifications[0].marketplaceItemId), itemId);
  assert.equal(notificationsResponse.body.notifications[0].type, 'reply');
});

test('keeps available and sold marketplace listings visible to the public', async () => {
  await marketplaceItems.create({
    title: 'Available lamp',
    price: 1000,
    condition: 'Fair',
    location: 'Uttara',
    sellerId,
    sellerName: 'Tenant Seller',
  });
  const sold = await marketplaceItems.create({
    title: 'Sold table',
    price: 3000,
    condition: 'Good',
    location: 'Mirpur',
    sellerId,
    sellerName: 'Tenant Seller',
  });
  sold.status = 'sold';

  const response = await request(app).get('/api/marketplace/items');

  assert.equal(response.status, 200);
  assert.deepEqual(response.body.items.map((item) => item.title), ['Available lamp', 'Sold table']);
  assert.equal(response.body.items[1].status, 'sold');
  assert.equal(Object.hasOwn(response.body.items[0], 'offers'), false);
});

test('stores uploaded item photos as binary data and serves them to the frontend origin', async () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02]);
  const createResponse = await request(app)
    .post('/api/marketplace/items')
    .set(auth('seller-token'))
    .field('item', JSON.stringify({
      title: 'Desk lamp',
      price: 1200,
      condition: 'Good',
      location: 'Dhanmondi',
    }))
    .attach('images', png, { filename: 'lamp.png', contentType: 'image/png' });

  assert.equal(createResponse.status, 201);
  const [imageUrl] = createResponse.body.item.images;
  assert.match(imageUrl, new RegExp(`/api/marketplace/images/${itemId}/[a-f\\d]{24}`));
  assert.ok(items[0].images[0].data instanceof Buffer);
  assert.deepEqual(items[0].images[0].data, png);

  const imageResponse = await request(app).get(imageUrl);

  assert.equal(imageResponse.status, 200);
  assert.equal(imageResponse.headers['content-type'], 'image/png');
  assert.equal(imageResponse.headers['cross-origin-resource-policy'], 'cross-origin');
  assert.equal(imageResponse.headers['x-content-type-options'], 'nosniff');
  assert.deepEqual(imageResponse.body, png);
});
