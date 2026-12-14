import mongoose from 'mongoose';

const cached = globalThis.__wbMongooseCache || { conn: null, promise: null };
globalThis.__wbMongooseCache = cached;

export async function connectDB() {
  const uri = (process.env.MONGODB_URI || '').trim();
  if (!uri) {
    throw new Error('MONGODB_URI is not configured in environment variables.');
  }

  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    mongoose.set('strictQuery', true);
    cached.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        serverSelectionTimeoutMS: 8000,
      })
      .then((m) => m)
      .catch((err) => {
        cached.promise = null;
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

export function isMongoConfigured() {
  return Boolean((process.env.MONGODB_URI || '').trim());
}

export function isMongoConnected() {
  return mongoose.connection.readyState === 1;
}
