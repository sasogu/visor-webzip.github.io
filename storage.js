(function () {

  var DB_NAME = 'visor-web-sites';

  var DB_VERSION = 1;

  var STORE_SITES = 'sites';

  var STORE_FILES = 'files';


  function openDb() {
    return new Promise(function (resolve, reject) {
      var request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = function () {
        var db = request.result;
        if (!db.objectStoreNames.contains(STORE_SITES)) {
          db.createObjectStore(STORE_SITES, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_FILES)) {
          var store = db.createObjectStore(STORE_FILES, { keyPath: 'key' });
          store.createIndex('siteId', 'siteId', { unique: false });
        }
      };
      request.onsuccess = function () {
        resolve(request.result);
      };
      request.onerror = function () {
        reject(request.error);
      };
    });
  }


  function withStore(storeName, mode, action) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(storeName, mode);
        var store = tx.objectStore(storeName);
        var request = action(store);
        request.onsuccess = function () {
          resolve(request.result);
        };
        request.onerror = function () {
          reject(request.error);
        };
      });
    });
  }


  function getSite(siteId) {
    return withStore(STORE_SITES, 'readonly', function (store) {
      return store.get(siteId);
    });
  }


  function saveSite(site) {
    return withStore(STORE_SITES, 'readwrite', function (store) {
      return store.put(site);
    });
  }


  function getAllSites() {
    return withStore(STORE_SITES, 'readonly', function (store) {
      return store.getAll();
    }).then(function (sites) {
      return sites || [];
    });
  }


  function putFiles(records) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_FILES, 'readwrite');
        var store = tx.objectStore(STORE_FILES);
        var failed = false;
        function fail(error) {
          if (failed) return;
          failed = true;
          reject(error || new Error('IndexedDB transaction failed'));
        }
        records.forEach(function (record) {
          store.put(record);
        });
        tx.oncomplete = function () {
          resolve();
        };
        tx.onerror = function () {
          fail(tx.error);
        };
        tx.onabort = function () {
          fail(tx.error);
        };
      });
    });
  }


  function blobToArrayBuffer(blob) {
    if (blob && typeof blob.arrayBuffer === 'function') {
      return blob.arrayBuffer();
    }
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(reader.error); };
      reader.readAsArrayBuffer(blob);
    });
  }


  // Safari/WebKit (navegación privada, navegadores integrados en apps, algunos
  // iPad) rechaza guardar Blob en IndexedDB con «Error preparing Blob/File
  // data». En ese caso se guarda el contenido como ArrayBuffer, que sí acepta;
  // el service worker reconstruye el Blob al servirlo.
  function toBufferRecords(files) {
    return Promise.all(files.map(function (file) {
      if (!file || !file.blob) return Promise.resolve(file);
      return blobToArrayBuffer(file.blob).then(function (buffer) {
        var record = {};
        Object.keys(file).forEach(function (key) {
          if (key !== 'blob') record[key] = file[key];
        });
        record.buffer = buffer;
        record.type = file.type || (file.blob && file.blob.type) || '';
        return record;
      });
    }));
  }


  function saveFiles(files) {
    if (!files.length) {
      return Promise.resolve();
    }
    return putFiles(files).catch(function (blobError) {
      return toBufferRecords(files).then(function (records) {
        return putFiles(records);
      }).catch(function (bufferError) {
        throw bufferError || blobError || new Error('IndexedDB transaction failed');
      });
    });
  }


  function getFile(siteId, path) {
    return withStore(STORE_FILES, 'readonly', function (store) {
      return store.get(siteId + '::' + path);
    }).then(function (record) {
      return record || null;
    });
  }


  // Una ficha de sitio solo es válida si su página de entrada está guardada.
  // Puede faltar si la descarga se canceló o si el navegador rechazó los archivos.
  function hasSiteContent(site) {
    if (!site || !site.id) return Promise.resolve(false);
    var indexPath = site.indexPath || 'index.html';
    return getFile(site.id, indexPath).then(function (record) {
      return !!(record && (record.blob || record.buffer));
    }).catch(function () {
      return false;
    });
  }


  function deleteSite(siteId) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction([STORE_SITES, STORE_FILES], 'readwrite');
        tx.objectStore(STORE_SITES).delete(siteId);
        var fileStore = tx.objectStore(STORE_FILES);
        var index = fileStore.index('siteId');
        var request = index.getAllKeys(IDBKeyRange.only(siteId));
        request.onsuccess = function () {
          var keys = request.result || [];
          keys.forEach(function (key) {
            fileStore.delete(key);
          });
        };
        tx.oncomplete = function () {
          resolve();
        };
        tx.onerror = function () {
          reject(tx.error);
        };
      });
    });
  }


  function deleteSitesSequential(siteIds) {
    return siteIds.reduce(function (promise, siteId) {
      return promise.then(function () {
        return deleteSite(siteId);
      });
    }, Promise.resolve());
  }


  function estimateStorage() {
    if (navigator.storage && navigator.storage.estimate) {
      return navigator.storage.estimate().catch(function () {
        return null;
      });
    }
    return Promise.resolve(null);
  }

  window.Storage = {
    openDb: openDb,
    withStore: withStore,
    getSite: getSite,
    saveSite: saveSite,
    getAllSites: getAllSites,
    saveFiles: saveFiles,
    getFile: getFile,
    hasSiteContent: hasSiteContent,
    deleteSite: deleteSite,
    deleteSitesSequential: deleteSitesSequential,
    estimateStorage: estimateStorage,
  };
})();
