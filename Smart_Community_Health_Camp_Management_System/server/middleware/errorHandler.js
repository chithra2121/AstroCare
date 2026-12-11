const AppError = require('../utils/AppError');

function notFoundHandler(req, res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // MongoDB duplicate key error (E11000)
  if (err.code === 11000) {
    const keyPattern = Object.keys(err.keyPattern || {});
    const keyStr = keyPattern.join(',');
    let message = 'A record with this value already exists.';
    if (keyStr.includes('email')) message = 'An account with this email address already exists.';
    else if (keyStr.includes('phone')) message = 'An account with this phone number already exists.';
    else if (keyStr.includes('registration_number')) message = 'This medical registration number is already registered.';
    else if (keyStr.includes('slot_id')) {
      message = 'This appointment slot has already been booked. Please select another slot.';
    } else if (keyStr.includes('patient_id') && keyStr.includes('start_time')) {
      message = 'You already have an active appointment at this time slot.';
    } else if (keyStr.includes('batch_number')) {
      message = 'This batch number already exists for the selected medicine.';
    } else if (keyStr.includes('name')) {
      message = 'A record with this name already exists.';
    } else if (keyStr.includes('code')) {
      message = 'A record with this code already exists.';
    }
    return res.status(409).json({ success: false, message });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid identifier format.',
    });
  }

  if (err.name === 'ValidationError') {
    const msgs = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: msgs.join('; ') || 'Validation failed.',
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON request payload.',
    });
  }

  const statusCode = err.statusCode || 500;
  const message = err.isOperational ? err.message : 'An internal server error occurred.';

  if (statusCode >= 500) {
    console.error('Server Error:', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(err.details ? { details: err.details } : {}),
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
