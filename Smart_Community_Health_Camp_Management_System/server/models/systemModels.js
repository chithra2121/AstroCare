const mongoose = require('mongoose');
const { applyCleanJson } = require('./schemaPlugin');

const notificationSchema = applyCleanJson(
  new mongoose.Schema(
    {
      user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
      title: { type: String, required: true },
      message: { type: String, required: true },
      type: { type: String, default: 'info' },
      related_entity_type: { type: String, default: null },
      related_entity_id: { type: mongoose.Schema.Types.ObjectId, default: null },
      is_read: { type: Boolean, default: false, index: true },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: false } }
  )
);

const auditLogSchema = applyCleanJson(
  new mongoose.Schema(
    {
      user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      user_role: { type: String, default: null },
      action: { type: String, required: true },
      entity_type: { type: String, required: true },
      entity_id: { type: mongoose.Schema.Types.ObjectId, default: null },
      details: { type: mongoose.Schema.Types.Mixed, default: null },
      ip_address: { type: String, default: null },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: false } }
  )
);

const systemSettingSchema = applyCleanJson(
  new mongoose.Schema({
    setting_key: { type: String, required: true, unique: true },
    setting_value: { type: String, required: true },
    description: { type: String, default: '' },
    updated_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updated_at: { type: Date, default: Date.now },
  })
);

module.exports = {
  Notification: mongoose.model('Notification', notificationSchema),
  AuditLog: mongoose.model('AuditLog', auditLogSchema),
  SystemSetting: mongoose.model('SystemSetting', systemSettingSchema),
};
