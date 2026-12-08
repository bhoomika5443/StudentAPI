const express = require('express');
const { body, param, query } = require('express-validator');
const studentController = require('../controllers/studentController');
const authenticate = require('../middleware/authenticate');
const validateRequest = require('../middleware/validateRequest');

const router = express.Router();
const requiredStudentFields = [
  body('name').isString().trim().notEmpty().isLength({ max: 100 }).withMessage('Name is required and must be 100 characters or fewer.')
];
const optionalStudentFields = [
  body('rollNumber').optional().isString().trim().notEmpty().isLength({ max: 50 }).withMessage('Roll number must be 1 to 50 characters.'),
  body('email').optional().isEmail().withMessage('A valid email is required when provided.').normalizeEmail(),
  body('marks').optional().isArray().withMessage('Marks must be an array.'),
  body('marks.*.subject').isString().trim().notEmpty().withMessage('Each mark must include a subject.'),
  body('marks.*.score').isFloat().withMessage('Each mark must include a numeric score.').toFloat(),
  body('enrolledAt').optional().isISO8601().withMessage('enrolledAt must be a valid date.').toDate(),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean.').toBoolean()
];
const idValidation = param('id').isMongoId().withMessage('A valid student ID is required.');

router.use(authenticate);
router.get(
  '/',
  [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer.').toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100.').toInt(),
    query('search').optional().isString().trim().isLength({ max: 100 }).withMessage('Search must be 100 characters or fewer.'),
    query('sortBy').optional().isIn(['name', 'rollNumber', 'enrolledAt', 'marks']).withMessage('sortBy must be name, rollNumber, enrolledAt, or marks.'),
    query('sortOrder').optional().isIn(['asc', 'desc']).withMessage('sortOrder must be asc or desc.')
  ],
  validateRequest,
  studentController.listStudents
);
router.get('/:id', idValidation, validateRequest, studentController.getStudent);
router.post('/', [...requiredStudentFields, ...optionalStudentFields], validateRequest, studentController.createStudent);
router.put(
  '/:id',
  [idValidation, ...requiredStudentFields, ...optionalStudentFields],
  validateRequest,
  studentController.replaceStudent
);
router.patch(
  '/:id',
  [
    idValidation,
    body('name').optional().isString().trim().notEmpty().isLength({ max: 100 }).withMessage('Name must be 100 characters or fewer.'),
    body('email').optional().isEmail().withMessage('A valid email is required when provided.').normalizeEmail(),
    ...optionalStudentFields,
    body().custom((value) => Object.keys(value).length > 0).withMessage('At least one student field is required.')
  ],
  validateRequest,
  studentController.updateStudent
);
router.delete('/:id', idValidation, validateRequest, studentController.deleteStudent);

module.exports = router;
