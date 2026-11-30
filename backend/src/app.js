const cors = require('cors');
const express = require('express');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const Accommodation = require('./models/Accommodation');
const OwnerVerification = require('./models/OwnerVerification');
const PropertyImage = require('./models/PropertyImage');
const PropertyReport = require('./models/PropertyReport');
const MarketplaceItem = require('./models/MarketplaceItem');
const Conversation = require('./models/Conversation');
const ChatMessage = require('./models/ChatMessage');
const User = require('./models/User');
const { createAuthenticate } = require('./middleware/authenticate');
const { createImageUploadMiddleware } = require('./middleware/imageUpload');
const { getVerifiedFirebaseUser } = require('./utils/firebaseAuth');
const { getVerifiedGoogleUser } = require('./utils/googleAuth');
const { isValidImage } = require('./utils/imageValidation');
const { signAuthToken, verifyAuthToken } = require('./utils/authToken');
const { serializeUser } = require('./utils/serializeUser');

const MAX_PROPERTY_PHOTO_TOTAL_SIZE = 12 * 1024 * 1024;
const MAX_MARKETPLACE_PHOTO_TOTAL_SIZE = 12 * 1024 * 1024;
const isPropertyPhotoUploadWithinLimit = (files) => (
  files.reduce((total, file) => total + file.size, 0) <= MAX_PROPERTY_PHOTO_TOTAL_SIZE
);
const isMarketplacePhotoUploadWithinLimit = (files) => (
  files.reduce((total, file) => total + file.size, 0) <= MAX_MARKETPLACE_PHOTO_TOTAL_SIZE
);

function getPropertyImageUrls(property) {
  return (property.images || []).flatMap((image) => {
    if (typeof image === 'string') return [image];
    if (image?._id) return [`/api/property-images/${property._id}/${image._id}`];
    return [];
  });
}

function getMarketplaceImageUrls(item) {
  return (item.images || []).flatMap((image) => {
    if (typeof image === 'string') return [image];
    if (image?._id) return [`/api/marketplace/images/${item._id}/${image._id}`];
    return [];
  });
}

function isStoredProfileImageUrl(value, userId) {
  if (typeof value !== 'string') return false;
  try {
    return new URL(value, 'http://localhost').pathname === `/api/profile-images/${userId}`;
  } catch {
    return false;
  }
}

function serializeMarketplaceItem(item, includeOffers = false) {
  const serialized = {
    ...item,
    images: getMarketplaceImageUrls(item),
    sellerId: String(item.sellerId?._id || item.sellerId || ''),
    sellerName: item.sellerName || item.sellerId?.fullName || '',
    comments: (item.comments || []).map((comment) => ({
      _id: comment._id,
      author: comment.author,
      text: comment.text,
      createdAt: comment.createdAt,
      replies: (comment.replies || []).map((reply) => ({
        _id: reply._id,
        author: reply.author,
        text: reply.text,
        createdAt: reply.createdAt,
      })),
    })),
  };
  if (!includeOffers) {
    delete serialized.offers;
    delete serialized.orders;
  }
  return serialized;
}

function getImageBuffer(imageData) {
  if (Buffer.isBuffer(imageData)) return imageData;
  if (imageData && typeof imageData.value === 'function') {
    return imageData.value(true);
  }
  return null;
}

function emitChatMessage(io, conversation, message) {
  if (!io || !conversation?.participants) return;

  const event = {
    conversationId: String(conversation._id),
    message: {
      id: String(message._id),
      senderId: String(message.senderId),
      senderName: message.senderName,
      text: message.text,
      createdAt: message.createdAt,
    },
  };
  const participantIds = new Set(conversation.participants.map(
    (participant) => String(participant.userId),
  ));
  participantIds.forEach((userId) => {
    io.to(`user:${userId}`).emit('chat:new-message', event);
  });
}

