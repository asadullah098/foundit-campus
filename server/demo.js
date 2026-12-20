import { resolve } from 'node:path';
import { MongoClient } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from './app.js';
import { seedDemo } from './demo-data.js';

const mongod = await MongoMemoryServer.create();
const client = await MongoClient.connect(mongod.getUri('foundit_demo'));
await seedDemo(client.db());
const port = Number(process.env.PORT ?? 3001);
const server = createApp(client.db(), { staticDir: resolve('dist') }).listen(port, '127.0.0.1', () => {
  console.log(`FoundIt demo ready at http://127.0.0.1:${port}`);
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(async () => {
    await client.close();
    await mongod.stop();
  }));
}
