import mongoose from 'mongoose';

// OTP for a number that has no User yet. The User is created only after this OTP is verified.
// TTL index: MongoDB removes the doc once otpExpires passes.
const pendingOtpSchema = new mongoose.Schema({
  phoneNumber: { type: String, required: true, unique: true },
  otpCode: { type: String, required: true },
  otpExpires: { type: Date, required: true, expires: 0 },
});

export default mongoose.model('PendingOtp', pendingOtpSchema);
