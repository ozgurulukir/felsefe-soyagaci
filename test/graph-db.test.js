'use strict';

// PhilosophyGraphDatabase.findPath: yönlü BFS → ters yönlü BFS → yönsüz BFS
// öncelik sırasını ve sınır durumlarını (aynı düğüm, bilinmeyen id, ulaşılmaz) sınar.

const test = require('node:test');
const assert = require('node:assert');
const { PhilosophySchema } = require('../js/core/schema.js');
globalThis.PhilosophySchema = PhilosophySchema;
const { PhilosophyGraphDatabase } = require('../js/core/graph-db.js');

// Node'da graphology devDependency olarak kurulu; DI ile constructor'a verilir
// (tarayıcıda window.graphology'den otomatik çözülür).
const Graph = require('graphology');

function makeEntity(id, era = 'antik') {
  return {
    id, name: id, dates: 'MÖ 470–399', era, eraName: 'Antik Yunan',
    school: 'okul', city: 'Atina', quote: 'söz', summary: 'özet'
  };
}

// a ➔ b (master), c ➔ b (influence): b ortak ardıl, d izole
function makeDb() {
  const entities = { a: makeEntity('a'), b: makeEntity('b'), c: makeEntity('c'), d: makeEntity('d') };
  const relations = [
    { from: 'a', to: 'b', type: 'master', label: 'öğretti' },
    { from: 'c', to: 'b', type: 'influence', label: 'etkilendi' }
  ];
  return new PhilosophyGraphDatabase(entities, relations, { graphCtor: Graph });
}

const db = makeDb();

test('findPath: yönlü yol varsa onu döner', () => {
  assert.deepStrictEqual(db.findPath('a', 'b'), ['a', 'b']);
});

test('findPath: ters yönde seçimde end→start yönlü yolunun tersi döner', () => {
  assert.deepStrictEqual(db.findPath('b', 'a'), ['b', 'a']);
});

test('findPath: yönlü akış yoksa yönsüz bağlantıyı bulur', () => {
  // a ve c arasında yönlü yol yok (ikisi de b'ye akar); yönsüz: a—b—c
  assert.deepStrictEqual(db.findPath('a', 'c'), ['a', 'b', 'c']);
});

test('findPath: izole düğüme ulaşamazsa null döner', () => {
  assert.strictEqual(db.findPath('a', 'd'), null);
});

test('findPath: aynı düğüm → tek elemanlı yol', () => {
  assert.deepStrictEqual(db.findPath('a', 'a'), ['a']);
});

test('findPath: bilinmeyen id → null', () => {
  assert.strictEqual(db.findPath('a', 'yok'), null);
  assert.strictEqual(db.findPath('yok', 'a'), null);
});

test('constructor: graphCtor verilmeden window da yoksa anlamlı hata fırlatır', () => {
  const savedWindow = globalThis.window;
  delete globalThis.window;
  try {
    assert.throws(
      () => new PhilosophyGraphDatabase({}, []),
      /Graphology kütüphanesi yüklenemedi/
    );
  } finally {
    if (savedWindow !== undefined) globalThis.window = savedWindow;
  }
});

test('constructor: graphCtor verilmezse window.graphology fallback\'i kullanılır (tarayıcı yolu)', () => {
  const savedWindow = globalThis.window;
  const entities = { a: makeEntity('a') };
  try {
    // UMD iki şekli de sunabilir: { Graph } nesnesi ve doğrudan Graph fonksiyonu;
    // app.js tarayıcıda bu fallback'ten kurar, ikisi de çalışmalı.
    globalThis.window = { graphology: { Graph } };
    assert.strictEqual(new PhilosophyGraphDatabase(entities, []).getEntity('a').id, 'a');
    globalThis.window = { graphology: Graph };
    assert.strictEqual(new PhilosophyGraphDatabase(entities, []).getEntity('a').id, 'a');
  } finally {
    if (savedWindow !== undefined) globalThis.window = savedWindow;
    else delete globalThis.window;
  }
});

test('constructor: graphCtor verilirse window.graphology\'ye bakılmaz (DI öncelikli)', () => {
  const savedWindow = globalThis.window;
  globalThis.window = {
    graphology: { Graph: class { constructor() { throw new Error('window ctor kullanılmamalı'); } } }
  };
  try {
    const db = new PhilosophyGraphDatabase({ a: makeEntity('a') }, [], { graphCtor: Graph });
    assert.strictEqual(db.getEntity('a').id, 'a');
  } finally {
    if (savedWindow !== undefined) globalThis.window = savedWindow;
    else delete globalThis.window;
  }
});
