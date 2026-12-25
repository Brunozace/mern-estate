import mongoose from 'mongoose';

const adminSessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true },
  username: { type: String, required: true },
  credentialVersion: { type: String, required: true },
  csrfToken: { type: String, required: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
}, { timestamps: true });

export default mongoose.model('AdminSession', adminSessionSchema);
