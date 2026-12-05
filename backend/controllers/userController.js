import mongoose from 'mongoose';
import User from '../models/User.js';
import Like from '../models/Like.js';
import Match from '../models/Match.js';
import Message from '../models/Message.js';
import Report from '../models/Report.js';
import Pass from '../models/Pass.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { evaluateQueueAccessForUser, isBlockedByQueue, getQueueStatusForUser, processQueueReevaluation } from '../utils/queueService.js';
import { getOrCreateConfig } from './appConfigController.js';
import { rankProfiles } from '../utils/rankingService.js';
import { haversineKm, EARTH_RADIUS_KM } from '../utils/geoService.js';
import { stripAllHtml } from '../utils/sanitize.js';
import { generateOtpCode, getOtpExpiry, lastTenDigits } from '../utils/otpService.js';
import { compareFacesWithAWS } from '../services/awsRekognitionService.js';
import { escapeRegex } from '../utils/regexUtils.js';
import { cascadeDeleteUserData } from '../utils/userCleanup.js';
import { validateEmailStrict } from '../utils/validators.js';
import smsIndiaHubService from '../utils/smsService.js';


// @desc Get the current user's gender-ratio queue status
// @route GET /api/users/queue-status
// @access Private
export const getQueueStatus = asyncHandler(async (req, res, next) => {
  const status = await getQueueStatusForUser(req.user.id);
  res.status(200).json({ success: true, ...status });
});

// @desc Get user profile
// @route GET /api/users/:id
// @access Private
export const getUserProfile = asyncHandler(async (req, res, next) => {
  const targetId = req.params.id === 'me' ? req.user.id : req.params.id;
  const user = await User.findById(targetId).select('-otpCode -otpExpires -fcmtokenweb -fcmtokenmobile -fcmtokenios');

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found',
    });
  }

  if (user.isPremium && user.premiumExpiry && new Date(user.premiumExpiry) < new Date()) {
    user.isPremium = false;
    await User.findByIdAndUpdate(user._id, { isPremium: false });
  }

  if (user.isBoosted && (!user.boostUntil || new Date(user.boostUntil) < new Date())) {
    user.isBoosted = false;
    await User.findByIdAndUpdate(user._id, { isBoosted: false });
  }

  const viewerId = req.user?.id || req.user?._id;
  let isMatched = false;
  let hasLiked = false;
  if (viewerId && String(viewerId) !== String(targetId)) {
    const viewerObjId = mongoose.Types.ObjectId.isValid(viewerId) ? new mongoose.Types.ObjectId(viewerId) : viewerId;
    const targetObjId = mongoose.Types.ObjectId.isValid(targetId) ? new mongoose.Types.ObjectId(targetId) : targetId;

    const [matchDoc, likeDoc] = await Promise.all([
      Match.findOne({
        $or: [
          { user1: viewerObjId, user2: targetObjId },
          { user1: targetObjId, user2: viewerObjId },
          { user1: String(viewerId), user2: String(targetId) },
          { user1: String(targetId), user2: String(viewerId) },
        ],
        status: 'accepted',
      }),
      Like.findOne({
        likedBy: { $in: [viewerObjId, String(viewerId)] },
        likedUser: { $in: [targetObjId, String(targetId)] },
      }),
    ]);
    isMatched = !!matchDoc;
    hasLiked = !!likeDoc;
  }

  res.status(200).json({
    success: true,
    user,
    isMatched,
    hasLiked,
  });
});

// @desc Consume 1 boost credit and activate a 40-minute profile boost window
// @route POST /api/users/boost/activate
// @access Private
export const activateBoost = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user.id);

  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  // Premium is not unlimited: the purchase grants +1 boost credit, after that it's credits only
  const availableBoosts = Number(user.boostCount) || 0;

  if (availableBoosts < 1) {
    return res.status(400).json({ success: false, message: 'No boost credits available. Please purchase a boost or upgrade to Premium.' });
  }

  user.boostCount = availableBoosts - 1;

  // Always activate a fresh 40-minute countdown window from right now
  user.boostUntil = new Date(Date.now() + 40 * 60 * 1000);
  user.isBoosted = true;
  await user.save();

  res.status(200).json({ success: true, user, boostCount: user.boostCount, boostUntil: user.boostUntil });
});

