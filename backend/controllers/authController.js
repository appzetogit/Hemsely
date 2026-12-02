import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import PendingOtp from '../models/PendingOtp.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { generateToken, generateRefreshToken, setCookie, clearCookie } from '../utils/tokenUtils.js';
import { validateEmail, validatePhoneNumber, validatePassword } from '../utils/validators.js';
import smsIndiaHubService from '../utils/smsService.js';
import { getOrCreateConfig } from './appConfigController.js';
import { generateOtpCode, getOtpExpiry, isOtpValid, isDefaultOtpPhone } from '../utils/otpService.js';
import { getAuth } from 'firebase-admin/auth';
import { ensureFirebaseAdminApp } from '../config/firebaseAdminInit.js';

// @desc Send OTP to phone number
// @route POST /api/auth/send-otp
// @access Public
export const sendOTP = asyncHandler(async (req, res, next) => {
  const body = req.body || {};
  const { phoneNumber, phone, mobile, fullPhone, mobileNumber, number, phone_number } = typeof body === 'object' ? body : {};
  const rawInput = phoneNumber || phone || mobile || fullPhone || mobileNumber || number || phone_number || (typeof body === 'string' ? body : '') || '';
  const digitsOnly = String(rawInput || '').replace(/\D/g, '');

  if (digitsOnly.length < 10) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a valid 10-digit mobile number',
    });
  }

  const last10Digits = digitsOnly.slice(-10);
  const normalizedPhone = `+91${last10Digits}`;

  // Generate OTP (real random 6-digit OTP when OTP_USE_MOCK is false, except default test numbers)
  const otpCode = generateOtpCode(last10Digits);
  const otpExpires = getOtpExpiry();

  let user = await User.findOne({
    $or: [
      { phoneNumber: normalizedPhone },
      { phoneNumber: last10Digits },
      { phoneNumber: { $regex: '^(\\+?91)?' + last10Digits + '$' } }
    ]
  });

  if (!user) {
    try {
      const config = await getOrCreateConfig();
      if (config && config.signupsEnabled === false) {
        return res.status(403).json({
          success: false,
          message: 'New signups are temporarily disabled. Please check back later.',
        });
      }
    } catch {
      // Ignore config check error if any
    }
  }

  if (user) {
    if (user.isBanned) {
      return res.status(403).json({
        success: false,
        isBanned: true,
        message: user.banReason || 'You are banned by Hemsely',
      });
    }
    user.phoneNumber = normalizedPhone;
    user.otpCode = otpCode;
    user.otpExpires = otpExpires;
    await user.save({ validateModifiedOnly: true });
  } else {
    // New number: no User until the OTP is verified (see verifyOTP)
    await PendingOtp.findOneAndUpdate(
      { phoneNumber: normalizedPhone },
      { otpCode, otpExpires },
      { upsert: true }
    );
  }

  const isNewUser = !user?.firstName;
  const purpose = isNewUser ? 'register' : 'login';

  // Send real OTP via SMS service (or bypass error for hardcoded/default test numbers)
  try {
    if (isDefaultOtpPhone(last10Digits)) {
      console.log(`📱 [DEFAULT TEST NUMBER OTP] Phone: ${normalizedPhone} | OTP: ${otpCode} | Purpose: ${purpose}`);
      if (smsIndiaHubService.isConfigured()) {
        try {
          await smsIndiaHubService.sendOTP(normalizedPhone, otpCode, purpose);
        } catch (smsErr) {
          console.warn(`⚠️ [DEFAULT OTP SMS FAILED BUT BYPASSED] Phone: ${normalizedPhone}:`, smsErr.message);
        }
      }
    } else {
      await smsIndiaHubService.sendOTP(normalizedPhone, otpCode, purpose);
      console.log(`📱 [REAL OTP SENT] Phone: ${normalizedPhone} | Purpose: ${purpose}`);
    }
  } catch (smsError) {
    console.error(`❌ [SMS SEND FAILED] Phone: ${normalizedPhone}:`, smsError.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to send OTP SMS to your phone number. Please try again.',
      error: process.env.NODE_ENV === 'development' ? smsError.message : undefined,
    });
  }

  res.status(200).json({
    success: true,
    message: 'OTP sent successfully to your phone number',
    phoneNumber: normalizedPhone,
    isNewUser,
    isProfileComplete: Boolean(user?.isProfileComplete && user?.firstName),
  });
});

