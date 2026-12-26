import mongoose from "mongoose";
import User from "../models/user.model.js";
import Listing from "../models/listing.model.js";
import TrafficDay from "../models/trafficDay.model.js";
import { errorHandler } from "../utils/error.js";

const literal = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const userFields = "username email phone createdAt lastLoginAt";
const DAY = 86400000;

function pagination(query) {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  const q = query.q ?? "";
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > 10000 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 50 ||
    typeof q !== "string" ||
    q.length > 100
  ) {
    throw errorHandler(400, "Filtros de búsqueda inválidos");
  }
  return { page, limit, skip: (page - 1) * limit, q: q.trim() };
}

export async function getAdminOverview(req, res) {
  const week = new Date(Date.now() - 7 * DAY);
  const [
    users,
    listings,
    hidden,
    registrations,
    signedIn,
    recentUsers,
    recentListings,
  ] = await Promise.all([
    User.countDocuments(),
    Listing.countDocuments(),
    Listing.countDocuments({ visibility: "hidden" }),
    User.countDocuments({ createdAt: { $gte: week } }),
    User.countDocuments({ lastLoginAt: { $gte: week } }),
    User.find().select(userFields).sort({ createdAt: -1 }).limit(5).lean(),
    Listing.find()
      .select("name visibility createdAt type currency regularPrice")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);
  res.json({
    users,
    listings,
    hidden,
    published: listings - hidden,
    registrations,
    signedIn,
    recentUsers,
    recentListings,
  });
}

export async function getAdminUsers(req, res) {
  const { page, limit, skip, q } = pagination(req.query);
  const filter = q
    ? {
        $or: ["username", "email", "phone"].map((field) => ({
          [field]: { $regex: literal(q), $options: "i" },
        })),
      }
    : {};
  const [items, total] = await Promise.all([
    User.find(filter)
      .select(userFields)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);
  const counts = await Listing.aggregate([
    { $match: { userRef: { $in: items.map((user) => String(user._id)) } } },
    { $group: { _id: "$userRef", count: { $sum: 1 } } },
  ]);
  const byUser = new Map(counts.map((entry) => [entry._id, entry.count]));
  res.json({
    items: items.map((user) => ({
      ...user,
      listingCount: byUser.get(String(user._id)) || 0,
    })),
    total,
    page,
    limit,
  });
}

export async function getAdminListings(req, res) {
  const { page, limit, skip, q } = pagination(req.query);
  const visibility = req.query.visibility || "all";
  if (!["all", "published", "hidden"].includes(visibility))
    throw errorHandler(400, "Estado inválido");
  const filter = q
    ? {
        $or: ["name", "address"].map((field) => ({
          [field]: { $regex: literal(q), $options: "i" },
        })),
      }
    : {};
  if (visibility === "hidden") filter.visibility = "hidden";
  if (visibility === "published") filter.visibility = { $ne: "hidden" };
  if (req.query.owner) {
    if (!mongoose.isObjectIdOrHexString(req.query.owner))
      throw errorHandler(400, "Propietario inválido");
    filter.userRef = req.query.owner;
  }
  const [items, total] = await Promise.all([
    Listing.find(filter)
      .select(
        "name address description currency regularPrice type visibility userRef createdAt",
      )
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Listing.countDocuments(filter),
  ]);
  const ids = items
    .map((item) => item.userRef)
    .filter((id) => mongoose.isObjectIdOrHexString(id));
  const owners = await User.find({ _id: { $in: ids } })
    .select("username email")
    .lean();
  const byId = new Map(owners.map((user) => [String(user._id), user]));
  res.json({
    items: items.map((item) => ({
      ...item,
      visibility: item.visibility || "published",
      owner: byId.get(item.userRef) || null,
    })),
    total,
    page,
    limit,
  });
}

export async function moderateListing(req, res) {
  const { visibility, reason } = req.body || {};
  if (
    !mongoose.isObjectIdOrHexString(req.params.id) ||
    !["published", "hidden"].includes(visibility) ||
    typeof reason !== "string" ||
    reason.trim().length < 3 ||
    reason.length > 300
  ) {
    throw errorHandler(
      400,
      "Selecciona un estado e incluye un motivo de 3 a 300 caracteres",
    );
  }
  // State and its history are one atomic document write, including on standalone MongoDB.
  const updated = await Listing.findOneAndUpdate(
    {
      _id: req.params.id,
      visibility: visibility === "hidden" ? { $ne: "hidden" } : "hidden",
    },
    {
      $set: { visibility },
      $push: {
        moderationHistory: {
          $each: [
            {
              action: visibility,
              actor: req.admin.username,
              reason: reason.trim(),
              at: new Date(),
            },
          ],
          $slice: -100,
        },
      },
    },
    { new: true, runValidators: true },
  ).select("name visibility");
  if (!updated) {
    const exists = await Listing.exists({ _id: req.params.id });
    throw errorHandler(
      exists ? 409 : 404,
      exists
        ? "El estado ya cambió. Actualiza la lista."
        : "Anuncio no encontrado",
    );
  }
  res.json(updated);
}

export async function getAdminActivity(req, res) {
  const { page, limit, skip } = pagination(req.query);
  const [result] = await Listing.aggregate([
    { $match: { "moderationHistory.0": { $exists: true } } },
    { $unwind: "$moderationHistory" },
    { $sort: { "moderationHistory.at": -1, _id: -1 } },
    {
      $facet: {
        items: [
          { $skip: skip },
          { $limit: limit },
          {
            $project: {
              _id: 0,
              listingId: "$_id",
              name: 1,
              action: "$moderationHistory.action",
              actor: "$moderationHistory.actor",
              reason: "$moderationHistory.reason",
              at: "$moderationHistory.at",
            },
          },
        ],
        total: [{ $count: "count" }],
      },
    },
  ]);
  res.json({
    items: result?.items || [],
    total: result?.total[0]?.count || 0,
    page,
    limit,
  });
}

export async function getAdminTraffic(req, res) {
  const days = Number(req.query.days ?? 14);
  if (![7, 14, 30].includes(days))
    throw errorHandler(400, "Elige 7, 14 o 30 días");
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const since = new Date(today.getTime() - (days - 1) * DAY);
  const [entries, top, first] = await Promise.all([
    TrafficDay.aggregate([
      { $match: { day: { $gte: since } } },
      {
        $group: {
          _id: { day: "$day", kind: "$kind" },
          count: { $sum: "$count" },
        },
      },
    ]),
    TrafficDay.aggregate([
      { $match: { day: { $gte: since }, listingId: { $ne: null } } },
      {
        $group: {
          _id: "$listingId",
          views: {
            $sum: { $cond: [{ $eq: ["$kind", "page_view"] }, "$count", 0] },
          },
          contacts: {
            $sum: { $cond: [{ $eq: ["$kind", "contact_click"] }, "$count", 0] },
          },
        },
      },
      { $sort: { views: -1, contacts: -1, _id: 1 } },
      { $limit: 8 },
      {
        $lookup: {
          from: Listing.collection.name,
          localField: "_id",
          foreignField: "_id",
          as: "listing",
        },
      },
      {
        $project: {
          views: 1,
          contacts: 1,
          name: {
            $ifNull: [
              { $arrayElemAt: ["$listing.name", 0] },
              "Anuncio eliminado",
            ],
          },
        },
      },
    ]),
    TrafficDay.findOne().sort({ createdAt: 1 }).select("createdAt").lean(),
  ]);
  const byDay = new Map();
  for (const entry of entries) {
    const key = entry._id.day.toISOString().slice(0, 10);
    const row = byDay.get(key) || { views: 0, contacts: 0 };
    row[entry._id.kind === "page_view" ? "views" : "contacts"] += entry.count;
    byDay.set(key, row);
  }
  const daily = Array.from({ length: days }, (_, i) => {
    const day = new Date(since.getTime() + i * DAY).toISOString().slice(0, 10);
    return { day, views: 0, contacts: 0, ...byDay.get(day) };
  });
  res.json({
    daily,
    top,
    days,
    timezone: "UTC",
    firstRecordedAt: first?.createdAt || null,
    views: daily.reduce((sum, row) => sum + row.views, 0),
    contacts: daily.reduce((sum, row) => sum + row.contacts, 0),
  });
}