// @desc Update user profile
// @route PUT /api/users/:id
// @access Private
export const updateUserProfile = asyncHandler(async (req, res, next) => {
  if (req.params.id && req.params.id !== 'me' && req.params.id !== req.user.id.toString()) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: Cannot modify another user profile',
    });
  }

  let user = await User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found',
    });
  }

  // Handle single name field (e.g., "Rohan Sharma" -> firstName: "Rohan", lastName: "Sharma")
  if (req.body.name && typeof req.body.name === 'string') {
    const parts = req.body.name.trim().split(/\s+/);
    req.body.firstName = parts[0] || req.body.name;
    req.body.lastName = parts.slice(1).join(' ') || '';
  }

  // Handle dob string to calculate age if age is not explicitly passed
  if (req.body.dob && !req.body.age) {
    const birthDate = new Date(req.body.dob);
    if (!isNaN(birthDate.getTime())) {
      const today = new Date();
      let calculatedAge = today.getFullYear() - birthDate.getFullYear();
      const m = today.getMonth() - birthDate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
        calculatedAge--;
      }
      if (calculatedAge >= 18) {
        req.body.age = calculatedAge;
      }
    }
  }

  // Keep only the schema fields of each prompt — extra keys like a client-side
  // `id` collide with Mongoose's reserved subdocument `id` virtual (CastError).
  if (Array.isArray(req.body.prompts)) {
    req.body.prompts = req.body.prompts.map((p) => ({
      question: p?.question || '',
      answer: p?.answer || '',
    }));
  }

  if (req.body.email) {
    const emailRes = validateEmailStrict(req.body.email);
    if (!emailRes.isValid) {
      return res.status(400).json({
        success: false,
        message: emailRes.message,
      });
    }
    req.body.email = emailRes.email;
  }

  // Fields that can be updated
  const allowedFields = [
    'firstName',
    'lastName',
    'email',
    'gender',
    'interestedIn',
    'bio',
    'age',
    'interests',
    'relationshipGoal',
    'location',
    'height',
    'bodyType',
    'religion',
    'education',
    'profession',
    'company',
    'smokingStatus',
    'drinkingStatus',
    'languages',
    'prompts',
    'profilePicture',
    'galleryImages',
    'isProfileComplete',
    'isActive',
    'isPaused',
    'showActiveStatus',
    'pushNotifications',
  ];

  const updates = {};
  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  });

  // Flatten location into dotted paths so a GPS-only sync doesn't wipe address/city,
  // and accept both {coordinates:{type,coordinates:[lng,lat]}} and legacy {type,coordinates:[lng,lat]}.
  if (updates.location && typeof updates.location === 'object') {
    const loc = updates.location;
    delete updates.location;
    const coords = Array.isArray(loc.coordinates) ? loc.coordinates : loc.coordinates?.coordinates;
    const isPremiumUser = Boolean(user.isPremium || user.isSuperPremium || user.isSuperUser || user.isSuperSubscriber);
    if (loc.isPassport === true && !isPremiumUser) {
      return res.status(403).json({ success: false, message: 'Location change is a Premium feature' });
    }
    if (typeof loc.isPassport === 'boolean') updates['location.isPassport'] = loc.isPassport;
    else if (user.location?.isPassport && !isPremiumUser) updates['location.isPassport'] = false; // premium expired
    // Plain GPS syncs (no isPassport flag) must not overwrite an active passport location
    const keepPassport = loc.isPassport === undefined && user.location?.isPassport && isPremiumUser;
    if (!keepPassport && Array.isArray(coords) && coords.length === 2 && coords.every(Number.isFinite)) {
      updates['location.coordinates'] = { type: 'Point', coordinates: coords };
    }
    ['address', 'city', 'state'].forEach((k) => {
      if (!keepPassport && typeof loc[k] === 'string') updates[`location.${k}`] = loc[k];
    });
  }

  if (Array.isArray(updates.galleryImages)) {
    updates.galleryImages = updates.galleryImages.slice(0, MAX_GALLERY_IMAGES);
  }
  if (updates.bio !== undefined) {
    updates.bio = stripAllHtml(updates.bio);
  }
  if (Array.isArray(updates.prompts)) {
    updates.prompts = updates.prompts.map((p) => ({
      question: stripAllHtml(p.question || ''),
      answer: stripAllHtml(p.answer || ''),
    }));
  }

  // Name/gender/interests mark the profile complete, unless the client explicitly sent
  // isProfileComplete — the app saves each onboarding step with isProfileComplete:false
  // so partial details reach the server without letting the user skip the remaining steps.
  // Once activated, never downgrade: a slow fire-and-forget step save landing after "Activate" must not undo it.
  if (user.isProfileComplete) delete updates.isProfileComplete;
  if (req.body.isProfileComplete === undefined && (updates.firstName || req.body.gender || req.body.interests)) {
    updates.isProfileComplete = true;
  }

  // Removing every photo invalidates face verification; user must re-verify after uploading again
  const picAfter = updates.profilePicture !== undefined ? updates.profilePicture : user.profilePicture;
  const galleryAfter = updates.galleryImages !== undefined ? updates.galleryImages : user.galleryImages;
  if (!picAfter && !(galleryAfter || []).length) Object.assign(updates, RESET_VERIFICATION);

  const wasProfileComplete = user.isProfileComplete;

  user = await User.findByIdAndUpdate(user._id, updates, {
    new: true,
    runValidators: true,
  });

  // The gender-ratio queue decision is made once, the moment a male user's
  // profile first becomes complete (i.e. the point they'd start using Discovery).
  if (!wasProfileComplete && user.isProfileComplete && user.gender === 'male') {
    user = await evaluateQueueAccessForUser(user._id);
  } else if (user.isProfileComplete && user.gender === 'female') {
    await processQueueReevaluation();
  }

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    user,
  });
});

