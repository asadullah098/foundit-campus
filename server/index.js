import { resolve } from 'node:path';
import { MongoClient } from 'mongodb';
import { createApp } from './app.js';

const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/foundit';
const port = Number(process.env.PORT ?? 3001);
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });

try {
  await client.connect();
  const server = createApp(client.db(), { staticDir: resolve('dist') }).listen(port, '127.0.0.1', () => {
    console.log(`FoundIt listening on http://127.0.0.1:${port}`);
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => server.close(() => client.close()));
  }
} catch (error) {
  console.error('Could not start FoundIt. Check that MongoDB is running and MONGODB_URI is valid.', error.message);
  await client.close();
  process.exitCode = 1;
}
