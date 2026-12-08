const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const validateRequest = require('../middleware/validateRequest');

const router = express.Router();
const credentialsValidation = [
  body('email').isEmail().withMessage('A valid email is required.').normalizeEmail(),
  body('password').isString().withMessage('A password is required.')
];

router.post(
  '/register',
  [
    ...credentialsValidation,
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters long.')
  ],
  validateRequest,
  authController.register
);
router.post('/login', credentialsValidation, validateRequest, authController.login);
router.post(
  '/refresh',
  body('refreshToken').isString().notEmpty().isLength({ max: 4096 }).withMessage('A valid refresh token is required.'),
  validateRequest,
  authController.refresh
);

module.exports = router;
