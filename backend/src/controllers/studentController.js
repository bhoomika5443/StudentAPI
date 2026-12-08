const Student = require('../models/Student');
const asyncHandler = require('../middleware/asyncHandler');

exports.listStudents = asyncHandler(async (req, res) => {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 20);
  const filter = req.query.search
    ? { name: new RegExp(escapeRegex(req.query.search.trim()), 'i') }
    : {};
  const sortField = req.query.sortBy === 'marks' ? 'marks.score' : req.query.sortBy || 'enrolledAt';
  const sortDirection = req.query.sortOrder === 'asc' ? 1 : -1;
  const sort = { [sortField]: sortDirection, _id: 1 };

  const [students, totalItems] = await Promise.all([
    Student.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
    Student.countDocuments(filter)
  ]);

  return res.status(200).json({
    data: students,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages: Math.ceil(totalItems / limit),
      sortBy: req.query.sortBy || 'enrolledAt',
      sortOrder: req.query.sortOrder || 'desc'
    }
  });
});

exports.getStudent = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) return res.status(404).json({ error: 'Student not found.' });
  return res.status(200).json({ data: student });
});

exports.createStudent = asyncHandler(async (req, res) => {
  const student = await Student.create(req.body);
  return res.status(201).json({ data: student });
});

exports.replaceStudent = asyncHandler(async (req, res) => {
  const replacement = {
    name: req.body.name,
    marks: req.body.marks || [],
    enrolledAt: req.body.enrolledAt || new Date(),
    isActive: req.body.isActive === undefined ? true : req.body.isActive
  };
  if (req.body.rollNumber !== undefined) replacement.rollNumber = req.body.rollNumber;
  if (req.body.email !== undefined) replacement.email = req.body.email;

  const student = await Student.findOneAndReplace({ _id: req.params.id }, replacement, {
    new: true,
    runValidators: true
  });
  if (!student) return res.status(404).json({ error: 'Student not found.' });
  return res.status(200).json({ data: student });
});

exports.updateStudent = asyncHandler(async (req, res) => {
  const student = await Student.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true
  });
  if (!student) return res.status(404).json({ error: 'Student not found.' });
  return res.status(200).json({ data: student });
});

exports.deleteStudent = asyncHandler(async (req, res) => {
  const student = await Student.findByIdAndDelete(req.params.id);
  if (!student) return res.status(404).json({ error: 'Student not found.' });
  return res.status(200).json({ message: 'Student deleted successfully.' });
});

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