// @desc Verify OTP
// @route POST /api/auth/verify-otp
// @access Public
export const verifyOTP = asyncHandler(async (req, res, next) => {
  const body = req.body || {};
  const { phoneNumber, phone, mobile, fullPhone, mobileNumber, number, phone_number, otp, code } = typeof body === 'object' ? body : {};
  const rawInput = phoneNumber || phone || mobile || fullPhone || mobileNumber || number || phone_number || (typeof body === 'string' ? body : '') || '';
  const digitsOnly = String(rawInput || '').replace(/\D/g, '');
  const enteredOtp = String(otp || code || '').trim();

  if (digitsOnly.length < 10 || !enteredOtp) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid 10-digit phone number and OTP',
    });
  }

  const last10Digits = digitsOnly.slice(-10);
  const normalizedPhone = `+91${last10Digits}`;

  let user = await User.findOne({
    $or: [
      { phoneNumber: normalizedPhone },
      { phoneNumber: last10Digits },
      { phoneNumber: { $regex: '^(\\+?91)?' + last10Digits + '$' } }
    ]
  });

  if (!user) {
    // First login: create the User only now that the OTP is correct
    const pending = await PendingOtp.findOne({ phoneNumber: normalizedPhone });
    if (!isOtpValid(pending, enteredOtp, last10Digits)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid OTP code. Please enter the correct code sent to your phone.',
      });
    }
    try {
      user = await User.create({ phoneNumber: normalizedPhone, isProfileComplete: false });
    } catch (createErr) {
      if (createErr.code !== 11000) throw createErr;
      user = await User.findOne({ phoneNumber: normalizedPhone }); // parallel verify already created it
      if (!user) throw createErr;
    }
    await PendingOtp.deleteOne({ phoneNumber: normalizedPhone });
  } else if (!isOtpValid(user, enteredOtp, last10Digits)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid OTP code. Please enter the correct code sent to your phone.',
    });
  }

  if (user.isBanned) {
    return res.status(200).json({
      success: false,
      isBanned: true,
      message: 'You are banned by Hemsely',
    });
  }

  user.otpCode = null;
  user.otpExpires = null;
  user.lastSeen = new Date();

  const isProfileComplete = Boolean(user.isProfileComplete && user.firstName);
  user.isProfileComplete = isProfileComplete;
  await user.save({ validateModifiedOnly: true });

  const token = generateToken(user._id, 'user');
  const refreshToken = generateRefreshToken(user._id);
  setCookie(res, token, refreshToken);

  res.status(200).json({
    success: true,
    message: isProfileComplete ? 'Logged in successfully' : 'OTP verified. Please complete your profile',
    token,
    refreshToken,
    isNewUser: !user.firstName,
    isProfileComplete,
    user: {
      id: user._id,
      _id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      gender: user.gender,
      profilePicture: user.profilePicture,
      isProfileComplete,
    },
  });
});

// Countries whose OTP goes through Firebase (India stays on SMSIndia Hub): US only
// ponytail: '+1' also matches Canada; add an area-code check if Canada must be hard-blocked server-side
const FIREBASE_OTP_PREFIXES = ['+1'];

// @desc Verify Firebase phone-auth ID token (non-India numbers) and log in
// @route POST /api/auth/firebase-verify
// @access Public
export const firebaseVerifyOTP = asyncHandler(async (req, res, next) => {
  const idToken = String(req.body?.idToken || '').trim();
  if (!idToken) {
    return res.status(400).json({ success: false, message: 'idToken is required' });
  }

  if (!ensureFirebaseAdminApp()) {
    return res.status(503).json({ success: false, message: 'Phone verification is temporarily unavailable' });
  }

  let decoded;
  try {
    decoded = await getAuth().verifyIdToken(idToken);
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired verification. Please try again.' });
  }

  // Phone number comes from the verified token, never from the client body
  const phoneNumber = decoded.phone_number;
  if (!phoneNumber || !FIREBASE_OTP_PREFIXES.some((p) => phoneNumber.startsWith(p))) {
    return res.status(400).json({ success: false, message: 'This phone number is not supported for this login method' });
  }

  let user = await User.findOne({ phoneNumber });

  if (!user) {
    try {
      const config = await getOrCreateConfig();
      if (config && config.signupsEnabled === false) {
        return res.status(403).json({
          success: false,
          message: 'New signups are temporarily disabled. Please check back later.',
        });
      }
    } catch {
      // Ignore config check error if any
    }
    try {
      user = await User.create({ phoneNumber, isProfileComplete: false });
    } catch (createErr) {
      if (createErr.code !== 11000) throw createErr;
      user = await User.findOne({ phoneNumber });
    }
  }

  if (user.isBanned) {
    return res.status(200).json({ success: false, isBanned: true, message: 'You are banned by Hemsely' });
  }

  user.lastSeen = new Date();
  const isProfileComplete = Boolean(user.isProfileComplete && user.firstName);
  user.isProfileComplete = isProfileComplete;
  await user.save({ validateModifiedOnly: true });

  const token = generateToken(user._id, 'user');
  const refreshToken = generateRefreshToken(user._id);
  setCookie(res, token, refreshToken);

  res.status(200).json({
    success: true,
    message: isProfileComplete ? 'Logged in successfully' : 'OTP verified. Please complete your profile',
    token,
    refreshToken,
    isNewUser: !user.firstName,
    isProfileComplete,
    user: {
      id: user._id,
      _id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      gender: user.gender,
      profilePicture: user.profilePicture,
      isProfileComplete,
    },
  });
});

