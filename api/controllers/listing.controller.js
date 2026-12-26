import Listing from "../models/listing.model.js";
import { errorHandler } from "../utils/error.js";
import { listingInput } from '../utils/listingInput.js';

export const createListing = async (req, res, next) => {
    try {
        if (!req.body.imageUrls || req.body.imageUrls.length === 0) {
            return next(errorHandler(400, "Debes subir al menos una imagen"));
        }

        if (Number(req.body.regularPrice) < Number(req.body.discountPrice)) {
            return next(errorHandler(400, "El precio de descuento no puede ser mayor al precio regular"));
        }

        const listing = await Listing.create({
            ...listingInput(req.body),
            userRef: req.user.id,
        });
        return res.status(201).json(listing);

    } catch (error) {
        next(error);
    }
};

export const getListing = async (req, res, next) => {
    try {
        const listing = await Listing.findById(req.params.id);

        if (!listing || listing.visibility === 'hidden') {
            return next(errorHandler(404, "Anuncio no encontrado"));
        }

        res.status(200).json(listing);
    } catch (error) {
        next(error);
    }
};

export const getListings = async (req, res, next) => {
    try {
        const limit = Number.isNaN(parseInt(req.query.limit, 10)) ? 9 : parseInt(req.query.limit, 10);
        const startIndex = Number.isNaN(parseInt(req.query.startIndex, 10)) ? 0 : parseInt(req.query.startIndex, 10);
        const offer = req.query.offer === undefined || req.query.offer === 'false'
            ? { $in: [false, true] }
            : req.query.offer;
        const furnished = req.query.furnished === undefined || req.query.furnished === 'false'
            ? { $in: [false, true] }
            : req.query.furnished;
        const parking = req.query.parking === undefined || req.query.parking === 'false'
            ? { $in: [false, true] }
            : req.query.parking;
        const propertyType = req.query.propertyType === undefined || req.query.propertyType === 'all'
            ? null
            : req.query.propertyType;
        const type = req.query.type === undefined || req.query.type === 'all'
            ? { $in: ['sale', 'rent'] }
            : req.query.type;
        const searchTerm = req.query.searchTerm || '';
        const sort = ['createdAt', 'regularPrice', 'updatedAt'].includes(req.query.sort)
            ? req.query.sort
            : 'createdAt';
        const order = req.query.order === 'asc' ? 'asc' : 'desc';

        const filters = {
            visibility: { $ne: 'hidden' },
            $or: [
                { name: { $regex: searchTerm, $options: 'i' } },
                { description: { $regex: searchTerm, $options: 'i' } },
                { address: { $regex: searchTerm, $options: 'i' } },
            ],
            offer,
            furnished,
            parking,
            type,
        };

        if (propertyType) {
            filters.propertyType = propertyType;
        }

        const query = Listing.find(filters);
        if (sort === 'regularPrice') {
            // Older records store UF prices without a currency field.
            const listings = await Listing.aggregate([
                { $match: query.cast(Listing) },
                { $set: { currency: { $ifNull: ['$currency', 'UF'] } } },
                { $sort: { currency: 1, regularPrice: order === 'asc' ? 1 : -1, _id: 1 } },
                { $skip: startIndex },
                { $limit: limit },
                { $project: { moderationHistory: 0 } },
            ]);
            return res.json(listings);
        }
        const listings = await query
            .sort({ [sort]: order })
            .limit(limit)
            .skip(startIndex);

        return res.status(200).json(listings);
    } catch (error) {
        next(error);
    }
};

export const deleteListing = async (req, res, next) => {
    const listing = await Listing.findById(req.params.id);

    if (!listing) {
        return next(errorHandler(404, "Anuncio no encontrado"));
    }

    if (req.user.id !== listing.userRef) {
        return next(errorHandler(403, "Solo puedes eliminar tus propios anuncios"));
    }

    try {
        await Listing.findByIdAndDelete(req.params.id);
        res.status(200).json("Anuncio eliminado correctamente");
    } catch (error) {
        next(error);
    }
};

export const updateListing = async (req, res, next) => {
    const listing = await Listing.findById(req.params.id);

    if (!listing) {
        return next(errorHandler(404, "Anuncio no encontrado"));
    }

    if (req.user.id !== listing.userRef) {
        return next(errorHandler(403, "Solo puedes actualizar tus propios anuncios"));
    }

    try {
        const updatedListing = await Listing.findOneAndUpdate(
            { _id: req.params.id, userRef: req.user.id },
            { $set: listingInput(req.body) },
            { new: true, runValidators: true }
        );
        if (!updatedListing) return next(errorHandler(404, 'Anuncio no encontrado'));
        res.status(200).json(updatedListing);
    } catch (error) {
        next(error);
    }
};

export const getOwnedListing = async (req, res, next) => {
    try {
        const listing = await Listing.findOne({ _id: req.params.id, userRef: req.user.id });
        if (!listing) return next(errorHandler(404, 'Anuncio no encontrado'));
        res.json(listing);
    } catch (error) {
        next(error);
    }
};
