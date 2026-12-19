const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
const models = require('../models/schemas');
const { buildSeedData } = require('./seedData');

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'pes_portal_data')
  : path.join(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'db.json');

let mode = 'local-json'; // 'mongodb' | 'local-json'
let dbError = '';
let memoryDb = null;
let initPromise = null;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function saveLocalDb() {
  if (mode !== 'local-json' || !memoryDb) return;
  ensureDataDir();
  const tmpFile = DATA_FILE + '.tmp';
  fs.writeFileSync(tmpFile, JSON.stringify(memoryDb, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

function loadLocalDb() {
  ensureDataDir();
  if (fs.existsSync(DATA_FILE)) {
    try {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      memoryDb = JSON.parse(raw);
      return;
    } catch {
      // Fall back to fresh seed if corrupted
    }
  }
  const seed = buildSeedData();
  const now = new Date().toISOString();
  const addMeta = (arr) =>
    arr.map((item) => ({
      _id: crypto.randomUUID(),
      ...item,
      createdAt: item.createdAt || now,
      updatedAt: item.updatedAt || now,
    }));

  memoryDb = {
    courses: addMeta(seed.courses),
    users: addMeta(seed.users),
    academics: addMeta(seed.academics),
    feeRecords: addMeta(seed.feeRecords),
    feePayments: addMeta(seed.feePayments),
    studyMaterials: [],
    otpTokens: [],
  };
  saveLocalDb();
}

async function seedMongoIfEmpty() {
  const userCount = await models.User.countDocuments();
  if (userCount > 0) return;

  const seed = buildSeedData();
  await models.Course.insertMany(seed.courses);
  await models.User.insertMany(seed.users);
  await models.AcademicRecord.insertMany(seed.academics);
  await models.FeeRecord.insertMany(seed.feeRecords);
  await models.FeePayment.insertMany(seed.feePayments);
  console.log('Seeded initial data into MongoDB.');
}

async function initDatabase() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const uri = (process.env.MONGODB_URI || '').trim();
    if (uri) {
      try {
        await mongoose.connect(uri, {
          maxPoolSize: 100, // Supports high concurrency (2000+ users)
          minPoolSize: 10,
          serverSelectionTimeoutMS: 5000,
          socketTimeoutMS: 45000,
        });
        mode = 'mongodb';
        dbError = '';
        console.log('Connected to MongoDB with connection pool (maxPoolSize=100).');
        await seedMongoIfEmpty();
        return;
      } catch (err) {
        dbError = err.message || 'MongoDB connection failed';
        console.warn('MongoDB connection failed, falling back to Local JSON Store:', err.message);
      }
    } else {
      dbError = 'MONGODB_URI is not set in environment variables';
    }
    mode = 'local-json';
    loadLocalDb();
    console.log('Using Local JSON Store (set MONGODB_URI in server/.env to use MongoDB Atlas).');
  })();
  return initPromise;
}

function getDbMode() {
  return mode;
}

function getDbError() {
  return dbError;
}

function matchesFilter(doc, filter = {}) {
  for (const [key, val] of Object.entries(filter)) {
    if (val === undefined) continue;
    if (val && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
      if (val.$regex !== undefined) {
        const re = new RegExp(val.$regex, val.$options || '');
        if (!re.test(String(doc[key] || ''))) return false;
      } else if (val.$in !== undefined) {
        if (!val.$in.includes(doc[key])) return false;
      } else if (val.$ne !== undefined) {
        if (doc[key] === val.$ne) return false;
      }
    } else {
      if (doc[key] !== val) return false;
    }
  }
  return true;
}

function createCollectionAdapter(collectionKey, MongooseModel) {
  return {
    async find(filter = {}, sort = { createdAt: -1 }) {
      if (mode === 'mongodb') {
        return MongooseModel.find(filter).sort(sort).lean();
      }
      const list = (memoryDb[collectionKey] || []).filter((doc) => matchesFilter(doc, filter));
      const sortEntries = Object.entries(sort || {});
      if (sortEntries.length > 0) {
        const [field, dir] = sortEntries[0];
        list.sort((a, b) => {
          const av = a[field] || '';
          const bv = b[field] || '';
          if (av < bv) return dir === -1 ? 1 : -1;
          if (av > bv) return dir === -1 ? -1 : 1;
          return 0;
        });
      }
      return list.map((d) => ({ ...d }));
    },

    async findOne(filter = {}) {
      if (mode === 'mongodb') {
        return MongooseModel.findOne(filter).lean();
      }
      const found = (memoryDb[collectionKey] || []).find((doc) => matchesFilter(doc, filter));
      return found ? { ...found } : null;
    },

    async findById(id) {
      if (mode === 'mongodb') {
        return MongooseModel.findById(id).lean();
      }
      const found = (memoryDb[collectionKey] || []).find((doc) => String(doc._id) === String(id));
      return found ? { ...found } : null;
    },

    async create(data) {
      if (mode === 'mongodb') {
        const doc = await MongooseModel.create(data);
        return doc.toObject();
      }
      const now = new Date().toISOString();
      const doc = {
        _id: crypto.randomUUID(),
        ...data,
        createdAt: data.createdAt || now,
        updatedAt: now,
      };
      memoryDb[collectionKey].push(doc);
      saveLocalDb();
      return { ...doc };
    },

    async updateOne(filter, updateData) {
      if (mode === 'mongodb') {
        return MongooseModel.findOneAndUpdate(filter, { $set: updateData }, { new: true }).lean();
      }
      const idx = (memoryDb[collectionKey] || []).findIndex((doc) => matchesFilter(doc, filter));
      if (idx === -1) return null;
      memoryDb[collectionKey][idx] = {
        ...memoryDb[collectionKey][idx],
        ...updateData,
        updatedAt: new Date().toISOString(),
      };
      saveLocalDb();
      return { ...memoryDb[collectionKey][idx] };
    },

    async upsertOne(filter, updateData) {
      if (mode === 'mongodb') {
        return MongooseModel.findOneAndUpdate(
          filter,
          { $set: updateData },
          { new: true, upsert: true, setDefaultsOnInsert: true }
        ).lean();
      }
      const existing = await this.updateOne(filter, updateData);
      if (existing) return existing;
      return this.create({ ...filter, ...updateData });
    },

    async deleteById(id) {
      if (mode === 'mongodb') {
        return MongooseModel.findByIdAndDelete(id).lean();
      }
      const idx = (memoryDb[collectionKey] || []).findIndex((doc) => String(doc._id) === String(id));
      if (idx === -1) return null;
      const [removed] = memoryDb[collectionKey].splice(idx, 1);
      saveLocalDb();
      return removed;
    },

    async deleteMany(filter = {}) {
      if (mode === 'mongodb') {
        return MongooseModel.deleteMany(filter);
      }
      const before = memoryDb[collectionKey].length;
      memoryDb[collectionKey] = memoryDb[collectionKey].filter((doc) => !matchesFilter(doc, filter));
      saveLocalDb();
      return { deletedCount: before - memoryDb[collectionKey].length };
    },
  };
}

module.exports = {
  initDatabase,
  getDbMode,
  getDbError,
  db: {
    courses: createCollectionAdapter('courses', models.Course),
    users: createCollectionAdapter('users', models.User),
    academics: createCollectionAdapter('academics', models.AcademicRecord),
    feeRecords: createCollectionAdapter('feeRecords', models.FeeRecord),
    feePayments: createCollectionAdapter('feePayments', models.FeePayment),
    studyMaterials: createCollectionAdapter('studyMaterials', models.StudyMaterial),
    otpTokens: createCollectionAdapter('otpTokens', models.OtpToken),
  },
};
