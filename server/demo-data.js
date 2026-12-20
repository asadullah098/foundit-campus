import { ObjectId } from 'mongodb';
import { samplePhotos } from '../shared/catalog.js';

const examples = [
  ['headphones', 'Black wireless headphones', 'Main Library', 'Found near the study desks on the second floor.'],
  ['bottle', 'Sage insulated bottle', 'Student Center', 'A green metal bottle left by the seating area.'],
  ['umbrella', 'Lilac folding umbrella', 'Engineering Hall', 'Found beside the east entrance after the rain.'],
  ['keys', 'Keys with an orange tag', 'Basketball Court', 'Picked up next to the benches by the court.'],
  ['notebook', 'Navy spiral notebook', 'Arts Building', 'Found in the first-floor hallway.'],
  ['cap', 'Cream baseball cap', 'Campus Café', 'Left at a window table during the afternoon.'],
];

export async function seedDemo(db) {
  const now = Date.now();
  const items = db.collection('items');
  await items.bulkWrite(examples.map(([samplePhoto, title, location, description], index) => {
    const createdAt = new Date(now - index * 86400000);
    const claims = index === 1 || index === 4 ? [{
      _id: new ObjectId(), name: 'Sample Student', email: 'sample@example.test',
      evidence: 'Fictional identifying detail for the seeded demo.', createdAt,
    }] : [];
    const returned = index === 4;
    return {
      updateOne: {
        filter: { _id: new ObjectId((index + 1).toString(16).padStart(24, '0')) },
        update: { $setOnInsert: {
          title, location, description, samplePhoto, createdAt, foundOn: createdAt.toISOString().slice(0, 10),
          category: samplePhotos[samplePhoto], claims, claimCount: claims.length,
          returnedAt: returned ? createdAt : null,
          ...(returned && { approvedClaimId: claims[0]._id }),
        } },
        upsert: true,
      },
    };
  }));
}