// @desc Upload profile picture
// @route POST /api/users/:id/profile-picture
// @access Private
export const uploadProfilePicture = asyncHandler(async (req, res, next) => {
  if (req.params.id !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: 'You can only update your own profile',
    });
  }

  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: 'No file uploaded',
    });
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { profilePicture: req.file.path },
    { new: true }
  );

  res.status(200).json({
    success: true,
    message: 'Profile picture uploaded successfully',
    user,
  });
});

// @desc Submit a selfie for manual verification review
// @route POST /api/users/:id/selfie
// @access Private
export const submitSelfie = asyncHandler(async (req, res, next) => {
  if (req.params.id !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: 'You can only submit a selfie for your own profile',
    });
  }

  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: 'No selfie uploaded',
    });
  }

  const result = await compareFacesWithAWS(userPhotoInputs(req.user), req.file.buffer || req.file.path);
  const isVerified = Boolean(result.verified);
  const selfieStatus = isVerified ? 'approved' : 'pending';

  const user = await User.findByIdAndUpdate(
    req.params.id,
    {
      selfiePhoto: req.file.path,
      selfieStatus,
      isVerified: isVerified,
      selfieReviewedBy: isVerified ? req.user._id : null,
      selfieReviewedAt: isVerified ? new Date() : null,
      selfieRejectionReason: '',
    },
    { new: true }
  );

  res.status(200).json({
    success: true,
    message: isVerified ? 'Selfie photo verified successfully!' : 'Selfie submitted for review',
    user,
  });
});

// All of a user's photos (main + gallery) to match a selfie against
const userPhotoInputs = (user) =>
  [...new Set([user?.profilePicture, ...(user?.galleryImages || []).map((g) => g?.url)].filter(Boolean))];

