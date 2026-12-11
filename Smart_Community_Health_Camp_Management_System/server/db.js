const mongoose = require('mongoose');
const config = require('./config/env');

async function connectDB() {
  if (!config.mongodbUri) {
    throw new Error('MONGODB_URI is not set in environment variables.');
  }
  await mongoose.connect(config.mongodbUri);
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = {
  mongoose,
  connectDB,
  disconnectDB,
};
