import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import { connectDB, isMongoConfigured, isMongoConnected } from './db.js';
import {
  AppMetaModel,
  AttendanceRosterModel,
  DailyAttendanceModel,
  DailyEarningModel,
  DailyIncentiveModel,
  DailyVideoModel,
  EarningsEmployeeModel,
  EditorProfileModel,
  OldEmployeeModel,
  RecentlyDeletedModel,
  SalaryPayoutModel,
  StaffProfileModel,
} from './models/index.js';

const app = express();

const allowedOrigin = (process.env.CORS_ORIGIN || '').trim();
app.use(
  cors({
    origin: allowedOrigin
      ? allowedOrigin.split(',').map((o) => o.trim())
      : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '15mb' }));

// Health endpoint (does not fail even if MongoDB is offline)
app.get('/api/health', async (_req, res) => {
  const configured = isMongoConfigured();
  let connected = isMongoConnected();
  let error = null;

  if (configured && !connected) {
    try {
      await connectDB();
      connected = isMongoConnected();
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }
  }

  res.json({
    ok: true,
    service: 'worldbuilding-payments-api',
    mongoConfigured: configured,
    mongoConnected: connected,
    dbName: connected ? mongoose.connection.name : null,
    error,
    timestamp: new Date().toISOString(),
  });
});

// Middleware ensuring MongoDB connection for data endpoints
async function requireDB(_req, res, next) {
  if (!isMongoConfigured()) {
    return res.status(503).json({
      ok: false,
      code: 'MONGO_NOT_CONFIGURED',
      error: 'MONGODB_URI is not set in environment variables.',
    });
  }
  try {
    await connectDB();
    return next();
  } catch (err) {
    return res.status(503).json({
      ok: false,
      code: 'MONGO_CONNECTION_FAILED',
      error: err instanceof Error ? err.message : 'Failed to connect to MongoDB.',
    });
  }
}

async function readFullStoreFromMongo() {
  const [
    staffProfiles,
    earningsRoster,
    dailyEarningDocs,
    dailyIncentiveDocs,
    editorsRoster,
    dailyVideoDocs,
    attendanceRoster,
    dailyAttendanceDocs,
    salaryPayouts,
    oldEmployees,
    recentlyDeleted,
    meta,
  ] = await Promise.all([
    StaffProfileModel.find({}, { _id: 0 }).sort({ id: 1 }).lean(),
    EarningsEmployeeModel.find({}, { _id: 0 }).lean(),
    DailyEarningModel.find({}, { _id: 0 }).lean(),
    DailyIncentiveModel.find({}, { _id: 0 }).lean(),
    EditorProfileModel.find({}, { _id: 0 }).lean(),
    DailyVideoModel.find({}, { _id: 0 }).lean(),
    AttendanceRosterModel.find({}, { _id: 0 }).sort({ staffId: 1 }).lean(),
    DailyAttendanceModel.find({}, { _id: 0 }).lean(),
    SalaryPayoutModel.find({}, { _id: 0 }).sort({ date: -1, timestamp: -1 }).lean(),
    OldEmployeeModel.find({}, { _id: 0 }).lean(),
    RecentlyDeletedModel.find({}, { _id: 0 }).sort({ deletedAt: -1 }).lean(),
    AppMetaModel.findOne({ key: 'main' }, { _id: 0 }).lean(),
  ]);

  const dailyEarnings = {};
  for (const doc of dailyEarningDocs) {
    if (!dailyEarnings[doc.employeeId]) dailyEarnings[doc.employeeId] = {};
    dailyEarnings[doc.employeeId][doc.isoDate] = doc.amount;
  }

  const dailyIncentives = {};
  for (const doc of dailyIncentiveDocs) {
    if (!dailyIncentives[doc.employeeId]) dailyIncentives[doc.employeeId] = {};
    dailyIncentives[doc.employeeId][doc.isoDate] = doc.amount;
  }

  const dailyVideos = {};
  for (const doc of dailyVideoDocs) {
    if (!dailyVideos[doc.editorId]) dailyVideos[doc.editorId] = {};
    dailyVideos[doc.editorId][doc.isoDate] = doc.count;
  }

  const dailyAttendance = {};
  for (const doc of dailyAttendanceDocs) {
    if (!dailyAttendance[doc.staffId]) dailyAttendance[doc.staffId] = {};
    dailyAttendance[doc.staffId][doc.isoDate] = {
      status: doc.status,
      ...(doc.checkInTime ? { checkInTime: doc.checkInTime } : {}),
      ...(doc.checkInPhoto ? { checkInPhoto: doc.checkInPhoto } : {}),
      ...(doc.checkInTimestamp ? { checkInTimestamp: doc.checkInTimestamp } : {}),
      ...(doc.checkInMethod ? { checkInMethod: doc.checkInMethod } : {}),
      ...(doc.checkOutTime ? { checkOutTime: doc.checkOutTime } : {}),
      ...(doc.checkOutPhoto ? { checkOutPhoto: doc.checkOutPhoto } : {}),
      ...(doc.checkOutTimestamp ? { checkOutTimestamp: doc.checkOutTimestamp } : {}),
      ...(doc.checkOutMethod ? { checkOutMethod: doc.checkOutMethod } : {}),
      ...(doc.totalDuration ? { totalDuration: doc.totalDuration } : {}),
    };
  }

  const maxStaffId = staffProfiles.reduce((m, s) => (s.id > m ? s.id : m), 0);

  return {
    version: 2,
    staffProfiles,
    earningsRoster,
    dailyEarnings,
    dailyIncentives,
    editorsRoster,
    dailyVideos,
    attendanceRoster,
    dailyAttendance,
    salaryPayouts,
    oldEmployees,
    recentlyDeleted,
    idSequenceCounter: Math.max(meta?.idSequenceCounter || 0, maxStaffId),
    settings: {
      googleSheetsUrl: meta?.settings?.googleSheetsUrl || '',
      sheetTitle: meta?.settings?.sheetTitle || 'WORLDBUILDING PAYMENTS - 2026 Earnings',
      lastSyncedAt: meta?.settings?.lastSyncedAt || null,
      autoSyncEnabled: meta?.settings?.autoSyncEnabled ?? true,
    },
  };
}