// @desc Verify selfie using AWS Rekognition Facial Recognition API
// @route POST /api/users/selfie-verify-aws
// @access Private
export const verifySelfieAWS = asyncHandler(async (req, res, next) => {
  const userId = req.user.id;
  const user = await User.findById(userId);

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User profile not found',
    });
  }

  // Determine selfie photo input (uploaded file or base64 selfie data)
  let selfieInput = null;
  let selfiePhotoPath = user.selfiePhoto || null;

  if (req.file) {
    selfieInput = req.file.buffer || req.file.path;
    selfiePhotoPath = req.file.path || req.file.secure_url || req.file.url || req.file.filename;
  } else if (req.body?.selfieData || req.body?.selfie || req.body?.image) {
    const rawSelfie = req.body.selfieData || req.body.selfie || req.body.image;
    selfieInput = rawSelfie;
    // If base64 data URL, convert and store locally
    if (typeof rawSelfie === 'string' && rawSelfie.startsWith('data:image')) {
      try {
        const base64Data = rawSelfie.split(',')[1];
        const buffer = Buffer.from(base64Data, 'base64');
        const uploadRes = await uploadToLocal(buffer, { folder: 'hemsely/selfies' });
        selfiePhotoPath = uploadRes.path || uploadRes.url;
        selfieInput = buffer;
      } catch (saveErr) {
        console.warn('[Selfie Save Notice]:', saveErr.message);
      }
    }
  }

  if (!selfieInput) {
    return res.status(400).json({
      success: false,
      message: 'No selfie photo provided for verification',
    });
  }

  // Save selfie photo path on user object
  if (selfiePhotoPath) {
    user.selfiePhoto = selfiePhotoPath;
  }

  const profileInput = user.profilePicture || null;

  try {
    // Match the selfie against all of the user's photos via AWS Rekognition
    const result = await compareFacesWithAWS(userPhotoInputs(user), selfieInput, user.gender);

    if (result.verified) {
      user.isVerified = true;
      user.selfieStatus = 'approved';
      user.selfiePhoto = selfiePhotoPath || user.selfiePhoto || profileInput;
      user.selfieReviewedAt = new Date();
      user.selfieRejectionReason = '';
      await user.save();

      return res.status(200).json({
        success: true,
        verified: true,
        selfieStatus: 'approved',
        similarity: result.similarity,
        isMock: result.isMock,
        message: result.message || 'Account activated and verified!',
        user,
      });
    } else {
      // No face / multiple faces / face doesn't match photos -> reject so the user can retake
      if (result.rejected || result.noFaceDetected) {
        user.isVerified = false;
        user.selfieStatus = 'rejected';
        user.selfiePhoto = selfiePhotoPath || user.selfiePhoto || profileInput;
        user.selfieRejectionReason = result.message || 'No human face detected in selfie photo.';
        await user.save();

        return res.status(200).json({
          success: true,
          verified: false,
          noFaceDetected: Boolean(result.noFaceDetected),
          genderMismatch: Boolean(result.genderMismatch),
          selfieStatus: 'rejected',
          similarity: result.similarity || 0,
          isMock: result.isMock,
          message: result.message || 'No human face detected in selfie photo. Please try again with a clear photo showing your face.',
          user,
        });
      }

      // Auto verification failed (no match, or AWS service error) — route to pending for manual admin review
      if (result.error) {
        console.error(`[Selfie Verification] AWS Rekognition service error for user ${userId}: ${result.message}`);
      }
      user.isVerified = false;
      user.selfieStatus = 'pending';
      user.selfiePhoto = selfiePhotoPath || user.selfiePhoto || profileInput;
      user.selfieRejectionReason = '';
      await user.save();

      return res.status(200).json({
        success: true,
        verified: false,
        pending: true,
        selfieStatus: 'pending',
        similarity: result.similarity || 0,
        isMock: result.isMock,
        message: result.message || 'Your selfie has been submitted for manual admin verification and is currently under review.',
        user,
      });
    }
  } catch (err) {
    // On any service error, save captured photo and route to pending for manual admin review
    user.isVerified = false;
    user.selfieStatus = 'pending';
    user.selfiePhoto = selfiePhotoPath || user.selfiePhoto || profileInput;
    user.selfieRejectionReason = '';
    await user.save();

    return res.status(200).json({
      success: true,
      verified: false,
      pending: true,
      selfieStatus: 'pending',
      message: 'Your selfie has been submitted for manual admin verification and is currently under review.',
      user,
    });
  }
});


// Profile picture + 5 gallery = 6 photos total, same as the app's photo grid
const MAX_GALLERY_IMAGES = 5;

// @desc Add gallery images
// @route POST /api/users/:id/gallery
// @access Private
export const addGalleryImages = asyncHandler(async (req, res, next) => {
  if (req.params.id !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: 'You can only update your own profile',
    });
  }

  if (!req.files || req.files.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'No files uploaded',
    });
  }

  const user = await User.findById(req.params.id);

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found',
    });
  }

  // replace=true (onboarding) swaps the whole gallery so re-submitting doesn't duplicate photos
  const base = req.query.replace === 'true' ? [] : user.galleryImages;
  if (base.length + req.files.length > MAX_GALLERY_IMAGES) {
    return res.status(400).json({
      success: false,
      message: `You can have at most ${MAX_GALLERY_IMAGES + 1} photos`,
    });
  }

  user.galleryImages = [
    ...base,
    ...req.files.map((file) => ({ url: file.path, uploadedAt: new Date() })),
  ];

  await user.save();

  res.status(200).json({
    success: true,
    message: `${req.files.length} image(s) added successfully`,
    user,
  });
});

