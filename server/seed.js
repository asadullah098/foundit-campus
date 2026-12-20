import { MongoClient } from 'mongodb';
import { seedDemo } from './demo-data.js';

const client = new MongoClient(process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/foundit', {
  serverSelectionTimeoutMS: 5000,
});
try {
  await client.connect();
  await seedDemo(client.db());
  console.log('Sample listings are available on the FoundIt board.');
} finally {
  await client.close();
}