async function syncKeyedCollection(Model, docs, keyField) {
  const keys = docs.map((d) => d[keyField]);
  if (docs.length > 0) {
    await Model.bulkWrite(
      docs.map((doc) => ({
        replaceOne: {
          filter: { [keyField]: doc[keyField] },
          replacement: doc,
          upsert: true,
        },
      })),
      { ordered: false }
    );
  }
  await Model.deleteMany(keys.length > 0 ? { [keyField]: { $nin: keys } } : {});
}

async function syncCompoundCollection(Model, docs, keyA, keyB) {
  if (docs.length > 0) {
    await Model.bulkWrite(
      docs.map((doc) => ({
        replaceOne: {
          filter: { [keyA]: doc[keyA], [keyB]: doc[keyB] },
          replacement: doc,
          upsert: true,
        },
      })),
      { ordered: false }
    );
  }
  const activePairs = new Set(docs.map((d) => `${d[keyA]}::${d[keyB]}`));
  const existing = await Model.find({}, { _id: 1, [keyA]: 1, [keyB]: 1 }).lean();
  const staleIds = existing
    .filter((row) => !activePairs.has(`${row[keyA]}::${row[keyB]}`))
    .map((row) => row._id);
  if (staleIds.length > 0) {
    await Model.deleteMany({ _id: { $in: staleIds } });
  }
}