// @desc Delete gallery image
// @route DELETE /api/users/:id/gallery/:imageId
// @access Private
export const deleteGalleryImage = asyncHandler(async (req, res, next) => {
  if (req.params.id !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: 'You can only update your own profile',
    });
  }

  const user = await User.findById(req.params.id);

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found',
    });
  }

  user.galleryImages = user.galleryImages.filter(
    (image) => image._id.toString() !== req.params.imageId
  );
  if (!user.profilePicture && !user.galleryImages.length) Object.assign(user, RESET_VERIFICATION);

  await user.save();

  res.status(200).json({
    success: true,
    message: 'Image deleted successfully',
    user,
  });
});

const RESET_VERIFICATION = { isVerified: false, selfieStatus: 'not_submitted', selfiePhoto: null };

// @desc Get discovery feed
// @route GET /api/users/discovery/feed
// @access Private
export const getDiscoveryFeed = asyncHandler(async (req, res, next) => {
  const currentUser = await User.findById(req.user.id);

  if (!currentUser) {
    return res.status(404).json({
      success: false,
      message: 'User not found',
    });
  }

  if (isBlockedByQueue(currentUser)) {
    const queueStatus = await getQueueStatusForUser(currentUser._id);
    return res.status(200).json({
      success: false,
      queued: true,
      ...queueStatus,
      message: 'You are in the access queue. Get a subscription for instant access, or wait for your turn.',
    });
  }

  const config = await getOrCreateConfig();
  const page = Math.max(parseInt(req.query.page || '1', 10), 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit || '20', 10), 1), 50);
  const skip = (page - 1) * limit;
  const effectiveRadiusKm = parseFloat(req.query.distanceKm || config.discoveryRadiusKm || '50');

  const userIdStr = String(req.user._id || req.user.id);
  const userObjId = mongoose.Types.ObjectId.isValid(userIdStr) ? new mongoose.Types.ObjectId(userIdStr) : userIdStr;

  // Already-liked users shouldn't reappear in the feed
  const likedUserIds = await Like.find({
    $or: [{ likedBy: userObjId }, { likedBy: userIdStr }],
  }).distinct('likedUser');

  // Only active ('accepted') matched users shouldn't reappear in discovery. Unmatched users CAN reappear!
  const activeMatches = await Match.find({
    status: 'accepted',
    $or: [
      { user1: userObjId },
      { user2: userObjId },
      { user1: userIdStr },
      { user2: userIdStr },
    ],
  }).select('user1 user2');

  const activeMatchedUserIds = activeMatches.map((m) => {
    const u1 = String(m.user1);
    return u1 === userIdStr ? String(m.user2) : u1;
  });

  // Passed/Noped users within their active expiration period (today / 24 hours) shouldn't reappear in feed
  const passedUserIds = await Pass.find({
    $or: [{ passedBy: userObjId }, { passedBy: userIdStr }],
    $or: [
      { expiresAt: { $gt: new Date() } },
      { createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
    ],
  }).distinct('passedUser');

  const rawExcluded = [
    userIdStr,
    ...(currentUser.blockedUsers || []).map((id) => String(id)),
    ...likedUserIds.map((id) => String(id)),
    ...passedUserIds.map((id) => String(id)),
    ...activeMatchedUserIds,
  ];

  const excludedObjIds = rawExcluded
    .filter((id) => mongoose.Types.ObjectId.isValid(id))
    .map((id) => new mongoose.Types.ObjectId(id));

  // Build query to find matching profiles
  const query = {
    _id: { $nin: [...rawExcluded, ...excludedObjIds] },
    isBanned: false,
    isPaused: { $ne: true },
    isActive: { $ne: false },
    isProfileComplete: true, // half-finished onboarding (no name/photos) never shows in the feed
  };

  // Filter candidates who are interested in current user's gender (or haven't set restrictive preference)
  if (currentUser.gender) {
    const userGenderLower = currentUser.gender.toLowerCase();
    const userGenderCapital = userGenderLower.charAt(0).toUpperCase() + userGenderLower.slice(1);
    query.$or = [
      { interestedIn: userGenderLower },
      { interestedIn: userGenderCapital },
      { interestedIn: 'both' },
      { interestedIn: 'Both' },
      { interestedIn: { $size: 0 } },
      { interestedIn: { $exists: false } },
      { interestedIn: null },
    ];
  }

  // Explicit filter from the client wins ('both' = no gender restriction); only when it's
  // absent fall back to the profile's onboarding choice.
  const targetInterest = req.query.interestedIn ? String(req.query.interestedIn).toLowerCase() : null;

  if (targetInterest === 'male' || targetInterest === 'female') {
    const targetCapital = targetInterest.charAt(0).toUpperCase() + targetInterest.slice(1);
    query.gender = { $in: [targetInterest, targetCapital] };
  } else if (!targetInterest && Array.isArray(currentUser.interestedIn) && currentUser.interestedIn.length > 0 && !currentUser.interestedIn.some(g => String(g).toLowerCase() === 'both')) {
    const desired = currentUser.interestedIn.flatMap(g => {
      const lower = String(g).toLowerCase();
      return [lower, lower.charAt(0).toUpperCase() + lower.slice(1)];
    });
    query.gender = { $in: desired };
  }

  // Age Filter: apply client requested age range or fallback to maxAgeGapYears
  const reqMinAge = req.query.minAge ? parseInt(req.query.minAge, 10) : null;
  const reqMaxAge = req.query.maxAge ? parseInt(req.query.maxAge, 10) : null;

  let activeAgeFilter = null;
  if (reqMinAge || reqMaxAge) {
    const ageBounds = {};
    if (reqMinAge) ageBounds.$gte = reqMinAge;
    if (reqMaxAge) ageBounds.$lte = reqMaxAge;
    activeAgeFilter = {
      $or: [
        { age: ageBounds },
        { age: { $exists: false } },
        { age: null },
      ],
    };
  } else if (currentUser.age && config.maxAgeGapYears) {
    const minAge = Math.max(18, currentUser.age - config.maxAgeGapYears);
    const maxAge = currentUser.age + config.maxAgeGapYears;
    activeAgeFilter = {
      $or: [
        { age: { $gte: minAge, $lte: maxAge } },
        { age: { $exists: false } },
        { age: null },
      ],
    };
  }

  if (activeAgeFilter) {
    if (query.$or) {
      const genderOr = query.$or;
      delete query.$or;
      query.$and = [{ $or: genderOr }, activeAgeFilter];
    } else if (query.$and) {
      query.$and.push(activeAgeFilter);
    } else {
      query.$and = [activeAgeFilter];
    }
  }

  let [myLng, myLat] = currentUser.location?.coordinates?.coordinates || [0, 0];
  if (req.query.lng !== undefined && req.query.lat !== undefined) {
    const qLng = parseFloat(req.query.lng);
    const qLat = parseFloat(req.query.lat);
    if (!isNaN(qLng) && !isNaN(qLat) && (qLng !== 0 || qLat !== 0)) {
      myLng = qLng;
      myLat = qLat;
    }
  }
  const myLocationKnown = myLng !== 0 || myLat !== 0;

  // Distance filter: apply user requested distance or admin configured default discovery radius
  // "World" (>= half Earth's circumference) = no distance filter, so users without a location show too
  if (effectiveRadiusKm && effectiveRadiusKm < 20000 && myLocationKnown) {
    query['location.coordinates'] = {
      $geoWithin: { $centerSphere: [[myLng, myLat], effectiveRadiusKm / EARTH_RADIUS_KM] },
    };
    query['location.coordinates.coordinates'] = { $ne: [0, 0] };
  }

  // Premium Advanced Matching Criteria Filters (Only enforced if current user is Premium / Super Premium)
  const isPremiumUser = Boolean(
    currentUser.isSuperPremium ||
    currentUser.isSuperUser ||
    currentUser.isSuperSubscriber ||
    currentUser.isPremium ||
    (currentUser.premiumExpiry && new Date(currentUser.premiumExpiry) > new Date())
  );
  if (isPremiumUser) {
    if (req.query.relationshipGoal && req.query.relationshipGoal.trim() && req.query.relationshipGoal.toLowerCase() !== 'any') {
      query.relationshipGoal = { $regex: new RegExp(escapeRegex(req.query.relationshipGoal.trim()), 'i') };
    }
    if (req.query.religion && req.query.religion.trim() && req.query.religion.toLowerCase() !== 'any') {
      query.religion = { $regex: new RegExp(`^${escapeRegex(req.query.religion.trim())}$`, 'i') };
    }
    if (req.query.education && req.query.education.trim() && req.query.education.toLowerCase() !== 'any') {
      query.education = { $regex: new RegExp(`^${escapeRegex(req.query.education.trim())}$`, 'i') };
    }
    if (req.query.drinkingStatus && req.query.drinkingStatus.trim() && req.query.drinkingStatus.toLowerCase() !== 'any') {
      query.drinkingStatus = { $regex: new RegExp(`^${escapeRegex(req.query.drinkingStatus.trim())}$`, 'i') };
    }
    if (req.query.smokingStatus && req.query.smokingStatus.trim() && req.query.smokingStatus.toLowerCase() !== 'any') {
      query.smokingStatus = { $regex: new RegExp(`^${escapeRegex(req.query.smokingStatus.trim())}$`, 'i') };
    }
  }

  // Rank within a bounded candidate pool (Super User > Premium+Verified > Verified >
  // Premium tier, plus online status and average time-spent) rather than natural
  // DB order, then paginate the already-ranked list.
  // ponytail: candidates beyond this pool size never surface for a given filter set;
  // upgrade to real skip-based DB pagination if the eligible pool regularly exceeds it.
  const CANDIDATE_POOL_SIZE = 200;
  const [candidates, totalCount] = await Promise.all([
    User.find(query).sort({ _id: 1 }).limit(CANDIDATE_POOL_SIZE).lean(),
    User.countDocuments(query),
  ]);

  // Attach a display-only distance to every candidate, independent of whether
  // the distance FILTER is active, so the UI can show "X km away" whenever
  // both sides' locations are known. Never a fake/zero distance otherwise.
  const withDistance = candidates.map((c) => {
    const [cLng, cLat] = c.location?.coordinates?.coordinates || [0, 0];
    const theirLocationKnown = cLng !== 0 || cLat !== 0;
    return {
      ...c,
      distanceKm:
        myLocationKnown && theirLocationKnown
          ? Math.round(haversineKm(myLat, myLng, cLat, cLng) * 10) / 10
          : null,
    };
  });

  const ranked = rankProfiles(withDistance);
  const users = ranked.slice(skip, skip + limit);

  res.status(200).json({
    success: true,
    count: users.length,
    hasMore: skip + users.length < Math.min(totalCount, CANDIDATE_POOL_SIZE),
    users,
  });
});

