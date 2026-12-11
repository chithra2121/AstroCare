const app = require('./app');
const config = require('./config/env');
const { connectDB, disconnectDB } = require('./db');

async function startServer() {
  if (!config.jwtSecret) {
    console.error('FATAL: JWT_SECRET environment variable is missing.');
    process.exit(1);
  }
  if (!config.mongodbUri) {
    console.error('FATAL: MONGODB_URI environment variable is missing.');
    process.exit(1);
  }

  try {
    await connectDB();
    console.log('Connected to MongoDB successfully.');
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }

  const server = app.listen(config.port, () => {
    console.log(`Smart Community Health Camp API running on port ${config.port} (${config.nodeEnv})`);
  });

  const shutdown = async () => {
    console.log('Shutting down server...');
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer();
