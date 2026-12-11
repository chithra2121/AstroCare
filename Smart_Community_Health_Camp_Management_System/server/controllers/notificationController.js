const { Notification } = require('../models');
const AppError = require('../utils/AppError');

async function getMyNotifications(req, res, next) {
  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ user_id: req.user.id }).sort({ created_at: -1 }).limit(50).lean(),
      Notification.countDocuments({ user_id: req.user.id, is_read: false }),
    ]);
    res.json({
      success: true,
      data: {
        notifications: notifications.map((n) => ({ ...n, id: n._id.toString() })),
        unread_count: unreadCount,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function markAsRead(req, res, next) {
  try {
    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, user_id: req.user.id },
      { $set: { is_read: true } },
      { new: true }
    );
    if (!updated) throw new AppError(404, 'Notification not found.');
    res.json({ success: true, data: updated.toJSON() });
  } catch (err) {
    next(err);
  }
}

async function markAllRead(req, res, next) {
  try {
    await Notification.updateMany({ user_id: req.user.id, is_read: false }, { $set: { is_read: true } });
    res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getMyNotifications,
  markAsRead,
  markAllRead,
};
