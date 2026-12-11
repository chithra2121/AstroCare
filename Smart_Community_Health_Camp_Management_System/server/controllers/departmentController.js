const { Department, CampDepartment } = require('../models');
const AppError = require('../utils/AppError');
const { validateRequired } = require('../validators/commonValidators');

async function listDepartments(req, res, next) {
  try {
    const includeInactive = req.query.includeInactive === 'true';
    const filter = includeInactive ? {} : { is_active: true };
    const depts = await Department.find(filter).sort({ name: 1 }).lean();
    const counts = await CampDepartment.aggregate([
      { $group: { _id: '$department_id', count: { $sum: 1 } } },
    ]);
    const countMap = Object.fromEntries(counts.map((c) => [c._id.toString(), c.count]));

    const rows = depts.map((d) => ({
      ...d,
      id: d._id.toString(),
      camp_count: countMap[d._id.toString()] || 0,
    }));
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function createDepartment(req, res, next) {
  try {
    validateRequired(['name', 'code'], req.body);
    const { name, code, description = '' } = req.body;
    const dept = await Department.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description.trim(),
    });
    res.status(201).json({ success: true, message: 'Department created.', data: dept.toJSON() });
  } catch (err) {
    next(err);
  }
}

async function updateDepartment(req, res, next) {
  try {
    const { id } = req.params;
    const { name, code, description, is_active } = req.body;
    const update = {};
    if (name) update.name = name.trim();
    if (code) update.code = code.trim().toUpperCase();
    if (description !== undefined) update.description = description;
    if (is_active !== undefined) update.is_active = Boolean(is_active);

    const dept = await Department.findByIdAndUpdate(id, { $set: update }, { new: true });
    if (!dept) throw new AppError(404, 'Department not found.');
    res.json({ success: true, message: 'Department updated.', data: dept.toJSON() });
  } catch (err) {
    next(err);
  }
}

async function deleteDepartment(req, res, next) {
  try {
    const dept = await Department.findByIdAndUpdate(
      req.params.id,
      { $set: { is_active: false } },
      { new: true }
    );
    if (!dept) throw new AppError(404, 'Department not found.');
    res.json({ success: true, message: 'Department deactivated.', data: dept.toJSON() });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
};
