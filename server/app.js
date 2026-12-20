import express from 'express';
import { createHash, randomBytes } from 'node:crypto';
import { ObjectId } from 'mongodb';
import { categories } from '../shared/catalog.js';
import { RequestError, requiredText, foundDate } from './validation.js';

const MAX_CLAIMS = 20;
const publicFields = {
  title: 1, category: 1, location: 1, description: 1, foundOn: 1,
  samplePhoto: 1, hasPhoto: 1, claimCount: 1, returnedAt: 1,
};

function objectId(value) {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
    throw new RequestError(400, 'Invalid identifier.');
  }
  return new ObjectId(value);
}

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

function ownerFilter(req) {
  const id = objectId(req.params.id);
  const key = req.get('x-listing-key') ?? '';
  if (!/^[a-f\d]{48}$/.test(key)) throw new RequestError(403, 'Enter the listing access code.');
  return { _id: id, accessHash: hash(key) };
}

function listing(body = {}) {
  if (!categories.includes(body.category)) throw new RequestError(400, 'Choose a category.');
  const image = body.photo ?? '';
  let photo;
  if (image) {
    const encoded = typeof image === 'string' && /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(image);
    if (!encoded || encoded[1].length > 360000) throw new RequestError(400, 'Choose a JPEG photo under 270 KB.');
    photo = Buffer.from(encoded[1], 'base64');
    if (photo[0] !== 255 || photo[1] !== 216 || photo[2] !== 255) {
      throw new RequestError(400, 'Choose a valid JPEG photo.');
    }
  }
  return {
    title: requiredText(body.title, 'Item name', 3, 70),
    category: body.category,
    location: requiredText(body.location, 'Location', 2, 70),
    description: requiredText(body.description, 'Description', 8, 500),
    foundOn: foundDate(body.foundOn),
    ...(photo ? { photo, hasPhoto: true } : {}),
    claimCount: 0,
    claims: [],
    returnedAt: null,
    createdAt: new Date(),
  };
}

export function createApp(db, { staticDir } = {}) {
  const app = express();
  const items = db.collection('items');
  const api = express.Router();
  app.disable('x-powered-by');
  app.use('/api', express.json({ limit: '375kb' }), api);
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  api.get('/items', async (_req, res) => {
    res.json(await items.find({}, { projection: publicFields }).sort({ createdAt: -1, _id: -1 }).toArray());
  });

  api.post('/items', async (req, res) => {
    const accessCode = randomBytes(24).toString('hex');
    const created = await items.insertOne({ ...listing(req.body), accessHash: hash(accessCode) });
    const item = await items.findOne({ _id: created.insertedId }, { projection: publicFields });
    res.status(201).json({ item, accessCode });
  });

  api.get('/items/:id/photo', async (req, res) => {
    const item = await items.findOne({ _id: objectId(req.params.id) }, { projection: { photo: 1 } });
    if (!item?.photo) throw new RequestError(404, 'Photo not found.');
    res.set('X-Content-Type-Options', 'nosniff').type('jpeg').send(item.photo.buffer);
  });

  api.post('/items/:id/claims', async (req, res) => {
    const _id = objectId(req.params.id);
    const claim = {
      _id: new ObjectId(),
      name: requiredText(req.body?.name, 'Name', 2, 60),
      email: requiredText(req.body?.email, 'Email', 5, 120).toLowerCase(),
      evidence: requiredText(req.body?.evidence, 'Identifying details', 8, 500),
      createdAt: new Date(),
    };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(claim.email)) {
      throw new RequestError(400, 'Enter a valid email address.');
    }
    const item = await items.findOneAndUpdate(
      { _id, returnedAt: null, claimCount: { $lt: MAX_CLAIMS }, 'claims.email': { $ne: claim.email } },
      { $push: { claims: claim }, $inc: { claimCount: 1 } },
      { returnDocument: 'after', projection: publicFields },
    );
    if (!item) {
      if (!(await items.findOne({ _id }, { projection: { _id: 1 } }))) {
        throw new RequestError(404, 'Listing not found.');
      }
      throw new RequestError(409, 'This listing is closed, has reached its claim limit, or already has a claim from this email.');
    }
    res.status(201).json(item);
  });

  api.get('/items/:id/claims', async (req, res) => {
    const item = await items.findOne(ownerFilter(req), { projection: { claims: 1, approvedClaimId: 1 } });
    if (!item) throw new RequestError(403, 'The listing access code is incorrect.');
    res.json(item);
  });

  api.post('/items/:id/return', async (req, res) => {
    const filter = ownerFilter(req);
    const claimId = objectId(req.body?.claimId ?? '');
    const item = await items.findOneAndUpdate(
      { ...filter, returnedAt: null, 'claims._id': claimId },
      { $set: { returnedAt: new Date(), approvedClaimId: claimId } },
      { returnDocument: 'after', projection: publicFields },
    );
    if (!item) {
      if (!(await items.findOne(filter, { projection: { _id: 1 } }))) {
        throw new RequestError(403, 'The listing access code is incorrect.');
      }
      throw new RequestError(409, 'Choose a valid claim on a listing that is still open.');
    }
    res.json(item);
  });

  api.use((_req, _res, next) => next(new RequestError(404, 'Endpoint not found.')));
  if (staticDir) app.use(express.static(staticDir));
  app.use((_req, _res, next) => next(new RequestError(404, 'Page not found.')));
  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof RequestError) return res.status(error.status).json({ error: error.message });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Send valid JSON.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'The request is too large.' });
    console.error(error);
    res.status(500).json({ error: 'Something went wrong. Try again.' });
  });
  return app;
}
