require('dotenv').config();
const { connectDB, disconnectDB, isMemory } = require('./config/db');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env');
  process.exit(1);
}

const app = require('./app'); // required after dotenv so services read env vars
const PORT = process.env.PORT || 5000;

(async () => {
  try {
    await connectDB();
    if (isMemory()) await require('./seed').seed(); // in-memory DB starts empty, fill it with demo data
    const server = app.listen(PORT, () => console.log(`FixIt Desk running at http://localhost:${PORT}`));
    const shutdown = async () => { server.close(); await disconnectDB(); process.exit(0); };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('Startup failed:', err.message);
    process.exit(1);
  }
})();
