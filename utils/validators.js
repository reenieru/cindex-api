const { getAuth } = require('firebase-admin/auth');
const db = require('../configuration/firebaseConfig');

async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);

  if (!match || !match[1]) {
    return res.status(401).json({
      message: 'Authentication required. Please sign in and include a valid ID token.',
    });
  }

  try {
    const decoded = await getAuth().verifyIdToken(match[1].trim());
    req.user = {
      uid: decoded.uid,
      email: decoded.email || null,
    };
    return next();
  } catch {
    return res.status(401).json({
      message: 'Invalid or expired authentication token. Please sign in again.',
    });
  }
}

function isMissing(val) {
  return val === undefined || val === null || String(val).trim() === '';
}

function trimString(val) {
  return val === undefined || val === null ? '' : String(val).trim();
}

function isSafeUrlOrEmpty(val) {
  const cleaned = trimString(val);
  if (cleaned === '') return true;
  return /^https?:\/\/.+/i.test(cleaned);
}

function parsePositiveInt(val, label) {
  if (val === undefined || val === null || String(val).trim() === '') {
    return { valid: false, message: `${label} is required` };
  }
  const num = Number(val);
  if (!Number.isInteger(num) || num < 1) {
    return { valid: false, message: `${label} must be a positive integer` };
  }
  return { valid: true, value: num };
}

function parseOptionalNumber(val, label, { min = -Infinity, max = Infinity, integer = false } = {}) {
  if (val === undefined || val === null || String(val).trim() === '') {
    return { valid: true, value: null };
  }
  const num = Number(val);
  if (!Number.isFinite(num)) {
    return { valid: false, message: `${label} must be a valid number` };
  }
  if (integer && !Number.isInteger(num)) {
    return { valid: false, message: `${label} must be an integer` };
  }
  if (num < min || num > max) {
    return { valid: false, message: `${label} must be between ${min} and ${max}` };
  }
  return { valid: true, value: num };
}

function parseRequiredNumber(val, label, { min = -Infinity, max = Infinity, integer = false } = {}) {
  if (val === undefined || val === null || String(val).trim() === '') {
    return { valid: false, message: `${label} is required` };
  }
  const num = Number(val);
  if (!Number.isFinite(num)) {
    return { valid: false, message: `${label} must be a valid number` };
  }
  if (integer && !Number.isInteger(num)) {
    return { valid: false, message: `${label} must be an integer` };
  }
  if (num < min || num > max) {
    return { valid: false, message: `${label} must be between ${min} and ${max}` };
  }
  return { valid: true, value: num };
}

function getMovieGenreIds(movieData) {
  if (!movieData) return [];
  if (Array.isArray(movieData.genreIds) && movieData.genreIds.length > 0) {
    return movieData.genreIds.map((id) => Number(id)).filter((n) => Number.isFinite(n));
  }
  if (movieData.genreId !== null && movieData.genreId !== undefined && movieData.genreId !== '') {
    const n = Number(movieData.genreId);
    return Number.isFinite(n) ? [n] : [];
  }
  return [];
}

async function isNumericIdUnique(collectionName, fieldName, numericId, excludeDocId = null) {
  const snapshot = await db
    .collection(collectionName)
    .where(fieldName, '==', Number(numericId))
    .get();

  if (snapshot.empty) return true;
  if (!excludeDocId) return false;
  return snapshot.docs.every((doc) => doc.id === excludeDocId);
}

async function recordExistsByNumericId(collectionName, fieldName, numericId) {
  const snapshot = await db
    .collection(collectionName)
    .where(fieldName, '==', Number(numericId))
    .limit(1)
    .get();
  return !snapshot.empty;
}

async function findMoviesByGenreId(genreId) {
  const target = Number(genreId);
  const snapshot = await db.collection('movies').get();
  return snapshot.docs
    .filter((doc) => getMovieGenreIds(doc.data()).includes(target))
    .map((doc) => ({ id: doc.id, ...doc.data() }));
}

