import 'dotenv/config';
import app from './app.js';
import { connectDB, isMongoConfigured } from './db.js';

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  if (isMongoConfigured()) {
    try {
      await connectDB();
      console.log('Connected to MongoDB');
    } catch (err) {
      console.warn(
        'MongoDB connection failed at startup (server will still start):',
        err instanceof Error ? err.message : err
      );
    }
  } else {
    console.warn('MONGODB_URI not set in .env — running Express in offline/local-ready mode.');
  }

  app.listen(PORT, () => {
    console.log(`Express API listening on http://localhost:${PORT}`);
  });
}

start();
