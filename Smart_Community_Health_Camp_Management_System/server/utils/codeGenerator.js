const { Counter } = require('../models');

/**
 * Generates sequential human-readable codes backed by atomic MongoDB Counter documents.
 */
async function nextCode(sequenceName, prefix, includeYear = true) {
  const doc = await Counter.findOneAndUpdate(
    { _id: sequenceName },
    [
      {
        $set: {
          seq: {
            $add: [{ $ifNull: ['$seq', 1000] }, 1],
          },
        },
      },
    ],
    { upsert: true, new: true }
  );
  const num = String(doc.seq).padStart(4, '0');
  if (includeYear) {
    const year = new Date().getFullYear();
    return `${prefix}-${year}-${num}`;
  }
  return `${prefix}-${num}`;
}

/**
 * Atomically increments and returns the next unique token number for a camp/date.
 */
async function nextCampToken(campId, appointmentDate) {
  const key = `token:${campId}:${appointmentDate}`;
  const doc = await Counter.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );
  return doc.seq;
}

module.exports = {
  nextCode,
  nextCampToken,
};
