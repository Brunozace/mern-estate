import mongoose from 'mongoose';

const trafficDaySchema = new mongoose.Schema({
  day: { type: Date, required: true, index: { expires: 90 * 24 * 60 * 60 } },
  kind: { type: String, enum: ['page_view', 'contact_click'], required: true },
  path: { type: String, required: true, maxlength: 80 },
  listingId: { type: mongoose.Schema.Types.ObjectId, default: null },
  count: { type: Number, default: 0 },
}, { timestamps: true });
trafficDaySchema.index({ day: 1, kind: 1, path: 1 }, { unique: true });

export default mongoose.model('TrafficDay', trafficDaySchema);
