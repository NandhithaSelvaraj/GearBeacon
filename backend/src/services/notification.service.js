'use strict';

const { Notification } = require('../models');
const ApiError = require('../utils/ApiError');

async function createNotification({
  recipientRole,
  recipientId,
  title,
  message,
  type = 'system_announcement',
  priority = 'normal',
  channel = 'in_app',
  relatedEntity = undefined,
  metadata = undefined,
  session = null,
}) {
  const doc = {
    recipientRole,
    recipientId,
    title,
    message,
    type,
    priority,
    channel,
    relatedEntity,
    metadata,
  };

  if (session) {
    const [created] = await Notification.create([doc], { session });
    return created;
  }
  return Notification.create(doc);
}

async function createBulkNotifications(entries = []) {
  if (!Array.isArray(entries) || entries.length === 0) return [];
  return Notification.insertMany(entries, { ordered: false });
}

async function getNotificationsForRecipient({ recipientRole, recipientId, skip, limit, isRead }) {
  const filter = { recipientRole, recipientId };
  if (typeof isRead === 'boolean') {
    filter.isRead = isRead;
  }

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipientRole, recipientId, isRead: false }),
  ]);

  return { items, total, unreadCount };
}

async function markNotificationRead({ notificationId, recipientRole, recipientId }) {
  const updated = await Notification.findOneAndUpdate(
    { _id: notificationId, recipientRole, recipientId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  );
  if (!updated) {
    throw ApiError.notFound('Notification not found', 'NOTIFICATION_NOT_FOUND');
  }
  return updated;
}

async function markAllRead({ recipientRole, recipientId }) {
  const result = await Notification.updateMany(
    { recipientRole, recipientId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { modifiedCount: result.modifiedCount };
}

module.exports = {
  createNotification,
  createBulkNotifications,
  getNotificationsForRecipient,
  markNotificationRead,
  markAllRead,
};