async function findMoviesByDirectorId(directorId) {
  const target = Number(directorId);
  const snapshot = await db
    .collection('movies')
    .where('directorId', '==', target)
    .get();
  return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
}

async function findMovieActorsByActorId(actorId) {
  const target = Number(actorId);
  const snapshot = await db
    .collection('movieActors')
    .where('actorId', '==', target)
    .get();
  return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
}

async function findMovieDependencies(movieId) {
  const target = Number(movieId);
  const [movieActorsSnap, reviewsSnap] = await Promise.all([
    db.collection('movieActors').where('movieId', '==', target).get(),
    db.collection('reviews').where('movieId', '==', target).get(),
  ]);

  return {
    movieActorRefs: movieActorsSnap.docs.map((doc) => doc.ref),
    reviewRefs: reviewsSnap.docs.map((doc) => doc.ref),
  };
}

async function resolveDocumentByIdentifier(collectionName, fieldName, identifier) {
  const documentSnap = await db.collection(collectionName).doc(String(identifier)).get();
  if (documentSnap.exists) return documentSnap;

  const parsedId = parsePositiveInt(identifier, 'Record ID');
  if (!parsedId.valid) return null;

  const snapshot = await db
    .collection(collectionName)
    .where(fieldName, '==', parsedId.value)
    .limit(1)
    .get();

  return snapshot.empty ? null : snapshot.docs[0];
}

function filterAndPaginateDocuments(snapshot, query, options = {}) {
  const { numericFields = [], booleanFields = [], searchFields = [] } = options;
  const ignoredParams = new Set(['limit', 'offset', 'search']);
  let records = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

  const search = typeof query.search === 'string' ? query.search.trim().toLowerCase() : '';
  if (search) {
    records = records.filter((record) =>
      searchFields.some((field) =>
        String(record[field] ?? '').toLowerCase().includes(search)
      )
    );
  }

  for (const [field, rawValue] of Object.entries(query)) {
    if (!rawValue || ignoredParams.has(field)) continue;

    if (Array.isArray(rawValue)) {
      records = records.filter((record) =>
        rawValue.some((value) => String(record[field] ?? '') === String(value))
      );
      continue;
    }

    if (numericFields.includes(field)) {
      const numericValue = Number(rawValue);
      if (Number.isFinite(numericValue)) {
        records = records.filter((record) => Number(record[field]) === numericValue);
      }
      continue;
    }

    if (booleanFields.includes(field)) {
      const normalizedValue = String(rawValue).toLowerCase();
      if (normalizedValue !== 'true' && normalizedValue !== 'false') continue;
      const booleanValue = normalizedValue === 'true';
      records = records.filter((record) => Boolean(record[field]) === booleanValue);
      continue;
    }

    if (field === 'genreId' && Array.isArray(records[0]?.genreIds)) {
      const numericValue = Number(rawValue);
      records = records.filter((record) =>
        Array.isArray(record.genreIds)
          ? record.genreIds.some((value) => Number(value) === numericValue)
          : Number(record.genreId) === numericValue
      );
      continue;
    }

    records = records.filter((record) =>
      String(record[field] ?? '').toLowerCase() === String(rawValue).toLowerCase()
    );
  }

  const total = records.length;
  const offset = Math.max(0, Number.parseInt(query.offset, 10) || 0);
  const parsedLimit = Number.parseInt(query.limit, 10);
  const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : null;
  const paginated = limit ? records.slice(offset, offset + limit) : records.slice(offset);

  return { records: paginated, total, offset, limit, count: paginated.length };
}

module.exports = {
  isMissing,
  trimString,
  isSafeUrlOrEmpty,
  parsePositiveInt,
  parseOptionalNumber,
  parseRequiredNumber,
  getMovieGenreIds,
  isNumericIdUnique,
  recordExistsByNumericId,
  findMoviesByGenreId,
  findMoviesByDirectorId,
  findMovieActorsByActorId,
  findMovieDependencies,
  requireAuth,
  resolveDocumentByIdentifier,
  filterAndPaginateDocuments,
};
