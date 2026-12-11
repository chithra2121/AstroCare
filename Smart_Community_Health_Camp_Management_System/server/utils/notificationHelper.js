const { Notification, User } = require('../models');

async function createNotification({
  userId,
  title,
  message,
  type = 'info',
  relatedEntityType = null,
  relatedEntityId = null,
}) {
  return Notification.create({
    user_id: userId,
    title,
    message,
    type,
    related_entity_type: relatedEntityType,
    related_entity_id: relatedEntityId || null,
  });
}

async function notifyAdminsAndStaff({
  title,
  message,
  type = 'inventory',
  relatedEntityType = null,
  relatedEntityId = null,
}) {
  const recipients = await User.find({ role: { $in: ['admin', 'camp_staff'] }, is_active: true })
    .select('_id')
    .lean();

  if (recipients.length === 0) return;

  await Notification.insertMany(
    recipients.map((r) => ({
      user_id: r._id,
      title,
      message,
      type,
      related_entity_type: relatedEntityType,
      related_entity_id: relatedEntityId || null,
    }))
  );
}

module.exports = {
  createNotification,
  notifyAdminsAndStaff,
};