// @desc Block user
// @route POST /api/users/block/:blockedUserId
// @route POST /api/users/:id/block/:blockedUserId
// @access Private
export const blockUser = asyncHandler(async (req, res, next) => {
  const blockerId = req.user.id;
  const blockedUserId = req.params.blockedUserId;

  if (req.params.id && req.params.id !== 'me' && req.params.id !== blockerId) {
    return res.status(403).json({
      success: false,
      message: 'You can only manage your own block list',
    });
  }

  const user = await User.findById(blockerId);

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found',
    });
  }

  if (!Array.isArray(user.blockedUsers)) {
    user.blockedUsers = [];
  }

  const alreadyBlocked = user.blockedUsers.some(
    (id) => id && id.toString() === blockedUserId.toString()
  );

  if (!alreadyBlocked) {
    user.blockedUsers.push(blockedUserId);
    await user.save();
  }

  res.status(200).json({
    success: true,
    message: 'User blocked successfully',
  });
});

// @desc Unblock user
// @route POST /api/users/unblock/:blockedUserId
// @route POST /api/users/:id/unblock/:blockedUserId
// @access Private
export const unblockUser = asyncHandler(async (req, res, next) => {
  const blockerId = req.user.id;
  const blockedUserId = req.params.blockedUserId;

  if (req.params.id && req.params.id !== 'me' && req.params.id !== blockerId) {
    return res.status(403).json({
      success: false,
      message: 'You can only manage your own block list',
    });
  }

  const user = await User.findById(blockerId);

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found',
    });
  }

  if (Array.isArray(user.blockedUsers)) {
    user.blockedUsers = user.blockedUsers.filter(
      (blockedUser) => blockedUser && blockedUser.toString() !== blockedUserId.toString()
    );
    await user.save();
  }

  res.status(200).json({
    success: true,
    message: 'User unblocked successfully',
  });
});

