const { connectDB, disconnectDB } = require('../db');
const models = require('../models');

async function syncIndexes() {
  try {
    await connectDB();
    console.log('Connected to MongoDB. Synchronizing indexes...');
    for (const [name, Model] of Object.entries(models)) {
      if (Model && typeof Model.syncIndexes === 'function') {
        await Model.syncIndexes();
        console.log(`Synced indexes for ${name}`);
      }
    }
    console.log('All MongoDB indexes synchronized.');
  } catch (err) {
    console.error('Index sync failed:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

syncIndexes();
