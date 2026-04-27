/**
 * db-adapter.js
 *
 * Wraps Firestore with an in-memory fallback.
 * If Firestore throws PERMISSION_DENIED or is unavailable, all reads/writes
 * transparently use a local Map so the app keeps working.
 *
 * To fix Firestore properly:
 *  1. Go to https://console.firebase.google.com/project/resqai-dispatch/firestore
 *  2. Create the database if it doesn't exist (choose "production" or "test" mode)
 *  3. In Firestore → Rules, set:
 *       rules_version = '2';
 *       service cloud.firestore {
 *         match /databases/{database}/documents {
 *           match /{document=**} {
 *             allow read, write: if true;   // for dev; restrict in prod
 *           }
 *         }
 *       }
 *  4. Restart the backend — Firestore will be used automatically.
 */

const { db: getFirestoreDb } = require('./firebase');

// In-memory store: Map<collectionName, Map<docId, data>>
const memStore = new Map();

let _firestoreOk = null; // null = not tested yet, true/false after first attempt

async function probeFirestore() {
  if (_firestoreOk !== null) return _firestoreOk;
  try {
    await getFirestoreDb().collection('_probe').limit(1).get();
    _firestoreOk = true;
    console.log('[DB] ✅ Firestore is reachable — using Firestore.');
  } catch (e) {
    _firestoreOk = false;
    console.warn('[DB] ⚠️  Firestore unavailable (PERMISSION_DENIED or not provisioned).');
    console.warn('[DB] ⚠️  Falling back to IN-MEMORY storage (data resets on restart).');
    console.warn('[DB] ⚠️  Fix: Create Firestore DB at https://console.firebase.google.com/project/resqai-dispatch/firestore');
  }
  return _firestoreOk;
}

// ---------- in-memory helpers ----------

function memCollection(collectionName) {
  if (!memStore.has(collectionName)) memStore.set(collectionName, new Map());
  return memStore.get(collectionName);
}

function memDoc(collectionName, docId) {
  const col = memCollection(collectionName);

  return {
    set: async (data) => { col.set(docId, { ...data }); },
    update: async (data) => {
      const existing = col.get(docId) || {};
      col.set(docId, { ...existing, ...data });
    },
    get: async () => {
      const data = col.get(docId);
      return { exists: !!data, data: () => data };
    },
    delete: async () => { col.delete(docId); },
  };
}

function memQuery(collectionName, filters = [], orderField = null, limitN = null) {
  return {
    where: (field, op, value) =>
      memQuery(collectionName, [...filters, { field, op, value }], orderField, limitN),
    orderBy: (field) =>
      memQuery(collectionName, filters, field, limitN),
    limit: (n) =>
      memQuery(collectionName, filters, orderField, n),
    get: async () => {
      let items = [...memCollection(collectionName).values()];

      // Apply filters
      for (const { field, op, value } of filters) {
        items = items.filter((item) => {
          if (op === '==') return item[field] === value;
          if (op === '!=') return item[field] !== value;
          if (op === '>') return item[field] > value;
          if (op === '<') return item[field] < value;
          return true;
        });
      }

      // Order
      if (orderField) {
        items.sort((a, b) => {
          if (a[orderField] < b[orderField]) return 1; // desc by default
          if (a[orderField] > b[orderField]) return -1;
          return 0;
        });
      }

      // Limit
      if (limitN) items = items.slice(0, limitN);

      return {
        forEach: (cb) => items.forEach((item) => cb({ data: () => item, id: item.id })),
        docs: items.map((item) => ({ data: () => item, id: item.id })),
      };
    },
  };
}

// ---------- Firestore helpers ----------

function fsCollection(name) {
  const fsDb = getFirestoreDb();
  const col = fsDb.collection(name);
  return {
    doc: (id) => fsDb.collection(name).doc(id),
    where: (...args) => col.where(...args),
    orderBy: (...args) => col.orderBy(...args),
    limit: (...args) => col.limit(...args),
    get: () => col.get(),
  };
}

// ---------- Public API ----------

/**
 * Returns a collection proxy that uses Firestore if available, else in-memory.
 * API mirrors the subset used in routes/incidents.js and server.js:
 *   db().collection(name).doc(id).set / update / get
 *   db().collection(name).orderBy().where().limit().get()
 */
function dbAdapter() {
  return {
    collection: (name) => {
      // Return an object with lazy Firestore/memory dispatch
      return {
        doc: (id) => ({
          set: async (data) => {
            if (await probeFirestore()) {
              return getFirestoreDb().collection(name).doc(id).set(data);
            }
            return memDoc(name, id).set(data);
          },
          update: async (data) => {
            if (await probeFirestore()) {
              return getFirestoreDb().collection(name).doc(id).update(data);
            }
            return memDoc(name, id).update(data);
          },
          get: async () => {
            if (await probeFirestore()) {
              return getFirestoreDb().collection(name).doc(id).get();
            }
            return memDoc(name, id).get();
          },
          delete: async () => {
            if (await probeFirestore()) {
              return getFirestoreDb().collection(name).doc(id).delete();
            }
            return memDoc(name, id).delete();
          },
        }),

        // Chainable query methods — returns a query builder
        where: (field, op, value) => {
          const q = memQuery(name, [{ field, op, value }]);
          q._fsQuery = () => getFirestoreDb().collection(name).where(field, op, value);
          q._isFs = () => probeFirestore();
          return _chainableQuery(name, [{ field, op, value }]);
        },
        orderBy: (field, dir = 'desc') => _chainableQuery(name, [], field, dir, null),
        limit: (n) => _chainableQuery(name, [], null, null, n),

        get: async () => {
          if (await probeFirestore()) {
            return getFirestoreDb().collection(name).get();
          }
          return memQuery(name).get();
        },
      };
    },
  };
}

function _chainableQuery(name, filters = [], orderField = null, orderDir = 'desc', limitN = null) {
  const self = {
    where: (field, op, value) =>
      _chainableQuery(name, [...filters, { field, op, value }], orderField, orderDir, limitN),
    orderBy: (field, dir = 'desc') =>
      _chainableQuery(name, filters, field, dir, limitN),
    limit: (n) =>
      _chainableQuery(name, filters, orderField, orderDir, n),
    get: async () => {
      if (await probeFirestore()) {
        let q = getFirestoreDb().collection(name);
        if (orderField) q = q.orderBy(orderField, orderDir);
        for (const { field, op, value } of filters) q = q.where(field, op, value);
        if (limitN) q = q.limit(limitN);
        return q.get();
      }
      // Memory fallback
      return memQuery(name, filters, orderField, limitN).get();
    },
  };
  return self;
}

module.exports = { dbAdapter };