// @desc Report user
// @route POST /api/users/report/:reportedUserId
// @route POST /api/users/:id/report/:reportedUserId
// @access Private
export const reportUser = asyncHandler(async (req, res, next) => {
  const reporterId = req.user.id;
  const reportedUserId = req.params.reportedUserId;

  if (req.params.id && req.params.id !== 'me' && req.params.id !== reporterId) {
    return res.status(403).json({
      success: false,
      message: 'You can only report users as yourself',
    });
  }

  if (String(reporterId) === String(reportedUserId)) {
    return res.status(400).json({
      success: false,
      message: 'You cannot report your own profile',
    });
  }

  const user = await User.findById(reporterId);
  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found',
    });
  }

  const targetUser = await User.findById(reportedUserId);
  if (!targetUser) {
    return res.status(404).json({
      success: false,
      message: 'Reported user not found',
    });
  }

  if (!Array.isArray(user.reportedUsers)) {
    user.reportedUsers = [];
  }

  const alreadyReported = user.reportedUsers.some(
    (id) => id && id.toString() === reportedUserId.toString()
  );

  if (!Array.isArray(user.blockedUsers)) {
    user.blockedUsers = [];
  }

  const alreadyBlocked = user.blockedUsers.some(
    (id) => id && id.toString() === reportedUserId.toString()
  );

  // Reporting a user also blocks them automatically
  if (!alreadyReported) user.reportedUsers.push(reportedUserId);
  if (!alreadyBlocked) user.blockedUsers.push(reportedUserId);
  if (!alreadyReported || !alreadyBlocked) await user.save();

  const validCategories = [
    'spam',
    'fake_profile',
    'inappropriate_content',
    'harassment',
    'scams',
    'underage',
    'hate_speech',
    'impersonation',
    'other',
  ];

  const category = validCategories.includes(req.body.category)
    ? req.body.category
    : 'other';

  const report = await Report.create({
    reporter: reporterId,
    reportedUser: reportedUserId,
    category,
    reason: typeof req.body.reason === 'string' ? req.body.reason.trim().substring(0, 1000) : '',
    status: 'pending',
  });

  res.status(200).json({
    success: true,
    message: 'User reported successfully',
    reportId: report._id,
  });
});