function createApp({
  UserModel = User,
  AccommodationModel = Accommodation,
  OwnerVerificationModel = OwnerVerification,
  PropertyImageModel = PropertyImage,
  PropertyReportModel = PropertyReport,
  MarketplaceItemModel = MarketplaceItem,
  ConversationModel = Conversation,
  ChatMessageModel = ChatMessage,
  firebaseUserLookup = getVerifiedFirebaseUser,
  googleUserLookup = getVerifiedGoogleUser,
  tokenSigner = signAuthToken,
  tokenVerifier = verifyAuthToken,
  jwtSecret = process.env.JWT_SECRET,
  googleClientId = process.env.GOOGLE_CLIENT_ID,
  clientOrigins = process.env.CLIENT_ORIGIN || 'http://localhost:3000',
} = {}) {
  const app = express();
  const allowedOrigins = new Set(clientOrigins.split(',').map((origin) => origin.trim()).filter(Boolean));
  const authenticate = createAuthenticate(tokenVerifier, jwtSecret);
  const parseVerificationUpload = createImageUploadMiddleware({
    maxFileSize: 4 * 1024 * 1024,
    maxFiles: 2,
    maxFields: 2,
    maxFieldSize: 1024,
    fileFields: [{ name: 'frontImage', maxCount: 1 }, { name: 'backImage', maxCount: 1 }],
    fileSizeErrorMessage: 'Each NID image must be 4 MB or smaller.',
    uploadErrorMessage: 'Upload one front image and one back image.',
    invalidTypeMessage: 'Upload the NID images as JPEG, PNG, or WebP files.',
  });
  const verificationUploadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler(req, res) {
      return res.status(429).json({
        success: false,
        message: 'Too many verification submissions. Please try again later.',
      });
    },
  });
  const parsePropertyImageUpload = createImageUploadMiddleware({
    maxFileSize: 5 * 1024 * 1024,
    maxFiles: 6,
    maxFields: 1,
    maxFieldSize: 20 * 1024,
    fieldName: 'images',
    fileSizeErrorMessage: 'Each property photo must be 5 MB or smaller, with up to 6 photos.',
    uploadErrorMessage: 'Upload up to 6 property photos.',
    invalidTypeMessage: 'Upload property photos as JPEG, PNG, or WebP files.',
  });
  const parseMarketplaceImageUpload = createImageUploadMiddleware({
    maxFileSize: 5 * 1024 * 1024,
    maxFiles: 6,
    maxFields: 1,
    maxFieldSize: 12 * 1024,
    fieldName: 'images',
    fileSizeErrorMessage: 'Each item photo must be 5 MB or smaller, with up to 6 photos.',
    uploadErrorMessage: 'Upload up to 6 item photos.',
    invalidTypeMessage: 'Upload item photos as JPEG, PNG, or WebP files.',
  });
  const parseProfileImageUpload = createImageUploadMiddleware({
    maxFileSize: 2 * 1024 * 1024,
    maxFiles: 1,
    maxFields: 0,
    maxFieldSize: 1024,
    fieldName: 'profileImage',
    fileSizeErrorMessage: 'Profile photos must be 2 MB or smaller.',
    uploadErrorMessage: 'Upload one profile photo.',
    invalidTypeMessage: 'Upload a profile photo as a JPEG, PNG, or WebP file.',
  });
  const saveNotification = async (recipientId, actor, notification, recipientRole) => {
    if (!recipientId || String(recipientId) === String(actor._id)) {
      return;
    }

    const query = { _id: recipientId, accountStatus: 'active' };
    if (recipientRole) query.role = recipientRole;
    await UserModel.findOneAndUpdate(
      query,
      { $push: { notifications: { $each: [notification], $slice: -100 } } },
      { new: true, runValidators: true },
    );
  };
  const notifyPropertyOwner = (property, actor, notification) => (
    saveNotification(property.ownerId, actor, notification, 'owner')
  );

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('This origin is not allowed by CORS.'));
    },
  }));
  app.use(express.json({ limit: '20kb' }));

  app.get('/api/health', (req, res) => {
    res.json({ success: true, status: 'ok' });
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  });

  app.post('/api/auth/google/register', authLimiter, async (req, res, next) => {
    try {
      const { accessToken, role } = req.body;
      if (!['tenant', 'owner'].includes(role)) {
        return res.status(400).json({
          success: false,
          message: 'Role must be tenant or owner.',
        });
      }

      const googleUser = await googleUserLookup(accessToken, googleClientId);
      const existingUser = await UserModel.findOne({ email: googleUser.email });
      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: 'Email already registered.',
        });
      }

      const user = await UserModel.create({
        fullName: googleUser.fullName,
        email: googleUser.email,
        profileImage: googleUser.profileImage,
        role,
        isVerified: false,
        authProvider: 'google',
      });

      return res.status(201).json({
        success: true,
        message: 'Registration successful.',
        user: serializeUser(user),
        token: tokenSigner(String(user._id), jwtSecret),
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ success: false, message: 'Email already registered.' });
      }
      return next(error);
    }
  });

  app.post('/api/auth/google/login', authLimiter, async (req, res, next) => {
    try {
      const googleUser = await googleUserLookup(req.body.accessToken, googleClientId);
      const user = await UserModel.findOne({ email: googleUser.email });

      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'Account not found. Register first.',
        });
      }
      if (user.accountStatus !== 'active') {
        return res.status(403).json({
          success: false,
          message: 'This account is not active.',
        });
      }

      return res.json({
        success: true,
        message: 'Account found.',
        user: serializeUser(user),
        token: tokenSigner(String(user._id), jwtSecret),
      });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/auth/firebase/register', authLimiter, async (req, res, next) => {
    try {
      const { idToken, role } = req.body;
      if (!['tenant', 'owner'].includes(role)) {
        return res.status(400).json({
          success: false,
          message: 'Role must be tenant or owner.',
        });
      }

      const firebaseUser = await firebaseUserLookup(idToken);
      if (!firebaseUser.emailVerified) {
        return res.status(403).json({
          success: false,
          message: 'Verify your email address before completing registration.',
        });
      }

      const fullName = typeof req.body.fullName === 'string' && req.body.fullName.trim()
        ? req.body.fullName.trim()
        : firebaseUser.fullName;
      if (fullName.length > 255) {
        return res.status(400).json({ success: false, message: 'Name must be 255 characters or fewer.' });
      }

      const existingFirebaseUser = await UserModel.findOne({ firebaseUid: firebaseUser.uid });
      if (existingFirebaseUser) {
        if (existingFirebaseUser.authProvider !== 'firebase'
          || existingFirebaseUser.role !== role
          || existingFirebaseUser.accountStatus !== 'active') {
          return res.status(409).json({ success: false, message: 'This Firebase account is already registered.' });
        }
        return res.json({
          success: true,
          message: 'Account found.',
          user: serializeUser(existingFirebaseUser),
          token: tokenSigner(String(existingFirebaseUser._id), jwtSecret),
        });
      }

      const existingEmailUser = await UserModel.findOne({ email: firebaseUser.email });
      if (existingEmailUser) {
        return res.status(409).json({
          success: false,
          message: 'Email already registered. Sign in with your existing method.',
        });
      }

      const user = await UserModel.create({
        firebaseUid: firebaseUser.uid,
        fullName,
        email: firebaseUser.email,
        role,
        isVerified: firebaseUser.emailVerified,
        authProvider: 'firebase',
      });

      return res.status(201).json({
        success: true,
        message: 'Registration successful.',
        user: serializeUser(user),
        token: tokenSigner(String(user._id), jwtSecret),
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ success: false, message: 'Email already registered.' });
      }
      return next(error);
    }
  });

  app.post('/api/auth/firebase/login', authLimiter, async (req, res, next) => {
    try {
      const firebaseUser = await firebaseUserLookup(req.body.idToken);
      if (!firebaseUser.emailVerified) {
        return res.status(403).json({
          success: false,
          message: 'Verify your email address before signing in.',
        });
      }

      const user = await UserModel.findOne({ firebaseUid: firebaseUser.uid });

      if (!user) {
        const existingEmailUser = await UserModel.findOne({ email: firebaseUser.email });
        return res.status(existingEmailUser ? 409 : 404).json({
          success: false,
          message: existingEmailUser
            ? 'This account uses a different sign-in method.'
            : 'Account not found. Register first.',
        });
      }
      if (user.accountStatus !== 'active') {
        return res.status(403).json({
          success: false,
          message: 'This account is not active.',
        });
      }

      return res.json({
        success: true,
        message: 'Account found.',
        user: serializeUser(user),
        token: tokenSigner(String(user._id), jwtSecret),
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/profile-images/:userId', async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.userId)) {
        return res.status(404).json({ success: false, message: 'Profile image not found.' });
      }

      const user = await UserModel.findById(req.params.userId)
        .select('+profileImageData +profileImageMimeType')
        .lean();
      if (!user?.profileImageData || !user.profileImageMimeType) {
        return res.status(404).json({ success: false, message: 'Profile image not found.' });
      }

      res.set('Content-Type', user.profileImageMimeType);
      res.set('Cache-Control', 'no-store');
      res.set('X-Content-Type-Options', 'nosniff');
      return res.send(user.profileImageData);
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/users/me', authenticate, async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }

      return res.json({ success: true, user: serializeUser(user) });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/owner/verification', authenticate, async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (user.role !== 'owner') {
        return res.status(403).json({ success: false, message: 'Only property owners can request verification.' });
      }

      const verification = await OwnerVerificationModel.findOne({ ownerId: user._id });
      return res.json({
        success: true,
        verification: verification ? {
          status: verification.status,
          rejectionReason: verification.status === 'rejected' ? verification.rejectionReason : '',
          submittedAt: verification.submittedAt || verification.createdAt,
        } : { status: 'unverified', rejectionReason: '', submittedAt: null },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/owner/verification', authenticate, verificationUploadLimiter, parseVerificationUpload, async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (user.role !== 'owner') {
        return res.status(403).json({ success: false, message: 'Only property owners can request verification.' });
      }

      const existing = await OwnerVerificationModel.findOne({ ownerId: user._id });
      if (existing?.status === 'pending' || user.ownerVerificationStatus === 'approved') {
        return res.status(409).json({
          success: false,
          message: existing?.status === 'pending'
            ? 'Your verification request is already being reviewed.'
            : 'Your owner account is already verified.',
        });
      }

      const nidName = typeof req.body.nidName === 'string' ? req.body.nidName.trim() : '';
      const nidNumber = typeof req.body.nidNumber === 'string'
        ? req.body.nidNumber.replace(/[\s-]/g, '')
        : '';
      const frontImage = req.files?.frontImage?.[0];
      const backImage = req.files?.backImage?.[0];
      if (!nidName || nidName.length > 255) {
        return res.status(400).json({ success: false, message: 'Enter the name printed on your NID (up to 255 characters).' });
      }
      if (!/^(?:\d{10}|\d{13}|\d{17})$/.test(nidNumber)) {
        return res.status(400).json({ success: false, message: 'Enter a valid 10, 13, or 17 digit NID number.' });
      }
      if (!frontImage || !backImage) {
        return res.status(400).json({ success: false, message: 'Upload both the front and back of your NID.' });
      }
      if (!isValidImage(frontImage) || !isValidImage(backImage)) {
        return res.status(400).json({ success: false, message: 'The uploaded files must be valid JPEG, PNG, or WebP images.' });
      }

      const verification = await OwnerVerificationModel.findOneAndUpdate(
        { ownerId: user._id },
        {
          $set: {
            nidName,
            nidNumber,
            frontImage: frontImage.buffer,
            frontMimeType: frontImage.mimetype,
            backImage: backImage.buffer,
            backMimeType: backImage.mimetype,
            status: 'pending',
            rejectionReason: '',
            submittedAt: new Date(),
            reviewedAt: null,
            reviewedBy: null,
          },
          $setOnInsert: { ownerId: user._id },
        },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
      );
      await UserModel.findOneAndUpdate(
        { _id: user._id, accountStatus: 'active' },
        { $set: { isVerified: false, ownerVerificationStatus: 'pending' } },
        { new: true, runValidators: true },
      );

      return res.status(201).json({
        success: true,
        message: 'Your NID has been submitted for review.',
        verification: { status: verification.status, submittedAt: verification.submittedAt },
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          message: 'A verification request already exists. Refresh your status and try again.',
        });
      }
      return next(error);
    }
  });

  app.get('/api/admin/owner-verifications', authenticate, async (req, res, next) => {
    try {
      const admin = await UserModel.findById(req.userId);
      if (!admin || admin.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (admin.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Only admins can review owner verifications.' });
      }

      const status = req.query.status || 'pending';
      if (!['pending', 'approved', 'rejected'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Choose a valid verification status.' });
      }
      const verifications = await OwnerVerificationModel.find({ status })
        .sort({ createdAt: -1 })
        .limit(100)
        .populate('ownerId', 'fullName email')
        .lean();
      return res.json({
        success: true,
        verifications: verifications.map((verification) => ({
          id: String(verification._id),
          owner: {
            id: String(verification.ownerId?._id || verification.ownerId),
            fullName: verification.ownerId?.fullName || '',
            email: verification.ownerId?.email || '',
          },
          nidName: verification.nidName,
          nidNumber: verification.nidNumber,
          status: verification.status,
          submittedAt: verification.submittedAt || verification.createdAt,
        })),
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/admin/owner-verifications/:verificationId/documents/:side', authenticate, async (req, res, next) => {
    try {
      const admin = await UserModel.findById(req.userId);
      if (!admin || admin.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (admin.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Only admins can view NID documents.' });
      }
      if (!mongoose.isValidObjectId(req.params.verificationId) || !['front', 'back'].includes(req.params.side)) {
        return res.status(404).json({ success: false, message: 'NID document not found.' });
      }

      const verification = await OwnerVerificationModel.findById(req.params.verificationId);
      const image = verification?.[`${req.params.side}Image`];
      const mimeType = verification?.[`${req.params.side}MimeType`];
      if (!image || !['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
        return res.status(404).json({ success: false, message: 'NID document not found.' });
      }

      res.set({
        'Cache-Control': 'private, no-store',
        'Content-Disposition': 'inline',
        'X-Content-Type-Options': 'nosniff',
      });
      return res.type(mimeType).send(image);
    } catch (error) {
      return next(error);
    }
  });

  app.patch('/api/admin/owner-verifications/:verificationId', authenticate, async (req, res, next) => {
    try {
      const admin = await UserModel.findById(req.userId);
      if (!admin || admin.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (admin.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Only admins can review owner verifications.' });
      }
      if (!mongoose.isValidObjectId(req.params.verificationId)) {
        return res.status(404).json({ success: false, message: 'Verification request not found.' });
      }
      if (!['approve', 'reject'].includes(req.body.decision)) {
        return res.status(400).json({ success: false, message: 'Choose approve or reject.' });
      }
      const rejectionReason = typeof req.body.rejectionReason === 'string'
        ? req.body.rejectionReason.trim()
        : '';
      if (req.body.decision === 'reject' && (!rejectionReason || rejectionReason.length > 500)) {
        return res.status(400).json({ success: false, message: 'Provide a rejection reason of up to 500 characters.' });
      }

      const status = req.body.decision === 'approve' ? 'approved' : 'rejected';
      const verification = await OwnerVerificationModel.findOneAndUpdate(
        { _id: req.params.verificationId, status: 'pending' },
        {
          $set: {
            status,
            rejectionReason: status === 'rejected' ? rejectionReason : '',
            reviewedAt: new Date(),
            reviewedBy: admin._id,
          },
        },
        { new: true, runValidators: true },
      );
      if (!verification) {
        return res.status(404).json({ success: false, message: 'Pending verification request not found.' });
      }

      await UserModel.findOneAndUpdate(
        { _id: verification.ownerId },
        { $set: { isVerified: status === 'approved', ownerVerificationStatus: status } },
        { new: true, runValidators: true },
      );
      return res.json({ success: true, message: `Owner verification ${status}.`, status });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/properties/:propertyId/reports', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.propertyId)) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }

      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }

      const property = await AccommodationModel.findById(req.params.propertyId).lean();
      if (!property || property.status !== 'Available') {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }
      if (String(property.ownerId?._id || property.ownerId) === String(user._id)) {
        return res.status(403).json({ success: false, message: 'You cannot report your own listing.' });
      }

      const categories = new Set([
        'scam',
        'sexual-content',
        'violence',
        'discrimination',
        'misleading-information',
        'unsafe-property',
        'duplicate-listing',
        'other',
      ]);
      if (!categories.has(req.body.category)) {
        return res.status(400).json({ success: false, message: 'Choose a valid reason for this report.' });
      }
      if (req.body.details !== undefined && typeof req.body.details !== 'string') {
        return res.status(400).json({ success: false, message: 'Report details must be text.' });
      }

      const details = (req.body.details || '').trim();
      if (details.length > 1000) {
        return res.status(400).json({ success: false, message: 'Report details must be 1000 characters or fewer.' });
      }

      const report = await PropertyReportModel.create({
        propertyId: property._id,
        propertyTitle: property.title,
        reporterId: user._id,
        category: req.body.category,
        details,
      });

      return res.status(201).json({
        success: true,
        message: 'Thank you. Your report has been sent for review.',
        report: {
          id: report._id,
          propertyId: report.propertyId,
          category: report.category,
          status: report.status || 'pending',
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/admin/reports', authenticate, async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (user.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Only admins can review property reports.' });
      }

      const reports = await PropertyReportModel.find({})
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();
      return res.json({
        success: true,
        reports: reports.map((report) => ({
          id: String(report._id),
          propertyId: String(report.propertyId),
          propertyTitle: report.propertyTitle,
          reporterId: String(report.reporterId),
          category: report.category,
          details: report.details || '',
          status: report.status || 'pending',
          createdAt: report.createdAt,
        })),
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/admin/summary', authenticate, async (req, res, next) => {
    try {
      const admin = await UserModel.findById(req.userId);
      if (!admin || admin.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (admin.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Only admins can view the admin dashboard.' });
      }

      const [users, posts, pendingReports, pendingVerifications] = await Promise.all([
        UserModel.countDocuments({ role: { $in: ['tenant', 'owner'] } }),
        AccommodationModel.countDocuments({}),
        PropertyReportModel.countDocuments({ status: 'pending' }),
        OwnerVerificationModel.countDocuments({ status: 'pending' }),
      ]);
      return res.json({
        success: true,
        summary: { users, posts, pendingReports, pendingVerifications },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/admin/users', authenticate, async (req, res, next) => {
    try {
      const admin = await UserModel.findById(req.userId);
      if (!admin || admin.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (admin.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Only admins can manage users.' });
      }

      const users = await UserModel.find({})
        .sort({ createdAt: -1 })
        .limit(200)
        .lean();
      return res.json({
        success: true,
        users: users.map((user) => ({
          id: String(user._id),
          fullName: user.fullName,
          email: user.email,
          phone: user.phone || '',
          role: user.role,
          accountStatus: user.accountStatus,
          warningCount: Number.isInteger(user.warningCount) ? user.warningCount : (user.warnings || []).length,
          isVerified: user.role === 'owner'
            ? user.ownerVerificationStatus === 'approved'
            : user.isVerified === true,
          createdAt: user.createdAt,
        })),
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/admin/users/:userId', authenticate, async (req, res, next) => {
    try {
      const admin = await UserModel.findById(req.userId);
      if (!admin || admin.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (admin.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Only admins can view private user details.' });
      }
      if (!mongoose.isValidObjectId(req.params.userId)) {
        return res.status(404).json({ success: false, message: 'User not found.' });
      }

      const user = await UserModel.findById(req.params.userId);
      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found.' });
      }

      const [properties, marketplaceItems] = await Promise.all([
        AccommodationModel.find({ ownerId: user._id }).sort({ createdAt: -1 }).limit(100).lean(),
        MarketplaceItemModel.find({ sellerId: user._id }).sort({ createdAt: -1 }).limit(100).lean(),
      ]);

      return res.json({
        success: true,
        user: {
          id: String(user._id),
          fullName: user.fullName,
          email: user.email,
          profileImage: user.profileImage || '',
          phone: user.phone || '',
          address: user.address || '',
          occupation: user.occupation || '',
          role: user.role,
          authProvider: user.authProvider,
          accountStatus: user.accountStatus,
          isVerified: user.role === 'owner'
            ? user.ownerVerificationStatus === 'approved'
            : user.isVerified === true,
          ownerVerificationStatus: user.ownerVerificationStatus || 'unverified',
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
          warnings: (user.warnings || []).map((warning) => ({
            id: String(warning._id),
            reason: warning.reason,
            createdAt: warning.createdAt,
          })),
          warningCount: Number.isInteger(user.warningCount) ? user.warningCount : (user.warnings || []).length,
          properties: properties.map((property) => ({
            id: String(property._id),
            title: property.title,
            description: property.description || '',
            accommodationType: property.accommodation_type,
            city: property.city,
            location: property.location,
            address: property.address || '',
            monthlyRent: property.monthly_rent,
            rooms: property.number_of_rooms,
            bedrooms: property.bedrooms,
            bathrooms: property.bathrooms,
            facilities: property.facilities || [],
            images: getPropertyImageUrls(property),
            status: property.status,
            moderationStatus: property.moderationStatus || 'approved',
            createdAt: property.createdAt,
          })),
          marketplacePosts: marketplaceItems.map((item) => ({
            id: String(item._id),
            title: item.title,
            description: item.description || '',
            price: item.price,
            condition: item.condition,
            location: item.location,
            status: item.status,
            moderationStatus: item.moderationStatus || 'approved',
            images: getMarketplaceImageUrls(item),
            createdAt: item.createdAt,
          })),
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/admin/users/:userId/warnings', authenticate, async (req, res, next) => {
    try {
      const admin = await UserModel.findById(req.userId);
      if (!admin || admin.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (admin.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Only admins can warn users.' });
      }
      if (!mongoose.isValidObjectId(req.params.userId)) {
        return res.status(404).json({ success: false, message: 'User not found.' });
      }

      const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
      if (!reason || reason.length > 300) {
        return res.status(400).json({ success: false, message: 'Provide a warning message of up to 300 characters.' });
      }

      const user = await UserModel.findOneAndUpdate(
        { _id: req.params.userId, role: { $ne: 'admin' } },
        {
          $push: { warnings: { $each: [{ reason, adminId: admin._id }], $slice: -50 } },
          $inc: { warningCount: 1 },
        },
        { new: true, runValidators: true },
      );
      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found or cannot be warned.' });
      }

      const warning = user.warnings[user.warnings.length - 1];
      await saveNotification(user._id, admin, {
        type: 'admin-warning',
        title: 'Account warning from BashaBondhu',
        message: reason,
      }, user.role);
      return res.status(201).json({
        success: true,
        warning: {
          id: String(warning._id),
          reason: warning.reason,
          createdAt: warning.createdAt,
        },
        warningCount: user.warningCount,
      });
    } catch (error) {
      return next(error);
    }
  });

  app.patch('/api/admin/users/:userId/status', authenticate, async (req, res, next) => {
    try {
      const admin = await UserModel.findById(req.userId);
      if (!admin || admin.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (admin.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Only admins can manage users.' });
      }
      if (!mongoose.isValidObjectId(req.params.userId)) {
        return res.status(404).json({ success: false, message: 'User not found.' });
      }
      if (!['active', 'suspended'].includes(req.body.accountStatus)) {
        return res.status(400).json({ success: false, message: 'Account status must be active or suspended.' });
      }
      if (String(admin._id) === req.params.userId) {
        return res.status(400).json({ success: false, message: 'You cannot change your own account status.' });
      }

      const user = await UserModel.findOneAndUpdate(
        { _id: req.params.userId, role: { $ne: 'admin' } },
        { $set: { accountStatus: req.body.accountStatus } },
        { new: true, runValidators: true },
      );
      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found or cannot be managed.' });
      }
      return res.json({
        success: true,
        user: { id: String(user._id), accountStatus: user.accountStatus },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/admin/posts', authenticate, async (req, res, next) => {
    try {
      const admin = await UserModel.findById(req.userId);
      if (!admin || admin.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (admin.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Only admins can manage posts.' });
      }

      const posts = await AccommodationModel.find({})
        .sort({ createdAt: -1 })
        .limit(200)
        .populate('ownerId', 'fullName email')
        .lean();
      return res.json({
        success: true,
        posts: posts.map((post) => ({
          id: String(post._id),
          title: post.title,
          city: post.city,
          location: post.location,
          monthlyRent: post.monthly_rent,
          status: post.status,
          createdAt: post.createdAt,
          owner: {
            id: String(post.ownerId?._id || post.ownerId || ''),
            fullName: post.ownerId?.fullName || '',
            email: post.ownerId?.email || '',
          },
        })),
      });
    } catch (error) {
      return next(error);
    }
  });

  app.delete('/api/admin/posts/:postId', authenticate, async (req, res, next) => {
    try {
      const admin = await UserModel.findById(req.userId);
      if (!admin || admin.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (admin.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Only admins can remove posts.' });
      }
      if (!mongoose.isValidObjectId(req.params.postId)) {
        return res.status(404).json({ success: false, message: 'Post not found.' });
      }

      const post = await AccommodationModel.findByIdAndDelete(req.params.postId);
      if (!post) {
        return res.status(404).json({ success: false, message: 'Post not found.' });
      }
      await PropertyImageModel.deleteMany({ propertyId: post._id });
      return res.json({ success: true, message: 'Post removed.' });
    } catch (error) {
      return next(error);
    }
  });

  app.patch('/api/admin/reports/:reportId', authenticate, async (req, res, next) => {
    try {
      const admin = await UserModel.findById(req.userId);
      if (!admin || admin.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (admin.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Only admins can review property reports.' });
      }
      if (!mongoose.isValidObjectId(req.params.reportId)) {
        return res.status(404).json({ success: false, message: 'Report not found.' });
      }
      if (!['reviewed', 'dismissed'].includes(req.body.status)) {
        return res.status(400).json({ success: false, message: 'Choose reviewed or dismissed.' });
      }

      const report = await PropertyReportModel.findOneAndUpdate(
        { _id: req.params.reportId, status: 'pending' },
        { $set: { status: req.body.status } },
        { new: true, runValidators: true },
      );
      if (!report) {
        return res.status(404).json({ success: false, message: 'Pending report not found.' });
      }
      return res.json({ success: true, status: report.status });
    } catch (error) {
      return next(error);
    }
  });

  app.put('/api/users/me', authenticate, async (req, res, next) => {
    try {
      const allowedFields = ['fullName', 'phone', 'address', 'occupation'];
      const updates = {};
      for (const field of allowedFields) {
        if (Object.prototype.hasOwnProperty.call(req.body, field)) {
          updates[field] = req.body[field] === '' ? null : req.body[field];
        }
      }
      if (Object.prototype.hasOwnProperty.call(req.body, 'profileImage')) {
        const profileImage = req.body.profileImage === '' ? null : req.body.profileImage;
        if (!isStoredProfileImageUrl(profileImage, req.userId)) {
          updates.profileImage = profileImage;
          updates.profileImageData = null;
          updates.profileImageMimeType = null;
        }
      }

      if (typeof updates.fullName === 'string') {
        updates.fullName = updates.fullName.trim();
        if (!updates.fullName) {
          return res.status(400).json({ success: false, message: 'Enter your full name.' });
        }
      }

      const user = await UserModel.findOneAndUpdate(
        { _id: req.userId, accountStatus: 'active' },
        { $set: updates },
        { new: true, runValidators: true },
      );

      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }

      return res.json({ success: true, user: serializeUser(user) });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/users/me/profile-image', authenticate, parseProfileImageUpload, async (req, res, next) => {
    try {
      const [image] = req.files || [];
      if (!image) {
        return res.status(400).json({ success: false, message: 'Choose a profile photo to upload.' });
      }
      if (!isValidImage(image)) {
        return res.status(400).json({ success: false, message: 'The profile photo contents do not match its file type.' });
      }

      const profileImage = `/api/profile-images/${req.userId}`;
      const user = await UserModel.findOneAndUpdate(
        { _id: req.userId, accountStatus: 'active' },
        {
          $set: {
            profileImage,
            profileImageData: image.buffer,
            profileImageMimeType: image.mimetype,
          },
        },
        { new: true, runValidators: true },
      );
      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }

      return res.json({ success: true, user: serializeUser(user) });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/users/me/watchlist', authenticate, async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }

      const properties = await AccommodationModel.find({
        _id: { $in: user.watchlist || [] },
        status: 'Available',
      })
        .sort({ createdAt: -1 })
        .populate('ownerId', 'ownerVerificationStatus')
        .lean();

      return res.json({
        success: true,
        properties: properties.map((property) => ({
          _id: property._id,
          title: property.title,
          description: property.description,
          accommodation_type: property.accommodation_type,
          city: property.city,
          location: property.location,
          address: property.address,
          monthly_rent: property.monthly_rent,
          number_of_rooms: property.number_of_rooms,
          bedrooms: property.bedrooms,
          bathrooms: property.bathrooms,
          images: getPropertyImageUrls(property),
          gender: property.gender,
          rating: property.rating,
          createdAt: property.createdAt,
          isVerified: property.ownerId?.ownerVerificationStatus === 'approved',
        })),
      });
    } catch (error) {
      return next(error);
    }
  });

  app.put('/api/users/me/watchlist/:propertyId', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.propertyId)) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }
      if (typeof req.body.watched !== 'boolean') {
        return res.status(400).json({ success: false, message: 'Choose whether to save or remove this property.' });
      }

      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }

      const property = await AccommodationModel.findById(req.params.propertyId).lean();
      if (!property || property.status !== 'Available') {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }

      const update = req.body.watched
        ? { $addToSet: { watchlist: property._id } }
        : { $pull: { watchlist: property._id } };
      const updatedUser = await UserModel.findOneAndUpdate(
        { _id: req.userId, accountStatus: 'active' },
        update,
        { new: true, runValidators: true },
      );
      if (!updatedUser) {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }

      return res.json({ success: true, watched: req.body.watched });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/users/me/notifications', authenticate, async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }

      const notifications = [...(user.notifications || [])]
        .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt))
        .map((notification) => ({
          _id: notification._id,
          type: notification.type,
          title: notification.title,
          message: notification.message,
          propertyId: notification.propertyId,
          propertyTitle: notification.propertyTitle,
          marketplaceItemId: notification.marketplaceItemId,
          itemTitle: notification.itemTitle,
          chatId: notification.chatId,
          commentId: notification.commentId,
          replyId: notification.replyId,
          contactRequestId: notification.contactRequestId,
          visitRequestId: notification.visitRequestId,
          visitAt: notification.visitAt,
          isRead: notification.isRead,
          createdAt: notification.createdAt,
        }));

      return res.json({
        success: true,
        notifications,
        unreadCount: notifications.filter((notification) => !notification.isRead).length,
      });
    } catch (error) {
      return next(error);
    }
  });

  app.put('/api/users/me/notifications/:notificationId/read', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.notificationId)) {
        return res.status(404).json({ success: false, message: 'Notification not found.' });
      }

      const user = await UserModel.findOneAndUpdate(
        { _id: req.userId, accountStatus: 'active', 'notifications._id': req.params.notificationId },
        { $set: { 'notifications.$.isRead': true } },
        { new: true },
      );
      if (!user) {
        return res.status(404).json({ success: false, message: 'Notification not found.' });
      }

      const notification = user.notifications.find((item) => String(item._id) === req.params.notificationId);
      return res.json({ success: true, notification });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/chats', authenticate, async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }

      const conversations = await ConversationModel.find({ 'participants.userId': user._id })
        .sort({ updatedAt: -1 })
        .limit(100)
        .lean();
      const chats = conversations.map((conversation) => {
        const currentParticipant = conversation.participants.find(
          (participant) => String(participant.userId) === String(user._id),
        );
        const otherParticipant = conversation.participants.find(
          (participant) => String(participant.userId) !== String(user._id),
        );
        return {
          id: String(conversation._id),
          listingType: conversation.listingType,
          listingId: String(conversation.listingId),
          listingTitle: conversation.listingTitle,
          otherParticipant: {
            id: String(otherParticipant?.userId || ''),
            fullName: otherParticipant?.fullName || 'BashaBondhu member',
          },
          lastMessage: conversation.lastMessage || '',
          unreadCount: currentParticipant?.unreadCount || 0,
          updatedAt: conversation.updatedAt,
        };
      });
      return res.json({ success: true, chats });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/chats/start', authenticate, async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      const { listingType, listingId } = req.body;
      if (!['property', 'marketplace'].includes(listingType) || !mongoose.isValidObjectId(listingId)) {
        return res.status(400).json({ success: false, message: 'Choose a valid listing to message about.' });
      }
      const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
      if (!text || text.length > 2000) {
        return res.status(400).json({ success: false, message: 'Messages must be between 1 and 2000 characters.' });
      }

      const isProperty = listingType === 'property';
      const listing = isProperty
        ? await AccommodationModel.findById(listingId).lean()
        : await MarketplaceItemModel.findById(listingId).lean();
      const listingIsAvailable = listing && (
        isProperty ? listing.status === 'Available' : listing.status === 'available'
      );
      if (!listingIsAvailable) {
        return res.status(404).json({ success: false, message: 'This listing is no longer available.' });
      }

      const ownerId = isProperty
        ? String(listing.ownerId?._id || listing.ownerId)
        : String(listing.sellerId?._id || listing.sellerId);
      if (ownerId === String(user._id)) {
        return res.status(403).json({ success: false, message: 'You cannot message yourself about your listing.' });
      }
      const owner = await UserModel.findById(ownerId);
      if (!owner || owner.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'The listing owner is unavailable.' });
      }

      const participantIds = [String(user._id), String(owner._id)].sort();
      const conversationKey = `${listingType}:${listingId}:${participantIds.join(':')}`;
      const conversation = await ConversationModel.findOneAndUpdate(
        { conversationKey },
        {
          $setOnInsert: {
            conversationKey,
            listingType,
            listingId,
            listingTitle: listing.title,
            participants: [
              { userId: user._id, fullName: user.fullName },
              { userId: owner._id, fullName: owner.fullName },
            ],
          },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
      );
      const message = await ChatMessageModel.create({
        conversationId: conversation._id,
        senderId: user._id,
        senderName: user.fullName,
        text,
      });
      await ConversationModel.updateOne(
        { _id: conversation._id },
        { $set: { lastMessage: text }, $inc: { 'participants.$[recipient].unreadCount': 1 } },
        { arrayFilters: [{ 'recipient.userId': owner._id }] },
      );
      await saveNotification(owner._id, user, {
        type: 'chat-message',
        title: `${user.fullName.slice(0, 120)} sent you a message`,
        message: `${listing.title}: ${text}`.slice(0, 300),
        chatId: conversation._id,
        ...(isProperty
          ? { propertyId: listing._id, propertyTitle: listing.title }
          : { marketplaceItemId: listing._id, itemTitle: listing.title }),
      });
      emitChatMessage(req.app.get('io'), conversation, message);

      return res.status(201).json({
        success: true,
        conversation: {
          id: String(conversation._id),
          listingType,
          listingId: String(listing._id),
          listingTitle: listing.title,
          otherParticipant: { id: String(owner._id), fullName: owner.fullName },
        },
        message: {
          id: String(message._id),
          senderId: String(message.senderId),
          senderName: message.senderName,
          text: message.text,
          createdAt: message.createdAt,
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/chats/:conversationId/messages', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.conversationId)) {
        return res.status(404).json({ success: false, message: 'Chat not found.' });
      }
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      const conversation = await ConversationModel.findOne({
        _id: req.params.conversationId,
        'participants.userId': user._id,
      }).lean();
      if (!conversation) {
        return res.status(404).json({ success: false, message: 'Chat not found.' });
      }

      const messages = await ChatMessageModel.find({ conversationId: conversation._id })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();
      await ConversationModel.updateOne(
        { _id: conversation._id, 'participants.userId': user._id },
        { $set: { 'participants.$.unreadCount': 0 } },
      );
      return res.json({
        success: true,
        messages: messages.reverse().map((message) => ({
          id: String(message._id),
          senderId: String(message.senderId),
          senderName: message.senderName,
          text: message.text,
          createdAt: message.createdAt,
        })),
      });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/chats/:conversationId/messages', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.conversationId)) {
        return res.status(404).json({ success: false, message: 'Chat not found.' });
      }
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
      if (!text || text.length > 2000) {
        return res.status(400).json({ success: false, message: 'Messages must be between 1 and 2000 characters.' });
      }
      const conversation = await ConversationModel.findOne({
        _id: req.params.conversationId,
        'participants.userId': user._id,
      });
      if (!conversation) {
        return res.status(404).json({ success: false, message: 'Chat not found.' });
      }

      const recipient = conversation.participants.find(
        (participant) => String(participant.userId) !== String(user._id),
      );
      const message = await ChatMessageModel.create({
        conversationId: conversation._id,
        senderId: user._id,
        senderName: user.fullName,
        text,
      });
      await ConversationModel.updateOne(
        { _id: conversation._id },
        { $set: { lastMessage: text }, $inc: { 'participants.$[recipient].unreadCount': 1 } },
        { arrayFilters: [{ 'recipient.userId': recipient.userId }] },
      );
      await saveNotification(recipient.userId, user, {
        type: 'chat-message',
        title: `${user.fullName.slice(0, 120)} sent you a message`,
        message: `${conversation.listingTitle}: ${text}`.slice(0, 300),
        chatId: conversation._id,
        ...(conversation.listingType === 'property'
          ? { propertyId: conversation.listingId, propertyTitle: conversation.listingTitle }
          : { marketplaceItemId: conversation.listingId, itemTitle: conversation.listingTitle }),
      });
      emitChatMessage(req.app.get('io'), conversation, message);
      return res.status(201).json({
        success: true,
        message: {
          id: String(message._id),
          senderId: String(message.senderId),
          senderName: message.senderName,
          text: message.text,
          createdAt: message.createdAt,
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/owner/contact-requests', authenticate, async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (user.role !== 'owner') {
        return res.status(403).json({ success: false, message: 'Only property owners can review contact requests.' });
      }

      const properties = await AccommodationModel.find({
        ownerId: user._id,
        'contactRequests.0': { $exists: true },
      }).sort({ createdAt: -1 }).lean();
      const contactRequests = properties.flatMap((property) => (
        (property.contactRequests || []).map((contactRequest) => ({
          _id: contactRequest._id,
          status: contactRequest.status,
          requesterName: contactRequest.requesterName,
          requesterEmail: contactRequest.requesterEmail,
          createdAt: contactRequest.createdAt,
          updatedAt: contactRequest.updatedAt,
          property: {
            _id: property._id,
            title: property.title,
            city: property.city,
            location: property.location,
          },
        }))
      ));

      return res.json({ success: true, contactRequests });
    } catch (error) {
      return next(error);
    }
  });

  app.put('/api/owner/contact-requests/:requestId', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.requestId)) {
        return res.status(404).json({ success: false, message: 'Contact request not found.' });
      }
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (user.role !== 'owner') {
        return res.status(403).json({ success: false, message: 'Only property owners can review contact requests.' });
      }

      const { status } = req.body;
      if (!['accepted', 'rejected'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Choose accept or reject for this request.' });
      }

      const property = await AccommodationModel.findOneAndUpdate(
        {
          ownerId: user._id,
          contactRequests: {
            $elemMatch: { _id: req.params.requestId, status: 'pending' },
          },
        },
        {
          $set: {
            'contactRequests.$.status': status,
            'contactRequests.$.updatedAt': new Date(),
          },
        },
        { new: true, runValidators: true },
      );
      if (!property) {
        return res.status(404).json({ success: false, message: 'Pending contact request not found.' });
      }

      const contactRequest = property.contactRequests.find((item) => String(item._id) === req.params.requestId);
      await saveNotification(contactRequest.userId, user, {
        type: 'contact-request-decision',
        title: `Your contact request was ${status}`,
        message: `${property.title}: the owner ${status} your request.`,
        propertyId: property._id,
        propertyTitle: property.title,
        contactRequestId: contactRequest._id,
      }, 'tenant');

      return res.json({
        success: true,
        contactRequest: {
          _id: contactRequest._id,
          status: contactRequest.status,
          requesterName: contactRequest.requesterName,
          requesterEmail: contactRequest.requesterEmail,
          property: { _id: property._id, title: property.title },
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/owner/visit-requests', authenticate, async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (user.role !== 'owner') {
        return res.status(403).json({ success: false, message: 'Only property owners can review visit requests.' });
      }

      const properties = await AccommodationModel.find({
        ownerId: user._id,
        'visitRequests.0': { $exists: true },
      }).sort({ createdAt: -1 }).lean();
      const visitRequests = properties.flatMap((property) => (
        (property.visitRequests || []).map((visitRequest) => ({
          _id: visitRequest._id,
          status: visitRequest.status,
          requesterName: visitRequest.requesterName,
          requesterEmail: visitRequest.requesterEmail,
          visitAt: visitRequest.visitAt,
          createdAt: visitRequest.createdAt,
          updatedAt: visitRequest.updatedAt,
          property: {
            _id: property._id,
            title: property.title,
            city: property.city,
            location: property.location,
          },
        }))
      ));

      return res.json({ success: true, visitRequests });
    } catch (error) {
      return next(error);
    }
  });

  app.put('/api/owner/visit-requests/:requestId', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.requestId)) {
        return res.status(404).json({ success: false, message: 'Visit request not found.' });
      }
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (user.role !== 'owner') {
        return res.status(403).json({ success: false, message: 'Only property owners can review visit requests.' });
      }

      const { status } = req.body;
      if (!['accepted', 'rejected'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Choose accept or reject for this request.' });
      }

      const property = await AccommodationModel.findOneAndUpdate(
        {
          ownerId: user._id,
          visitRequests: {
            $elemMatch: { _id: req.params.requestId, status: 'pending' },
          },
        },
        {
          $set: {
            'visitRequests.$.status': status,
            'visitRequests.$.updatedAt': new Date(),
          },
        },
        { new: true, runValidators: true },
      );
      if (!property) {
        return res.status(404).json({ success: false, message: 'Pending visit request not found.' });
      }

      const visitRequest = property.visitRequests.find((item) => String(item._id) === req.params.requestId);
      await saveNotification(visitRequest.userId, user, {
        type: 'visit-request-decision',
        title: `Your visit request was ${status}`,
        message: `${property.title}: the owner ${status} your visit request.`,
        propertyId: property._id,
        propertyTitle: property.title,
        visitRequestId: visitRequest._id,
        visitAt: visitRequest.visitAt,
      }, 'tenant');

      return res.json({
        success: true,
        visitRequest: {
          _id: visitRequest._id,
          status: visitRequest.status,
          visitAt: visitRequest.visitAt,
          property: { _id: property._id, title: property.title },
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/properties', authenticate, parsePropertyImageUpload, async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (user.role !== 'owner') {
        return res.status(403).json({ success: false, message: 'Only property owners can create listings.' });
      }

      let propertyData = req.body;
      if (req.is('multipart/form-data')) {
        try {
          propertyData = JSON.parse(req.body.property || '{}');
        } catch {
          return res.status(400).json({ success: false, message: 'Property details must contain valid JSON.' });
        }
      }
      const uploadedImages = req.files || [];
      if (uploadedImages.some((file) => !isValidImage(file))) {
        return res.status(400).json({ success: false, message: 'The uploaded files must be valid JPEG, PNG, or WebP images.' });
      }
      if (!isPropertyPhotoUploadWithinLimit(uploadedImages)) {
        return res.status(413).json({
          success: false,
          message: 'Property photos must total 12 MB or less per listing.',
        });
      }
      if (propertyData.images !== undefined && !Array.isArray(propertyData.images)) {
        return res.status(400).json({ success: false, message: 'Property image URLs must be a list.' });
      }
      if ((propertyData.images || []).some((image) => typeof image !== 'string')) {
        return res.status(400).json({ success: false, message: 'Property images must be uploaded as image files.' });
      }
      if (propertyData.facilities !== undefined && !Array.isArray(propertyData.facilities)) {
        return res.status(400).json({ success: false, message: 'Property facilities must be a list.' });
      }

      const property = await AccommodationModel.create({
        title: propertyData.title,
        description: propertyData.description || '',
        accommodation_type: propertyData.accommodation_type,
        city: propertyData.city,
        location: propertyData.location,
        address: propertyData.address || '',
        monthly_rent: propertyData.monthly_rent,
        number_of_rooms: propertyData.number_of_rooms,
        bedrooms: propertyData.bedrooms,
        bathrooms: propertyData.bathrooms,
        facilities: propertyData.facilities || [],
        images: [
          ...(propertyData.images || []),
          ...uploadedImages.map((file) => ({
            _id: new mongoose.Types.ObjectId(),
            data: mongoose.mongo.BSON.Binary.createFromBase64(file.buffer.toString('base64')),
            mimeType: file.mimetype,
          })),
        ],
        status: propertyData.status || 'Available',
        gender: propertyData.gender,
        email: user.email,
        rating: 0,
        ownerId: user._id,
      });

      return res.status(201).json({
        success: true,
        property: { ...property.toObject(), images: getPropertyImageUrls(property) },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.put('/api/properties/:propertyId', authenticate, parsePropertyImageUpload, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.propertyId)) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }

      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (user.role !== 'owner') {
        return res.status(403).json({ success: false, message: 'Only property owners can update listings.' });
      }

      let propertyData = req.body;
      if (req.is('multipart/form-data')) {
        try {
          propertyData = JSON.parse(req.body.property || '{}');
        } catch {
          return res.status(400).json({ success: false, message: 'Property details must contain valid JSON.' });
        }
      }
      if (!propertyData || typeof propertyData !== 'object' || Array.isArray(propertyData)) {
        return res.status(400).json({ success: false, message: 'Property details must be an object.' });
      }
      if (!Array.isArray(propertyData.images) || propertyData.images.some((image) => typeof image !== 'string')) {
        return res.status(400).json({ success: false, message: 'Property images must be a list of existing image URLs.' });
      }
      if (propertyData.facilities !== undefined && !Array.isArray(propertyData.facilities)) {
        return res.status(400).json({ success: false, message: 'Property facilities must be a list.' });
      }

      const existingProperty = await AccommodationModel.findById(req.params.propertyId);
      if (!existingProperty || String(existingProperty.ownerId) !== String(user._id)) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }

      const existingImages = existingProperty.images || [];
      const retainedImages = [];
      for (const requestedImage of propertyData.images) {
        let requestedPath;
        try {
          requestedPath = new URL(requestedImage, 'http://localhost').pathname;
        } catch {
          return res.status(400).json({ success: false, message: 'Choose only existing photos from this property.' });
        }
        const retainedImage = existingImages.find((image) => {
          if (typeof image === 'string') return image === requestedImage;
          if (!image?._id) return false;
          return requestedPath === `/api/property-images/${existingProperty._id}/${image._id}`;
        });
        if (!retainedImage || retainedImages.includes(retainedImage)) {
          return res.status(400).json({ success: false, message: 'Choose only existing photos from this property.' });
        }
        retainedImages.push(retainedImage);
      }

      const uploadedImages = req.files || [];
      if (uploadedImages.some((file) => !isValidImage(file))) {
        return res.status(400).json({ success: false, message: 'The uploaded files must be valid JPEG, PNG, or WebP images.' });
      }
      if (retainedImages.length + uploadedImages.length > 6) {
        return res.status(400).json({ success: false, message: 'Upload up to 6 property photos.' });
      }
      const retainedImageSizes = retainedImages.flatMap((image) => {
        const buffer = typeof image === 'object' ? getImageBuffer(image.data) : null;
        return buffer ? [{ size: buffer.length }] : [];
      });
      if (!isPropertyPhotoUploadWithinLimit([...retainedImageSizes, ...uploadedImages])) {
        return res.status(413).json({
          success: false,
          message: 'Property photos must total 12 MB or less per listing.',
        });
      }

      const property = await AccommodationModel.findOneAndUpdate(
        { _id: req.params.propertyId, ownerId: user._id },
        {
          $set: {
            title: propertyData.title,
            description: propertyData.description || '',
            accommodation_type: propertyData.accommodation_type,
            city: propertyData.city,
            location: propertyData.location,
            address: propertyData.address || '',
            monthly_rent: propertyData.monthly_rent,
            number_of_rooms: propertyData.number_of_rooms,
            bedrooms: propertyData.bedrooms,
            bathrooms: propertyData.bathrooms,
            facilities: propertyData.facilities || [],
            images: [
              ...retainedImages,
              ...uploadedImages.map((file) => ({
                _id: new mongoose.Types.ObjectId(),
                data: mongoose.mongo.BSON.Binary.createFromBase64(file.buffer.toString('base64')),
                mimeType: file.mimetype,
              })),
            ],
            status: propertyData.status,
            gender: propertyData.gender,
          },
        },
        { new: true, runValidators: true },
      );
      if (!property) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }

      const propertyObject = typeof property.toObject === 'function' ? property.toObject() : property;
      return res.json({
        success: true,
        property: { ...propertyObject, images: getPropertyImageUrls(property) },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.delete('/api/properties/:propertyId', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.propertyId)) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }

      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (user.role !== 'owner') {
        return res.status(403).json({ success: false, message: 'Only property owners can delete listings.' });
      }

      const property = await AccommodationModel.findOneAndDelete({
        _id: req.params.propertyId,
        ownerId: user._id,
      });
      if (!property) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }
      await PropertyImageModel.deleteMany({ propertyId: property._id });
      return res.json({ success: true, message: 'Property deleted.' });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/property-images/:propertyId/:photoId', async (req, res, next) => {
    try {
      if (
        !mongoose.isValidObjectId(req.params.propertyId)
        || !mongoose.isValidObjectId(req.params.photoId)
      ) {
        return res.status(404).json({ success: false, message: 'Property image not found.' });
      }

      const property = await AccommodationModel.findById(req.params.propertyId);
      const image = property?.images?.find((item) => (
        item && typeof item === 'object' && String(item._id) === req.params.photoId
      ));
      const imageBuffer = image ? getImageBuffer(image.data) : null;
      if (
        !imageBuffer
        || !['image/jpeg', 'image/png', 'image/webp'].includes(image.mimeType)
      ) {
        return res.status(404).json({ success: false, message: 'Property image not found.' });
      }
      res.set({
        'Cache-Control': 'public, max-age=86400',
        'Cross-Origin-Resource-Policy': 'cross-origin',
        'X-Content-Type-Options': 'nosniff',
      });
      return res.type(image.mimeType).send(imageBuffer);
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/property-images/:imageId', async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.imageId)) {
        return res.status(404).json({ success: false, message: 'Property image not found.' });
      }

      const image = await PropertyImageModel.findById(req.params.imageId);
      if (!image || !['image/jpeg', 'image/png', 'image/webp'].includes(image.mimeType)) {
        return res.status(404).json({ success: false, message: 'Property image not found.' });
      }
      const property = await AccommodationModel.findById(image.propertyId).lean();
      if (!property) {
        return res.status(404).json({ success: false, message: 'Property image not found.' });
      }
      res.set({
        'Cache-Control': 'public, max-age=86400',
        'Cross-Origin-Resource-Policy': 'cross-origin',
        'X-Content-Type-Options': 'nosniff',
      });
      return res.type(image.mimeType).send(image.data);
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/properties/mine', authenticate, async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (user.role !== 'owner') {
        return res.status(403).json({ success: false, message: 'Only property owners can view listings.' });
      }

      const properties = await AccommodationModel.find({ ownerId: user._id }).sort({ createdAt: -1 }).lean();
      return res.json({
        success: true,
        properties: properties.map((property) => ({
          ...property,
          images: getPropertyImageUrls(property),
        })),
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/properties/:propertyId', async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.propertyId)) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }

      const property = await AccommodationModel.findById(req.params.propertyId)
        .populate('ownerId', 'fullName ownerVerificationStatus')
        .lean();
      if (!property) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }

      return res.json({
        success: true,
        property: {
          _id: property._id,
          title: property.title,
          description: property.description,
          accommodation_type: property.accommodation_type,
          city: property.city,
          location: property.location,
          address: property.address,
          monthly_rent: property.monthly_rent,
          number_of_rooms: property.number_of_rooms,
          bedrooms: property.bedrooms,
          bathrooms: property.bathrooms,
          facilities: property.facilities,
          images: getPropertyImageUrls(property),
          gender: property.gender,
          status: property.status,
          rating: property.rating,
          createdAt: property.createdAt,
          owner: {
            id: String(property.ownerId?._id || property.ownerId || ''),
            fullName: property.ownerId?.fullName || 'Property owner',
            isVerified: property.ownerId?.ownerVerificationStatus === 'approved',
          },
          comments: (property.comments || []).map((comment) => ({
            _id: comment._id,
            author: comment.author,
            text: comment.text,
            createdAt: comment.createdAt,
            replies: (comment.replies || []).map((reply) => ({
              _id: reply._id,
              author: reply.author,
              text: reply.text,
              createdAt: reply.createdAt,
            })),
          })),
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/properties/:propertyId/comments', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.propertyId)) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }

      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }

      const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
      if (!text || text.length > 1000) {
        return res.status(400).json({ success: false, message: 'Comments must be between 1 and 1000 characters.' });
      }

      const property = await AccommodationModel.findOneAndUpdate(
        { _id: req.params.propertyId, status: 'Available' },
        {
          $push: {
            comments: {
              $each: [{ userId: req.userId, author: user.fullName, text }],
              $slice: -200,
            },
          },
        },
        { new: true, runValidators: true },
      );
      if (!property) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }

      const comment = property.comments[property.comments.length - 1];
      await notifyPropertyOwner(property, user, {
        type: 'comment',
        title: `${user.fullName} commented on your listing`,
        message: `${property.title}: ${text.slice(0, 180)}`,
        propertyId: property._id,
        propertyTitle: property.title,
        commentId: comment._id,
      });
      return res.status(201).json({
        success: true,
        comment: {
          _id: comment._id,
          author: comment.author,
          text: comment.text,
          createdAt: comment.createdAt,
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/properties/:propertyId/comments/:commentId/replies', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.propertyId) || !mongoose.isValidObjectId(req.params.commentId)) {
        return res.status(404).json({ success: false, message: 'Comment not found.' });
      }

      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }

      const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
      if (!text || text.length > 1000) {
        return res.status(400).json({ success: false, message: 'Replies must be between 1 and 1000 characters.' });
      }

      const property = await AccommodationModel.findOneAndUpdate(
        {
          _id: req.params.propertyId,
          status: 'Available',
          'comments._id': req.params.commentId,
        },
        {
          $push: {
            'comments.$.replies': {
              $each: [{ userId: req.userId, author: user.fullName, text }],
              $slice: -100,
            },
          },
        },
        { new: true, runValidators: true },
      );
      if (!property) {
        return res.status(404).json({ success: false, message: 'Comment not found.' });
      }

      const comment = property.comments.find((item) => String(item._id) === req.params.commentId);
      const reply = comment.replies[comment.replies.length - 1];
      const notificationRecipients = new Map([
        [String(comment.userId), 'comment-author'],
        [String(property.ownerId), 'listing-owner'],
      ]);
      for (const [recipientId, recipientType] of notificationRecipients) {
        const isCommentAuthor = recipientType === 'comment-author';
        await saveNotification(recipientId, user, {
          type: 'reply',
          title: isCommentAuthor
            ? `${user.fullName} replied to your comment`
            : `${user.fullName} replied to a comment on your listing`,
          message: `${property.title}: ${text.slice(0, 180)}`,
          propertyId: property._id,
          propertyTitle: property.title,
          commentId: comment._id,
          replyId: reply._id,
        }, isCommentAuthor ? undefined : 'owner');
      }
      return res.status(201).json({
        success: true,
        reply: {
          _id: reply._id,
          author: reply.author,
          text: reply.text,
          createdAt: reply.createdAt,
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/properties/:propertyId/contact-requests', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.propertyId)) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (user.role !== 'tenant') {
        return res.status(403).json({ success: false, message: 'Only tenants can request property contact.' });
      }

      const existingProperty = await AccommodationModel.findById(req.params.propertyId).lean();
      if (!existingProperty || existingProperty.status !== 'Available') {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }
      if (String(existingProperty.ownerId) === String(user._id)) {
        return res.status(403).json({ success: false, message: 'You cannot request contact for your own listing.' });
      }
      if ((existingProperty.contactRequests || []).some((item) => (
        String(item.userId) === String(user._id) && item.status === 'pending'
      ))) {
        return res.status(409).json({ success: false, message: 'You already have a pending request for this listing.' });
      }

      const property = await AccommodationModel.findOneAndUpdate(
        {
          _id: req.params.propertyId,
          status: 'Available',
          ownerId: { $ne: user._id },
          contactRequests: { $not: { $elemMatch: { userId: user._id, status: 'pending' } } },
        },
        {
          $push: {
            contactRequests: {
              $each: [{
                userId: user._id,
                requesterName: user.fullName,
                requesterEmail: user.email,
              }],
              $slice: -200,
            },
          },
        },
        { new: true, runValidators: true },
      );
      if (!property) {
        return res.status(409).json({ success: false, message: 'A pending request already exists or the listing changed.' });
      }

      const contactRequest = property.contactRequests[property.contactRequests.length - 1];
      await notifyPropertyOwner(property, user, {
        type: 'contact-request',
        title: `${user.fullName} requested to contact you`,
        message: `${property.title} · ${user.email}`,
        propertyId: property._id,
        propertyTitle: property.title,
        contactRequestId: contactRequest._id,
      });

      return res.status(201).json({
        success: true,
        contactRequest: {
          _id: contactRequest._id,
          status: contactRequest.status,
          propertyId: property._id,
          propertyTitle: property.title,
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/properties/:propertyId/contact-requests/mine', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.propertyId)) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (user.role !== 'tenant') {
        return res.status(403).json({ success: false, message: 'Only tenants can view their contact requests.' });
      }

      const property = await AccommodationModel.findById(req.params.propertyId).lean();
      if (!property) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }
      const contactRequest = [...(property.contactRequests || [])]
        .filter((item) => String(item.userId) === String(user._id))
        .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt))[0];

      return res.json({
        success: true,
        contactRequest: contactRequest ? {
          _id: contactRequest._id,
          status: contactRequest.status,
          createdAt: contactRequest.createdAt,
          updatedAt: contactRequest.updatedAt,
          propertyId: property._id,
          propertyTitle: property.title,
        } : null,
      });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/properties/:propertyId/visit-requests', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.propertyId)) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (user.role !== 'tenant') {
        return res.status(403).json({ success: false, message: 'Only tenants can request a property visit.' });
      }

      const visitAt = typeof req.body.visitAt === 'string' ? new Date(req.body.visitAt) : null;
      if (!visitAt || Number.isNaN(visitAt.getTime()) || visitAt.getTime() <= Date.now()) {
        return res.status(400).json({ success: false, message: 'Choose a future date and time for the visit.' });
      }

      const existingProperty = await AccommodationModel.findById(req.params.propertyId).lean();
      if (!existingProperty || existingProperty.status !== 'Available') {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }
      if (String(existingProperty.ownerId) === String(user._id)) {
        return res.status(403).json({ success: false, message: 'You cannot request a visit for your own listing.' });
      }
      if ((existingProperty.visitRequests || []).some((item) => (
        String(item.userId) === String(user._id) && item.status === 'pending'
      ))) {
        return res.status(409).json({ success: false, message: 'You already have a pending visit request for this listing.' });
      }

      const property = await AccommodationModel.findOneAndUpdate(
        {
          _id: req.params.propertyId,
          status: 'Available',
          ownerId: { $ne: user._id },
          visitRequests: { $not: { $elemMatch: { userId: user._id, status: 'pending' } } },
        },
        {
          $push: {
            visitRequests: {
              $each: [{
                userId: user._id,
                requesterName: user.fullName,
                requesterEmail: user.email,
                visitAt,
              }],
              $slice: -200,
            },
          },
        },
        { new: true, runValidators: true },
      );
      if (!property) {
        return res.status(409).json({ success: false, message: 'A pending visit request already exists or the listing changed.' });
      }

      const visitRequest = property.visitRequests[property.visitRequests.length - 1];
      await notifyPropertyOwner(property, user, {
        type: 'visit-request',
        title: `${user.fullName} requested a property visit`,
        message: `${property.title}: a tenant requested a visit.`,
        propertyId: property._id,
        propertyTitle: property.title,
        visitRequestId: visitRequest._id,
        visitAt,
      });

      return res.status(201).json({
        success: true,
        visitRequest: {
          _id: visitRequest._id,
          status: visitRequest.status,
          visitAt: visitRequest.visitAt,
          createdAt: visitRequest.createdAt,
          propertyId: property._id,
          propertyTitle: property.title,
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/properties/:propertyId/visit-requests/mine', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.propertyId)) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (user.role !== 'tenant') {
        return res.status(403).json({ success: false, message: 'Only tenants can view their visit requests.' });
      }

      const property = await AccommodationModel.findById(req.params.propertyId).lean();
      if (!property) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }
      const visitRequest = [...(property.visitRequests || [])]
        .filter((item) => String(item.userId) === String(user._id))
        .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt))[0];

      return res.json({
        success: true,
        visitRequest: visitRequest ? {
          _id: visitRequest._id,
          status: visitRequest.status,
          visitAt: visitRequest.visitAt,
          createdAt: visitRequest.createdAt,
          updatedAt: visitRequest.updatedAt,
          propertyId: property._id,
          propertyTitle: property.title,
        } : null,
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/properties/:propertyId/contact-details', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.propertyId)) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }

      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      if (user.role !== 'tenant') {
        return res.status(403).json({ success: false, message: 'Only tenants can view owner contact details.' });
      }

      const property = await AccommodationModel.findById(req.params.propertyId)
        .populate('ownerId', 'fullName email phone occupation')
        .lean();
      if (!property) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }

      const acceptedRequest = (property.contactRequests || []).some((contactRequest) => (
        String(contactRequest.userId) === String(user._id) && contactRequest.status === 'accepted'
      ));
      if (!acceptedRequest) {
        return res.status(403).json({ success: false, message: 'The owner must accept your contact request first.' });
      }

      return res.json({
        success: true,
        owner: {
          fullName: property.ownerId?.fullName || 'Property owner',
          email: property.ownerId?.email || '',
          phone: property.ownerId?.phone || '',
          occupation: property.ownerId?.occupation || '',
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/properties', async (req, res, next) => {
    try {
      const properties = await AccommodationModel.find({})
        .sort({ createdAt: -1 })
        .populate('ownerId', 'ownerVerificationStatus')
        .lean();

      const publicProperties = properties.map((property) => ({
        _id: property._id,
        title: property.title,
        description: property.description,
        accommodation_type: property.accommodation_type,
        city: property.city,
        location: property.location,
        address: property.address,
        monthly_rent: property.monthly_rent,
        number_of_rooms: property.number_of_rooms,
        bedrooms: property.bedrooms,
        bathrooms: property.bathrooms,
        images: getPropertyImageUrls(property),
        gender: property.gender,
        status: property.status,
        rating: property.rating,
        createdAt: property.createdAt,
        isVerified: property.ownerId?.ownerVerificationStatus === 'approved',
      }));

      return res.json({ success: true, properties: publicProperties });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/marketplace/items', async (req, res, next) => {
    try {
      const items = await MarketplaceItemModel.find({ status: { $in: ['available', 'sold'] } })
        .sort({ createdAt: -1 })
        .lean();
      const search = String(req.query.search || '').trim().toLowerCase();
      const matchingItems = search
        ? items.filter((item) => [item.title, item.description, item.location]
          .some((value) => String(value || '').toLowerCase().includes(search)))
        : items;
      return res.json({
        success: true,
        items: matchingItems.map((item) => serializeMarketplaceItem(item)),
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/marketplace/items/:itemId', async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.itemId)) {
        return res.status(404).json({ success: false, message: 'Item not found.' });
      }
      const item = await MarketplaceItemModel.findById(req.params.itemId).lean();
      if (!item) {
        return res.status(404).json({ success: false, message: 'Item not found.' });
      }
      return res.json({ success: true, item: serializeMarketplaceItem(item) });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/marketplace/items/:itemId/comments', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.itemId)) {
        return res.status(404).json({ success: false, message: 'Item not found.' });
      }
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
      if (!text || text.length > 1000) {
        return res.status(400).json({ success: false, message: 'Comments must be between 1 and 1000 characters.' });
      }

      const item = await MarketplaceItemModel.findOneAndUpdate(
        { _id: req.params.itemId, status: 'available' },
        {
          $push: {
            comments: {
              $each: [{ userId: req.userId, author: user.fullName, text }],
              $slice: -200,
            },
          },
        },
        { new: true, runValidators: true },
      );
      if (!item) {
        return res.status(404).json({ success: false, message: 'Item not found.' });
      }

      const comment = item.comments[item.comments.length - 1];
      await saveNotification(item.sellerId, user, {
        type: 'comment',
        title: `${user.fullName} commented on your item`,
        message: `${item.title}: ${text.slice(0, 180)}`,
        marketplaceItemId: item._id,
        itemTitle: item.title,
        commentId: comment._id,
      });
      return res.status(201).json({
        success: true,
        comment: {
          _id: comment._id,
          author: comment.author,
          text: comment.text,
          createdAt: comment.createdAt,
          replies: [],
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/marketplace/items/:itemId/comments/:commentId/replies', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.itemId) || !mongoose.isValidObjectId(req.params.commentId)) {
        return res.status(404).json({ success: false, message: 'Comment not found.' });
      }
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
      if (!text || text.length > 1000) {
        return res.status(400).json({ success: false, message: 'Replies must be between 1 and 1000 characters.' });
      }

      const item = await MarketplaceItemModel.findOneAndUpdate(
        {
          _id: req.params.itemId,
          status: 'available',
          'comments._id': req.params.commentId,
        },
        {
          $push: {
            'comments.$.replies': {
              $each: [{ userId: req.userId, author: user.fullName, text }],
              $slice: -100,
            },
          },
        },
        { new: true, runValidators: true },
      );
      if (!item) {
        return res.status(404).json({ success: false, message: 'Comment not found.' });
      }

      const comment = item.comments.find((entry) => String(entry._id) === req.params.commentId);
      const reply = comment.replies[comment.replies.length - 1];
      const notificationRecipients = new Map([
        [String(comment.userId), 'comment-author'],
        [String(item.sellerId), 'listing-seller'],
      ]);
      for (const [recipientId, recipientType] of notificationRecipients) {
        const isCommentAuthor = recipientType === 'comment-author';
        await saveNotification(recipientId, user, {
          type: 'reply',
          title: isCommentAuthor
            ? `${user.fullName} replied to your comment`
            : `${user.fullName} replied to a comment on your item`,
          message: `${item.title}: ${text.slice(0, 180)}`,
          marketplaceItemId: item._id,
          itemTitle: item.title,
          commentId: comment._id,
          replyId: reply._id,
        });
      }
      return res.status(201).json({
        success: true,
        reply: {
          _id: reply._id,
          author: reply.author,
          text: reply.text,
          createdAt: reply.createdAt,
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/marketplace/items', authenticate, parseMarketplaceImageUpload, async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }

      let itemData = req.body;
      if (req.is('multipart/form-data')) {
        try {
          itemData = JSON.parse(req.body.item || '{}');
        } catch {
          return res.status(400).json({ success: false, message: 'Item details must contain valid JSON.' });
        }
      }
      if (!itemData || typeof itemData !== 'object' || Array.isArray(itemData)) {
        return res.status(400).json({ success: false, message: 'Item details must be an object.' });
      }
      const title = typeof itemData.title === 'string' ? itemData.title.trim() : '';
      const location = typeof itemData.location === 'string' ? itemData.location.trim() : '';
      const description = typeof itemData.description === 'string' ? itemData.description.trim() : '';
      const price = Number(itemData.price);
      if (!title || title.length > 120 || !location || location.length > 255) {
        return res.status(400).json({ success: false, message: 'Enter an item name and location within the allowed length.' });
      }
      if (description.length > 2000) {
        return res.status(400).json({ success: false, message: 'The description must be 2000 characters or fewer.' });
      }
      if (!Number.isFinite(price) || price <= 0) {
        return res.status(400).json({ success: false, message: 'Enter a valid price greater than zero.' });
      }
      if (!['New', 'Like new', 'Good', 'Fair'].includes(itemData.condition)) {
        return res.status(400).json({ success: false, message: 'Choose a valid item condition.' });
      }

      const uploadedImages = req.files || [];
      if (uploadedImages.some((file) => !isValidImage(file))) {
        return res.status(400).json({ success: false, message: 'The uploaded files must be valid JPEG, PNG, or WebP images.' });
      }
      if (!isMarketplacePhotoUploadWithinLimit(uploadedImages)) {
        return res.status(413).json({
          success: false,
          message: 'Item photos must total 12 MB or less per listing.',
        });
      }

      const item = await MarketplaceItemModel.create({
        title,
        description,
        price,
        condition: itemData.condition,
        location,
        sellerId: user._id,
        sellerName: user.fullName,
        images: uploadedImages.map((file) => ({
          _id: new mongoose.Types.ObjectId(),
          data: mongoose.mongo.BSON.Binary.createFromBase64(file.buffer.toString('base64')),
          mimeType: file.mimetype,
        })),
      });
      return res.status(201).json({
        success: true,
        item: serializeMarketplaceItem(item.toObject()),
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/marketplace/my-items', authenticate, async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      const items = await MarketplaceItemModel.find({ sellerId: user._id })
        .sort({ createdAt: -1 })
        .lean();
      return res.json({
        success: true,
        items: items.map((item) => serializeMarketplaceItem(item, true)),
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/marketplace/my-orders', authenticate, async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      const items = await MarketplaceItemModel.find({ 'orders.buyerId': user._id })
        .sort({ createdAt: -1 })
        .lean();
      const orders = items.flatMap((item) => (
        (item.orders || [])
          .filter((order) => String(order.buyerId) === String(user._id))
          .map((order) => ({
            item: {
              _id: item._id,
              title: item.title,
              price: item.price,
              location: item.location,
              sellerId: String(item.sellerId),
              sellerName: item.sellerName,
              status: item.status,
              images: getMarketplaceImageUrls(item),
            },
            order: {
              _id: order._id,
              amount: order.amount,
              status: order.status,
              createdAt: order.createdAt,
            },
          }))
      ));
      return res.json({ success: true, orders });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/marketplace/items/:itemId/my-order', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.itemId)) {
        return res.status(404).json({ success: false, message: 'Item not found.' });
      }
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      const item = await MarketplaceItemModel.findById(req.params.itemId).lean();
      if (!item) {
        return res.status(404).json({ success: false, message: 'Item not found.' });
      }
      const order = [...(item.orders || [])]
        .reverse()
        .find((entry) => String(entry.buyerId) === String(user._id));
      return res.json({ success: true, order: order || null });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/marketplace/items/:itemId/orders', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.itemId)) {
        return res.status(404).json({ success: false, message: 'Item not found.' });
      }
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      const listing = await MarketplaceItemModel.findById(req.params.itemId).lean();
      if (!listing) {
        return res.status(404).json({ success: false, message: 'Item not found.' });
      }
      if (String(listing.sellerId) === String(user._id)) {
        return res.status(403).json({ success: false, message: 'You cannot order your own item.' });
      }
      if (listing.status !== 'available') {
        return res.status(409).json({ success: false, message: 'This item is no longer available.' });
      }

      const item = await MarketplaceItemModel.findOneAndUpdate(
        {
          _id: req.params.itemId,
          status: 'available',
          orders: { $not: { $elemMatch: { status: 'pending' } } },
        },
        {
          $push: {
            orders: {
              buyerId: user._id,
              buyerName: user.fullName,
              amount: listing.price,
              status: 'pending',
            },
          },
        },
        { new: true, runValidators: true },
      );
      if (!item) {
        return res.status(409).json({
          success: false,
          message: 'Another buyer already has a pending order request for this item.',
        });
      }

      const order = item.orders[item.orders.length - 1];
      await saveNotification(item.sellerId, user, {
        type: 'marketplace-order',
        title: `${user.fullName} requested to buy your item`,
        message: `${item.title}: ৳${Number(order.amount).toLocaleString('en-BD')}`,
        marketplaceItemId: item._id,
        itemTitle: item.title,
      });
      return res.status(201).json({ success: true, order });
    } catch (error) {
      return next(error);
    }
  });

  app.patch('/api/marketplace/items/:itemId/orders/:orderId', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.itemId) || !mongoose.isValidObjectId(req.params.orderId)) {
        return res.status(404).json({ success: false, message: 'Order not found.' });
      }
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      const item = await MarketplaceItemModel.findById(req.params.itemId);
      if (!item || String(item.sellerId) !== String(user._id)) {
        return res.status(404).json({ success: false, message: 'Item not found.' });
      }
      const order = item.orders.id
        ? item.orders.id(req.params.orderId)
        : item.orders.find((entry) => String(entry._id) === req.params.orderId);
      if (!order) {
        return res.status(404).json({ success: false, message: 'Order not found.' });
      }
      if (!['accepted', 'rejected'].includes(req.body.status)) {
        return res.status(400).json({ success: false, message: 'Choose accept or reject for this order.' });
      }
      if (order.status !== 'pending') {
        return res.status(409).json({ success: false, message: 'This order has already been answered.' });
      }
      if (req.body.status === 'accepted') {
        if (item.status !== 'available') {
          return res.status(409).json({ success: false, message: 'This item is no longer available.' });
        }
        if (item.orders.some((entry) => entry !== order && entry.status === 'pending')) {
          return res.status(409).json({ success: false, message: 'Another order is already being processed.' });
        }
        item.status = 'sold';
        for (const offer of item.offers) {
          if (offer.status === 'pending') {
            offer.status = 'rejected';
            await saveNotification(offer.buyerId, user, {
              type: 'marketplace-offer-decision',
              title: 'Your offer was rejected',
              message: `${item.title}: another buyer's order was accepted by the seller.`,
              marketplaceItemId: item._id,
              itemTitle: item.title,
            });
          }
        }
      }
      order.status = req.body.status;
      await item.save();
      await saveNotification(order.buyerId, user, {
        type: 'marketplace-order-decision',
        title: `Your order request was ${req.body.status}`,
        message: req.body.status === 'accepted'
          ? `${item.title}: the seller accepted your order. Contact them to arrange payment and pickup.`
          : `${item.title}: the seller declined your order request.`,
        marketplaceItemId: item._id,
        itemTitle: item.title,
      });
      return res.json({
        success: true,
        order,
        item: serializeMarketplaceItem(item.toObject(), true),
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/marketplace/my-offers', authenticate, async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      const items = await MarketplaceItemModel.find({ 'offers.buyerId': user._id })
        .sort({ createdAt: -1 })
        .lean();
      const offers = items.flatMap((item) => (
        (item.offers || [])
          .filter((offer) => String(offer.buyerId) === String(user._id))
          .map((offer) => ({
            item: serializeMarketplaceItem(item),
            offer: {
              _id: offer._id,
              amount: offer.amount,
              status: offer.status,
              createdAt: offer.createdAt,
            },
          }))
      ));
      return res.json({ success: true, offers });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/marketplace/items/:itemId/offers', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.itemId)) {
        return res.status(404).json({ success: false, message: 'Item not found.' });
      }
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      const item = await MarketplaceItemModel.findById(req.params.itemId);
      if (!item) {
        return res.status(404).json({ success: false, message: 'Item not found.' });
      }
      if (item.status !== 'available') {
        return res.status(409).json({ success: false, message: 'This item is no longer available.' });
      }
      if (String(item.sellerId) === String(user._id)) {
        return res.status(403).json({ success: false, message: 'You cannot make an offer on your own item.' });
      }
      if (item.orders?.some((order) => order.status === 'pending')) {
        return res.status(409).json({ success: false, message: 'A buyer order request is awaiting the seller.' });
      }
      const amount = Number(req.body.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({ success: false, message: 'Enter a valid offer greater than zero.' });
      }
      item.offers.push({
        buyerId: user._id,
        buyerName: user.fullName,
        amount,
        status: 'pending',
      });
      await item.save();
      await saveNotification(item.sellerId, user, {
        type: 'marketplace-offer',
        title: `${user.fullName} made an offer on your item`,
        message: `${item.title}: ৳${amount.toLocaleString('en-BD')}`,
        marketplaceItemId: item._id,
        itemTitle: item.title,
      });
      return res.status(201).json({
        success: true,
        offer: item.offers[item.offers.length - 1],
      });
    } catch (error) {
      return next(error);
    }
  });

  app.patch('/api/marketplace/items/:itemId/offers/:offerId', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.itemId)) {
        return res.status(404).json({ success: false, message: 'Item not found.' });
      }
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      const item = await MarketplaceItemModel.findById(req.params.itemId);
      if (!item || String(item.sellerId) !== String(user._id)) {
        return res.status(404).json({ success: false, message: 'Item not found.' });
      }
      const offer = item.offers.id
        ? item.offers.id(req.params.offerId)
        : item.offers.find((entry) => String(entry._id) === String(req.params.offerId));
      if (!offer) {
        return res.status(404).json({ success: false, message: 'Offer not found.' });
      }
      if (!['accepted', 'rejected'].includes(req.body.status)) {
        return res.status(400).json({ success: false, message: 'Choose accept or reject for this offer.' });
      }
      if (offer.status !== 'pending') {
        return res.status(409).json({ success: false, message: 'This offer has already been answered.' });
      }
      if (req.body.status === 'accepted') {
        if (item.status !== 'available') {
          return res.status(409).json({ success: false, message: 'This item has already been sold.' });
        }
        if (item.orders?.some((entry) => entry.status === 'pending')) {
          return res.status(409).json({ success: false, message: 'A buyer order request is awaiting your decision.' });
        }
        if (item.offers.some((entry) => entry.status === 'accepted')) {
          return res.status(409).json({ success: false, message: 'Another offer has already been accepted.' });
        }
      }
      offer.status = req.body.status;
      if (req.body.status === 'accepted') {
        item.status = 'sold';
        for (const otherOffer of item.offers) {
          if (otherOffer !== offer && otherOffer.status === 'pending') {
            otherOffer.status = 'rejected';
            await saveNotification(otherOffer.buyerId, user, {
              type: 'marketplace-offer-decision',
              title: 'Your offer was rejected',
              message: `${item.title}: another offer was accepted by the seller.`,
              marketplaceItemId: item._id,
              itemTitle: item.title,
            });
          }
        }
      }
      await item.save();
      await saveNotification(offer.buyerId, user, {
        type: 'marketplace-offer-decision',
        title: `Your offer was ${req.body.status}`,
        message: `${item.title}: the seller ${req.body.status} your offer of ৳${Number(offer.amount).toLocaleString('en-BD')}.`,
        marketplaceItemId: item._id,
        itemTitle: item.title,
      });
      return res.json({ success: true, offer });
    } catch (error) {
      return next(error);
    }
  });

  app.patch('/api/marketplace/items/:itemId/status', authenticate, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.itemId)) {
        return res.status(404).json({ success: false, message: 'Item not found.' });
      }
      const user = await UserModel.findById(req.userId);
      if (!user || user.accountStatus !== 'active') {
        return res.status(404).json({ success: false, message: 'User not found or inactive.' });
      }
      const item = await MarketplaceItemModel.findById(req.params.itemId);
      if (!item || String(item.sellerId) !== String(user._id)) {
        return res.status(404).json({ success: false, message: 'Item not found.' });
      }
      if (req.body.status !== 'sold') {
        return res.status(400).json({ success: false, message: 'Items can only be marked as sold.' });
      }
      item.status = 'sold';
      for (const offer of item.offers) {
        if (offer.status === 'pending') {
          offer.status = 'rejected';
          await saveNotification(offer.buyerId, user, {
            type: 'marketplace-offer-decision',
            title: 'The item has been marked as sold',
            message: `${item.title}: your offer was closed because the seller marked the item as sold.`,
            marketplaceItemId: item._id,
            itemTitle: item.title,
          });
        }
      }
      for (const order of item.orders || []) {
        if (order.status === 'pending') {
          order.status = 'rejected';
          await saveNotification(order.buyerId, user, {
            type: 'marketplace-order-decision',
            title: 'The item has been marked as sold',
            message: `${item.title}: your order request was closed because the seller marked the item as sold.`,
            marketplaceItemId: item._id,
            itemTitle: item.title,
          });
        }
      }
      await item.save();
      return res.json({ success: true, item: serializeMarketplaceItem(item.toObject(), true) });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/marketplace/images/:itemId/:imageId', async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.itemId) || !mongoose.isValidObjectId(req.params.imageId)) {
        return res.status(404).json({ success: false, message: 'Image not found.' });
      }
      const item = await MarketplaceItemModel.findById(req.params.itemId);
      const image = item?.images?.find((entry) => String(entry._id) === String(req.params.imageId));
      const buffer = getImageBuffer(image?.data);
      if (
        !image
        || !buffer
        || !['image/jpeg', 'image/png', 'image/webp'].includes(image.mimeType)
      ) {
        return res.status(404).json({ success: false, message: 'Image not found.' });
      }
      res.set({
        'Cache-Control': 'public, max-age=86400',
        'Cross-Origin-Resource-Policy': 'cross-origin',
        'X-Content-Type-Options': 'nosniff',
      });
      return res.type(image.mimeType).send(buffer);
    } catch (error) {
      return next(error);
    }
  });

  app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Endpoint not found.' });
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) {
      return next(error);
    }
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ success: false, message: 'Request body must contain valid JSON.' });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error('API request failed:', error.message);
    return res.status(error.status || 500).json({
      success: false,
      message: error.status ? error.message : 'The server could not complete the request.',
    });
  });

  return app;
}

module.exports = createApp();
module.exports.createApp = createApp;
module.exports.isPropertyPhotoUploadWithinLimit = isPropertyPhotoUploadWithinLimit;
