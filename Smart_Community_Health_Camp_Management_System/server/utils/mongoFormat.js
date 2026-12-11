function idStr(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (val._id) return val._id.toString();
  return val.toString();
}

function todayStr() {
  return new Date().toISOString().split('T')[0];
}

function startOfToday() {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

module.exports = {
  idStr,
  todayStr,
  startOfToday,
};
