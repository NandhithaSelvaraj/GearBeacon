'use strict';

const express = require('express');
const controller = require('../controllers/auth.controller');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { authRateLimiter } = require('../middleware/rateLimiter');
const {
  registerCustomerSchema,
  registerWorkshopSchema,
  loginSchema,
  refreshTokenSchema,
  requestOtpSchema,
  verifyOtpSchema,
  resetPasswordSchema,
  changePasswordSchema,
} = require('../validators/auth.validator');

const router = express.Router();

router.post(
  '/register/customer',
  authRateLimiter,
  validate({ body: registerCustomerSchema }),
  controller.registerCustomer
);
router.post(
  '/register/workshop',
  authRateLimiter,
  validate({ body: registerWorkshopSchema }),
  controller.registerWorkshop
);
router.post('/login', authRateLimiter, validate({ body: loginSchema }), controller.login);
router.post('/refresh', authRateLimiter, validate({ body: refreshTokenSchema }), controller.refresh);
router.post('/logout', authenticate, controller.logout);
router.get('/me', authenticate, controller.me);

router.post('/otp/request', authRateLimiter, validate({ body: requestOtpSchema }), controller.requestOtp);
router.post('/otp/verify', authRateLimiter, validate({ body: verifyOtpSchema }), controller.verifyEmailOtp);
router.post('/otp/login', authRateLimiter, validate({ body: verifyOtpSchema }), controller.loginWithOtp);
router.post(
  '/password/reset',
  authRateLimiter,
  validate({ body: resetPasswordSchema }),
  controller.resetPassword
);
router.post(
  '/password/change',
  authenticate,
  validate({ body: changePasswordSchema }),
  controller.changePassword
);

module.exports = router;
