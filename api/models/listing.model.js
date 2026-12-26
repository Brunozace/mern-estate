import mongoose from "mongoose";

const listingSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
    },
    description: {
        type: String,
        required: true,
    },
    address: {
        type: String,
        required: true,
    },
    propertyType: {
        type: String,
        enum: ["house", "apartment", "land", "storage", "warehouse"],
        required: true,
        default: "house",
    },
    currency: { type: String, enum: ["UF", "CLP"], default: "UF", required: true },
    regularPrice: {
        type: Number,
        required: true,
    },
    discountPrice: {
        type: Number,
        required: true,
    },
    bedrooms: {
        type: Number,
        required: true,
    },
    bathrooms: {
        type: Number,
        required: true,
    },
    parking: {
        type: Boolean,
        required: true,
    },
    furnished: {
        type: Boolean,
        required: true,
    },
    type: {
        type: String,
        required: true,
    },
    offer: {
        type: Boolean,
        required: true,
    },
    imageUrls: {
        type: Array,
        required: true,
    },
    userRef: {
        type: String,
        required: true,
    },
    visibility: {
        type: String,
        enum: ['published', 'hidden'],
        default: 'published',
        index: true,
    },
    moderationHistory: {
        type: [{
            _id: false,
            action: { type: String, enum: ['hidden', 'published'], required: true },
            actor: { type: String, required: true },
            reason: { type: String, required: true, maxlength: 300 },
            at: { type: Date, required: true },
        }],
        default: undefined,
        select: false,
    },
}, { timestamps: true }
);

const Listing = mongoose.model("Listing", listingSchema);

export default Listing;