// GET full 2026 store from MongoDB
app.get('/api/store', requireDB, async (_req, res) => {
  try {
    const store = await readFullStoreFromMongo();
    res.json({ ok: true, store });
  } catch (err) {
    console.error('GET /api/store failed:', err);
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

// PUT full 2026 store into MongoDB collections
app.put('/api/store', requireDB, async (req, res) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object' || !Array.isArray(body.staffProfiles)) {
      return res.status(400).json({ ok: false, error: 'Invalid store payload.' });
    }

    const dailyEarningDocs = [];
    for (const [employeeId, dateMap] of Object.entries(body.dailyEarnings || {})) {
      for (const [isoDate, amount] of Object.entries(dateMap || {})) {
        if (Number(amount) > 0) {
          dailyEarningDocs.push({ employeeId, isoDate, amount: Number(amount) });
        }
      }
    }

    const dailyIncentiveDocs = [];
    for (const [employeeId, dateMap] of Object.entries(body.dailyIncentives || {})) {
      for (const [isoDate, amount] of Object.entries(dateMap || {})) {
        if (Number(amount) > 0) {
          dailyIncentiveDocs.push({ employeeId, isoDate, amount: Number(amount) });
        }
      }
    }

    const dailyVideoDocs = [];
    for (const [editorId, dateMap] of Object.entries(body.dailyVideos || {})) {
      for (const [isoDate, count] of Object.entries(dateMap || {})) {
        if (Number(count) > 0) {
          dailyVideoDocs.push({ editorId, isoDate, count: Number(count) });
        }
      }
    }

    const dailyAttendanceDocs = [];
    for (const [staffId, dateMap] of Object.entries(body.dailyAttendance || {})) {
      for (const [isoDate, rec] of Object.entries(dateMap || {})) {
        if (typeof rec === 'string') {
          dailyAttendanceDocs.push({
            staffId: String(staffId),
            isoDate,
            status: rec === 'Absent' ? 'Absent' : 'Present',
          });
        } else if (rec && typeof rec === 'object' && rec.status) {
          dailyAttendanceDocs.push({
            staffId: String(staffId),
            isoDate,
            status: rec.status === 'Absent' ? 'Absent' : 'Present',
            ...(rec.checkInTime ? { checkInTime: rec.checkInTime } : {}),
            ...(rec.checkInPhoto ? { checkInPhoto: rec.checkInPhoto } : {}),
            ...(rec.checkInTimestamp ? { checkInTimestamp: rec.checkInTimestamp } : {}),
            ...(rec.checkInMethod ? { checkInMethod: rec.checkInMethod } : {}),
            ...(rec.checkOutTime ? { checkOutTime: rec.checkOutTime } : {}),
            ...(rec.checkOutPhoto ? { checkOutPhoto: rec.checkOutPhoto } : {}),
            ...(rec.checkOutTimestamp ? { checkOutTimestamp: rec.checkOutTimestamp } : {}),
            ...(rec.checkOutMethod ? { checkOutMethod: rec.checkOutMethod } : {}),
            ...(rec.totalDuration ? { totalDuration: rec.totalDuration } : {}),
          });
        }
      }
    }

    await Promise.all([
      syncKeyedCollection(StaffProfileModel, body.staffProfiles || [], 'id'),
      syncKeyedCollection(EarningsEmployeeModel, body.earningsRoster || [], 'id'),
      syncCompoundCollection(DailyEarningModel, dailyEarningDocs, 'employeeId', 'isoDate'),
      syncCompoundCollection(DailyIncentiveModel, dailyIncentiveDocs, 'employeeId', 'isoDate'),
      syncKeyedCollection(EditorProfileModel, body.editorsRoster || [], 'id'),
      syncCompoundCollection(DailyVideoModel, dailyVideoDocs, 'editorId', 'isoDate'),
      syncKeyedCollection(AttendanceRosterModel, body.attendanceRoster || [], 'staffId'),
      syncCompoundCollection(DailyAttendanceModel, dailyAttendanceDocs, 'staffId', 'isoDate'),
      syncKeyedCollection(SalaryPayoutModel, body.salaryPayouts || [], 'id'),
      syncKeyedCollection(OldEmployeeModel, body.oldEmployees || [], 'archiveId'),
      syncKeyedCollection(RecentlyDeletedModel, body.recentlyDeleted || [], 'deleteId'),
      AppMetaModel.findOneAndUpdate(
        { key: 'main' },
        {
          key: 'main',
          version: 1,
          idSequenceCounter: Number(body.idSequenceCounter || 0),
          settings: body.settings || {},
          updatedAt: new Date().toISOString(),
        },
        { upsert: true, new: true }
      ),
    ]);

    res.json({ ok: true, syncedAt: new Date().toISOString() });
  } catch (err) {
    console.error('PUT /api/store failed:', err);
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

// Individual REST resource routes for direct API access & inspection
app.get('/api/staff', requireDB, async (_req, res) => {
  const items = await StaffProfileModel.find({}, { _id: 0 }).sort({ id: 1 }).lean();
  res.json({ ok: true, items });
});

app.get('/api/earnings', requireDB, async (_req, res) => {
  const [roster, daily] = await Promise.all([
    EarningsEmployeeModel.find({}, { _id: 0 }).lean(),
    DailyEarningModel.find({}, { _id: 0 }).lean(),
  ]);
  res.json({ ok: true, roster, daily });
});

app.get('/api/incentives', requireDB, async (_req, res) => {
  const items = await DailyIncentiveModel.find({}, { _id: 0 }).lean();
  res.json({ ok: true, items });
});

app.get('/api/attendance', requireDB, async (_req, res) => {
  const [roster, daily] = await Promise.all([
    AttendanceRosterModel.find({}, { _id: 0 }).sort({ staffId: 1 }).lean(),
    DailyAttendanceModel.find({}, { _id: 0 }).lean(),
  ]);
  res.json({ ok: true, roster, daily });
});

app.get('/api/payouts', requireDB, async (_req, res) => {
  const items = await SalaryPayoutModel.find({}, { _id: 0 }).sort({ date: -1 }).lean();
  res.json({ ok: true, items });
});

app.get('/api/old-employees', requireDB, async (_req, res) => {
  const items = await OldEmployeeModel.find({}, { _id: 0 }).lean();
  res.json({ ok: true, items });
});

app.get('/api/recently-deleted', requireDB, async (_req, res) => {
  const items = await RecentlyDeletedModel.find({}, { _id: 0 }).sort({ deletedAt: -1 }).lean();
  res.json({ ok: true, items });
});

export default app;