// @desc Delete user profile
// @route DELETE /api/users/:id
// @access Private
// @desc Send a fresh OTP that must be entered to confirm account deletion
// @route POST /api/users/:id/request-delete-otp
// @access Private
export const requestAccountDeletionOtp = asyncHandler(async (req, res, next) => {
  if (req.params.id !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: 'You can only request this for your own account',
    });
  }

  const user = await User.findById(req.params.id);
  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  const last10Digits = lastTenDigits(user.phoneNumber);
  user.otpCode = generateOtpCode(last10Digits);
  user.otpExpires = getOtpExpiry();
  await user.save();

  try {
    await smsIndiaHubService.sendOTP(user.phoneNumber, user.otpCode, 'account deletion');
    console.log(`📱 [ACCOUNT DELETION OTP SENT] Phone: ${user.phoneNumber}`);
  } catch (smsErr) {
    console.error(`❌ Failed to send deletion OTP SMS to ${user.phoneNumber}:`, smsErr.message);
  }

  res.status(200).json({
    success: true,
    message: 'A confirmation code has been sent to your registered phone number',
  });
});

export const deleteUserProfile = asyncHandler(async (req, res, next) => {
  if (req.params.id !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: 'You can only delete your own account',
    });
  }

  const user = await User.findById(req.params.id);

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found',
    });
  }

  // No OTP: the app asks for an explicit confirmation before calling this.
  await User.findByIdAndDelete(req.params.id);
  await cascadeDeleteUserData(req.params.id);

  res.status(200).json({
    success: true,
    message: 'Account deleted successfully',
  });
});

// @desc Get list of blocked users
// @route GET /api/users/:id/blocked
// @access Private
export const getBlockedUsers = asyncHandler(async (req, res, next) => {
  if (req.params.id !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: 'You can only view your own block list',
    });
  }

  const user = await User.findById(req.params.id).populate({
    path: 'blockedUsers',
    select: 'firstName lastName name profilePicture galleryImages age phone email',
  });

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'User not found',
    });
  }

  res.status(200).json({
    success: true,
    blockedUsers: user.blockedUsers || [],
  });
});
