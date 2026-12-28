'use strict';

const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const authService = require('../services/auth.service');

const registerCustomer = asyncHandler(async (req, res) => {
  const result = await authService.registerCustomer(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Customer registered successfully. Verification OTP sent.',
    data: result,
  });
});

const registerWorkshop = asyncHandler(async (req, res) => {
  const result = await authService.registerWorkshop(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Workshop registered successfully and is pending admin approval.',
    data: result,
  });
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  return sendSuccess(res, {
    message: 'Login successful',
    data: result,
  });
});

const refresh = asyncHandler(async (req, res) => {
  const result = await authService.refreshSession(req.body.refreshToken);
  return sendSuccess(res, {
    message: 'Session refreshed successfully',
    data: result,
  });
});

const logout = asyncHandler(async (req, res) => {
  const result = await authService.logout({ userId: req.user.id, role: req.user.role });
  return sendSuccess(res, {
    message: 'Logged out successfully',
    data: result,
  });
});

const me = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    message: 'Authenticated user retrieved',
    data: {
      role: req.user.role,
      user: req.user.account.toJSON(),
    },
  });
});

const requestOtp = asyncHandler(async (req, res) => {
  const result = await authService.requestOtp(req.body);
  return sendSuccess(res, {
    message: 'OTP request processed',
    data: result,
  });
});

const verifyEmailOtp = asyncHandler(async (req, res) => {
  const result = await authService.verifyEmailOtp(req.body);
  return sendSuccess(res, {
    message: 'Email verified successfully',
    data: result,
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const result = await authService.resetPassword(req.body);
  return sendSuccess(res, {
    message: 'Password reset successfully. Please log in with your new password.',
    data: result,
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const result = await authService.changePassword({
    userId: req.user.id,
    role: req.user.role,
    currentPassword: req.body.currentPassword,
    newPassword: req.body.newPassword,
  });
  return sendSuccess(res, {
    message: 'Password changed successfully',
    data: result,
  });
});

const loginWithOtp = asyncHandler(async (req, res) => {
  const result = await authService.loginWithOtp(req.body);
  return sendSuccess(res, {
    message: 'OTP login successful',
    data: result,
  });
});

module.exports = {
  registerCustomer,
  registerWorkshop,
  login,
  loginWithOtp,
  refresh,
  logout,
  me,
  requestOtp,
  verifyEmailOtp,
  resetPassword,
  changePassword,
};
