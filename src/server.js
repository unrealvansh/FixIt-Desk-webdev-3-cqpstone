require('dotenv').config();
const { connectDB, disconnectDB, isMemory } = require('./config/db');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env');
  process.exit(1);
}

const app = require('./app');
const { startScheduler } = require('./services/scheduler');

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();
  if (isMemory()) await require('./seed').seed();

  const timer = startScheduler();
  const server = app.listen(PORT, () => console.log(`FixIt Desk running at http://localhost:${PORT}`));

  const shutdown = async () => {
    clearInterval(timer);
    server.close();
    await disconnectDB();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Startup failed:', err.message);
  process.exit(1);
});
