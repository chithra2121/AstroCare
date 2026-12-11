const AppError = require('../utils/AppError');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s()]{7,20}$/;

function validateRequired(fields, body) {
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === '');
  if (missing.length > 0) {
    throw new AppError(400, `Missing required fields: ${missing.join(', ')}`);
  }
}

function validateEmail(email) {
  if (!EMAIL_REGEX.test(String(email).trim())) {
    throw new AppError(400, 'Please provide a valid email address.');
  }
}

function validatePhone(phone) {
  if (!PHONE_REGEX.test(String(phone).trim())) {
    throw new AppError(400, 'Please provide a valid phone number.');
  }
}

function validatePassword(password, confirmPassword) {
  if (!password || String(password).length < 6) {
    throw new AppError(400, 'Password must be at least 6 characters long.');
  }
  if (confirmPassword !== undefined && password !== confirmPassword) {
    throw new AppError(400, 'Password and confirm password do not match.');
  }
}

module.exports = {
  validateRequired,
  validateEmail,
  validatePhone,
  validatePassword,
};
