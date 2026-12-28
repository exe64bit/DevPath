require('dotenv').config();
const http = require('http');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const createApp = require('./app');

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  try {
    await connectDB();

    const app = createApp();
    const server = http.createServer(app);

    server.listen(PORT, '0.0.0.0', () => {
      console.log(
        `[DevPath] Server running in ${process.env.NODE_ENV || 'development'} mode on http://localhost:${PORT}`
      );
    });

    const shutdown = (signal) => {
      console.log(`[DevPath] ${signal} received. Closing server gracefully...`);
      server.close(async () => {
        try {
          await mongoose.connection.close();
          console.log('[DevPath] MongoDB connection closed.');
          process.exit(0);
        } catch (err) {
          console.error('[DevPath] Error during shutdown:', err);
          process.exit(1);
        }
      });

      setTimeout(() => {
        console.error('[DevPath] Forced shutdown after timeout.');
        process.exit(1);
      }, 10000).unref();
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    console.error('[DevPath] Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();