// @desc Register user
// @route POST /api/auth/register
// @access Public
export const register = asyncHandler(async (req, res, next) => {
  const { firstName, lastName, email, phoneNumber, password, gender, age } = req.body;
  const normalizedEmail = email?.trim().toLowerCase();
  const normalizedPhoneNumber = phoneNumber?.trim();

  if (!firstName || !lastName || !phoneNumber) {
    return res.status(400).json({
      success: false,
      message: 'Please provide first name, last name, and phone number',
    });
  }

  let user = await User.findOne({ phoneNumber: normalizedPhoneNumber });

  if (user) {
    user.firstName = firstName;
    user.lastName = lastName;
    if (email) user.email = normalizedEmail;
    if (gender) user.gender = gender;
    if (age) user.age = age;
    if (password) user.password = password;
    user.isProfileComplete = true;
    await user.save();
  } else {
    user = await User.create({
      firstName,
      lastName,
      email: normalizedEmail,
      phoneNumber: normalizedPhoneNumber,
      password,
      gender,
      age,
      isProfileComplete: true,
    });
  }

  const token = generateToken(user._id, 'user');
  const refreshToken = generateRefreshToken(user._id);
  setCookie(res, token, refreshToken);

  res.status(201).json({
    success: true,
    message: 'User registered successfully',
    token,
    refreshToken,
    user: {
      id: user._id,
      _id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      gender: user.gender,
      isProfileComplete: true,
    },
  });
});

// @desc Login user
// @route POST /api/auth/login
// @access Public
export const login = asyncHandler(async (req, res, next) => {
  const { email, password } = req.body;
  const normalizedEmail = email?.trim().toLowerCase();

  if (!email || !password) {
    return res.status(400).json({
      success: false,
      message: 'Please provide email and password',
    });
  }

  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user) {
    return res.status(401).json({
      success: false,
      message: 'Invalid credentials',
    });
  }

  if (user.isBanned) {
    return res.status(403).json({
      success: false,
      message: user.banReason || 'Your account has been banned by admin',
    });
  }

  const isMatch = await user.matchPassword(password);

  if (!isMatch) {
    return res.status(401).json({
      success: false,
      message: 'Invalid credentials',
    });
  }

  const token = generateToken(user._id, 'user');
  const refreshToken = generateRefreshToken(user._id);

  user.lastSeen = new Date();
  await user.save();

  setCookie(res, token, refreshToken);

  res.status(200).json({
    success: true,
    message: 'User logged in successfully',
    token,
    refreshToken,
    user: {
      id: user._id,
      _id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      gender: user.gender,
      profilePicture: user.profilePicture,
      isProfileComplete: Boolean(user.isProfileComplete && user.firstName),
    },
  });
});

// @desc Logout user
// @route POST /api/auth/logout
// @access Private
export const logout = asyncHandler(async (req, res, next) => {
  clearCookie(res, 'token', 'refreshToken');

  res.status(200).json({
    success: true,
    message: 'User logged out successfully',
  });
});

// @desc Refresh token
// @route POST /api/auth/refresh
// @access Public
export const refreshAccessToken = asyncHandler(async (req, res, next) => {
  const refreshToken =
    req.cookies?.refreshToken ||
    req.body?.refreshToken ||
    req.headers['x-refresh-token'] ||
    (req.headers.authorization?.startsWith('Bearer') ? req.headers.authorization.split(' ')[1] : null);

  if (!refreshToken) {
    return res.status(401).json({
      success: false,
      message: 'Refresh token not found',
    });
  }

  try {
    const decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET || process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user || user.isBanned) {
      return res.status(401).json({
        success: false,
        message: 'User not authorized or account is banned',
      });
    }

    const newToken = generateToken(user._id, 'user');
    const newRefreshToken = generateRefreshToken(user._id);

    setCookie(res, newToken, newRefreshToken);

    res.status(200).json({
      success: true,
      message: 'Token refreshed successfully',
      token: newToken,
      refreshToken: newRefreshToken,
      user: {
        id: user._id,
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        gender: user.gender,
        profilePicture: user.profilePicture,
        isProfileComplete: Boolean(user.isProfileComplete && user.firstName),
      },
    });
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired refresh token',
    });
  }
});

// @desc Get current logged in user
// @route GET /api/auth/me
// @access Private
export const getCurrentUser = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user.id);

  if (!user) {
    return res.status(401).json({
      success: false,
      message: 'User session expired or account not found. Please log in again.',
    });
  }

  if (user.isBanned) {
    return res.status(403).json({
      success: false,
      message: user.banReason || 'Your account has been banned',
    });
  }

  if (user.isBoosted && (!user.boostUntil || new Date(user.boostUntil) < new Date())) {
    user.isBoosted = false;
    await User.findByIdAndUpdate(user._id, { isBoosted: false });
  }

  res.status(200).json({
    success: true,
    user: {
      ...user.toObject(),
      isProfileComplete: Boolean(user.isProfileComplete && user.firstName),
    },
  });
});
