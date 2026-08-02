// Mock global variables used in service-worker.js
global.self = {
  addEventListener: jest.fn(),
  skipWaiting: jest.fn(),
  clients: {
    claim: jest.fn()
  }
};
global.caches = {
  open: jest.fn(),
  keys: jest.fn(),
  delete: jest.fn(),
  match: jest.fn()
};
global.fetch = jest.fn();

const { openIndexedDB } = require('./service-worker');
const { indexedDB, IDBKeyRange } = require('fake-indexeddb');

describe('openIndexedDB', () => {
  beforeEach(() => {
    // Setup global indexedDB for the function to use
    global.indexedDB = indexedDB;
  });

  afterEach(() => {
    // Clean up
    delete global.indexedDB;
  });

  it('should resolve with the database instance when opened successfully', async () => {
    const db = await openIndexedDB();
    expect(db).toBeDefined();
    expect(db.name).toBe('z1cars-offline-db');
    expect(db.version).toBe(1);
    db.close();
  });

  it('should create the form-submissions object store on upgradeneeded', async () => {
    const db = await openIndexedDB();
    expect(db.objectStoreNames.contains('form-submissions')).toBe(true);

    // Check object store properties
    const transaction = db.transaction(['form-submissions'], 'readonly');
    const store = transaction.objectStore('form-submissions');

    expect(store.keyPath).toBe('id');
    expect(store.autoIncrement).toBe(true);
    expect(store.indexNames.contains('url')).toBe(true);

    db.close();
  });

  it('should reject if indexedDB.open encounters an error', async () => {
    // Mock indexedDB.open to simulate an error
    const originalOpen = global.indexedDB.open;
    global.indexedDB.open = jest.fn(() => {
      const request = {};
      setTimeout(() => {
        if (request.onerror) {
          request.onerror({ target: { error: new Error('Simulated error') } });
        }
      }, 0);
      return request;
    });

    await expect(openIndexedDB()).rejects.toEqual('Error opening IndexedDB');

    // Restore original
    global.indexedDB.open = originalOpen;
  });
});

describe('openIndexedDB edge cases', () => {
  let originalIndexedDB;

  beforeEach(() => {
    // Setup global indexedDB for the function to use
    originalIndexedDB = global.indexedDB;
    global.indexedDB = indexedDB;
  });

  afterEach(() => {
    global.indexedDB = originalIndexedDB;
  });

  it('should not recreate the object store if it already exists', async () => {
    // First, create the database and the object store
    const db1 = await openIndexedDB();
    expect(db1.objectStoreNames.contains('form-submissions')).toBe(true);
    db1.close();

    // Now, reopen it. The onupgradeneeded event will not fire, or if it does (e.g. version bump, which we don't do),
    // it shouldn't crash trying to recreate the existing store.
    // In our implementation, openIndexedDB always requests version 1.
    // fake-indexeddb handles this correctly.

    // We need to trigger an upgradeneeded event where the store already exists.
    // Since we can't easily do this naturally without bumping the version in openIndexedDB,
    // we'll simulate the event handler directly.

    const mockDb = {
      objectStoreNames: {
        contains: jest.fn().mockReturnValue(true)
      },
      createObjectStore: jest.fn()
    };

    const mockEvent = {
      target: {
        result: mockDb
      }
    };

    // We'll run the upgradeneeded handler manually
    const originalOpen = global.indexedDB.open;
    let upgradeHandler;

    global.indexedDB.open = jest.fn(() => {
      const request = {};
      setTimeout(() => {
        upgradeHandler = request.onupgradeneeded;
        // Call it manually
        if (upgradeHandler) {
            upgradeHandler(mockEvent);
        }
      }, 0);
      return request;
    });

    // We don't await the whole promise because we're not simulating success, just testing the upgrade handler
    const p = openIndexedDB();

    // Wait for the setTimeout to run
    await new Promise(resolve => setTimeout(resolve, 10));

    expect(mockDb.objectStoreNames.contains).toHaveBeenCalledWith('form-submissions');
    expect(mockDb.createObjectStore).not.toHaveBeenCalled();

    // Clean up
    global.indexedDB.open = originalOpen;
  });
});
