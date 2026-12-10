/* eslint-env mocha */
/* eslint no-console: ["error", { allow: ["warn", "error"] }] */
/**
 * MQTT 5 tests against aedes 2.x (see docs/MQTT5-BETA-PLAN.md, Tasks 4 and 5).
 * Clients use mqtt@5 with protocolVersion 5 unless a test needs 3.1.1.
 */
const helper = require('node-red-node-test-helper');
const aedesNode = require('../aedes.js');
const mqtt = require('mqtt');
const should = require('should');
const fs = require('fs');
const path = require('path');
const net = require('net');
const os = require('os');
const { logClientError } = require('./test-utils');

helper.init(require.resolve('node-red'));

const TCP_URL = 'mqtt://localhost:1883';

function brokerFlow (extra) {
  return [
    Object.assign({
      id: 'n1',
      type: 'aedes broker',
      mqtt_port: '1883',
      name: 'Aedes 1883',
      wires: [['n2'], []]
    }, extra || {}),
    { id: 'n2', type: 'helper' }
  ];
}

// Load the flow and resolve once the broker is listening.
function loadBroker (flow, credentials) {
  return new Promise(function (resolve, reject) {
    helper.load(aedesNode, flow, credentials || {}, function () {
      const n1 = helper.getNode('n1');
      n1._initPromise.then(function () {
        resolve({ n1, n2: helper.getNode('n2') });
      }, reject);
    });
  });
}

// Connect a client and resolve with { client, connack } on CONNACK.
// An error before CONNACK rejects (and is not logged: tests expect some);
// errors after CONNACK are logged.
function connect (url, options) {
  return new Promise(function (resolve, reject) {
    const client = mqtt.connect(url, Object.assign({
      protocolVersion: 5,
      reconnectPeriod: 0,
      resubscribe: false
    }, options));
    function onConnectError (err) {
      client.removeListener('connect', onConnect);
      client.on('error', function () {});
      client.end(true);
      reject(err);
    }
    function onConnect (connack) {
      client.removeListener('error', onConnectError);
      client.on('error', logClientError(client));
      resolve({ client, connack });
    }
    client.once('error', onConnectError);
    client.once('connect', onConnect);
  });
}

// Send raw bytes over TCP and resolve with the first chunk received.
// Used where mqtt.js and mqtt-packet refuse to build the packet.
function rawExchange (port, bytes) {
  return new Promise(function (resolve, reject) {
    const socket = net.connect(port, 'localhost', function () {
      socket.write(bytes);
    });
    socket.once('data', function (data) {
      socket.destroy();
      resolve(data);
    });
    socket.once('error', reject);
  });
}

// End a client. Errors during the shutdown (e.g. ECONNRESET over TLS) are
// not logged by logClientError while client.disconnecting is set (Task 9).
function end (client) {
  if (client.disconnected || client.disconnecting) {
    return Promise.resolve();
  }
  return new Promise(function (resolve) {
    client.end(false, {}, resolve);
  });
}

function delay (ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

// Resolve with the next message on `topic`.
function nextMessage (client, topic) {
  return new Promise(function (resolve) {
    client.on('message', function onMessage (t, payload, packet) {
      if (t === topic) {
        client.removeListener('message', onMessage);
        resolve(packet);
      }
    });
  });
}

// Resolve with the next output message of the broker node with `topic`.
function nextOutput (n2, topic) {
  return new Promise(function (resolve) {
    n2.on('input', function onInput (msg) {
      if (msg.topic === topic) {
        n2.removeListener('input', onInput);
        resolve(msg);
      }
    });
  });
}

describe('Aedes Broker MQTT 5 tests', function () {
  this.timeout(10000);
  let clients;

  beforeEach(function (done) {
    clients = [];
    helper.startServer(done);
  });
  afterEach(async function () {
    await Promise.all(clients.map(end));
    await helper.unload();
    await new Promise(function (resolve) { helper.stopServer(resolve); });
  });

  async function open (url, options) {
    const result = await connect(url, options);
    clients.push(result.client);
    return result;
  }

  describe('connect', function () {
    it('should accept a v5 client over TCP', async function () {
      const { n2 } = await loadBroker(brokerFlow());
      const ready = nextOutput(n2, 'clientReady');
      const { connack } = await open(TCP_URL, { clientId: 'v5-tcp' });
      should(connack.reasonCode).equal(0);
      const msg = await ready;
      should(msg.payload.client.id).equal('v5-tcp');
      should(msg.payload.client.version).equal(5);
    });

    it('should accept a v5 client over WebSocket', async function () {
      const { n2 } = await loadBroker(brokerFlow({ mqtt_ws_port: '8080' }));
      const ready = nextOutput(n2, 'clientReady');
      const { connack } = await open('ws://localhost:8080', { clientId: 'v5-ws' });
      should(connack.reasonCode).equal(0);
      const msg = await ready;
      should(msg.payload.client.version).equal(5);
    });

    it('should accept a v5 client over TLS', async function () {
      const secureDir = path.join(__dirname, 'secure');
      if (!fs.existsSync(path.join(secureDir, 'ca.crt'))) {
        this.skip(); // certificates are local only (git-ignored)
      }
      const credentials = {
        n1: {
          certdata: fs.readFileSync(path.join(secureDir, 'server.crt')),
          keydata: fs.readFileSync(path.join(secureDir, 'server.key'))
        }
      };
      const { n2 } = await loadBroker(brokerFlow({ mqtt_port: '8883', usetls: true }), credentials);
      const ready = nextOutput(n2, 'clientReady');
      const { connack } = await open('mqtts://localhost:8883', {
        clientId: 'v5-tls',
        ca: fs.readFileSync(path.join(secureDir, 'ca.crt')),
        rejectUnauthorized: true
      });
      should(connack.reasonCode).equal(0);
      const msg = await ready;
      should(msg.payload.client.version).equal(5);
    });

    it('should assign a client identifier to a v5 client with an empty one', async function () {
      await loadBroker(brokerFlow());
      const { connack } = await open(TCP_URL, { clientId: '', clean: true });
      should(connack.reasonCode).equal(0);
      should(connack.properties).have.property('assignedClientIdentifier');
      should(connack.properties.assignedClientIdentifier).not.be.empty();
    });

    // aedes #1097: behaviour change in aedes 2.x for 3.1.1 clients
    // ([MQTT-3.1.3-8]: empty ClientId requires CleanSession = 1).
    // mqtt.js and mqtt-packet refuse to send such a CONNECT, so it is
    // written by hand: protocol "MQTT" level 4, flags 0x00 (clean = 0),
    // keepalive 0, ClientId of length 0.
    it('should reject a v3.1.1 client with an empty client id and clean=false', async function () {
      await loadBroker(brokerFlow());
      const connect = Buffer.from([
        0x10, 0x0c, // CONNECT, remaining length 12
        0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, // "MQTT"
        0x04, // protocol level 4 (3.1.1)
        0x00, // connect flags: clean session = 0
        0x00, 0x00, // keepalive
        0x00, 0x00 // ClientId: zero length
      ]);
      const connack = await rawExchange(1883, connect);
      should(connack[0]).equal(0x20); // CONNACK
      should(connack[3]).equal(0x02); // identifier rejected
    });
  });

  describe('authentication', function () {
    const credentials = { n1: { username: 'test', password: 'test' } };

    it('should reject wrong credentials with reason code 0x87', async function () {
      await loadBroker(brokerFlow(), credentials);
      const err = await connect(TCP_URL, {
        clientId: 'v5-bad-auth',
        username: 'test',
        password: 'wrong'
      }).then(function (result) {
        clients.push(result.client);
        return null;
      }, function (e) { return e; });
      should(err).not.be.null();
      should(err.code).equal(0x87); // Not authorized
    });

    it('should accept correct credentials', async function () {
      await loadBroker(brokerFlow(), credentials);
      const { connack } = await open(TCP_URL, {
        clientId: 'v5-good-auth',
        username: 'test',
        password: 'test'
      });
      should(connack.reasonCode).equal(0);
    });
  });

  describe('publish / subscribe', function () {
    [0, 1, 2].forEach(function (qos) {
      it('should deliver a QoS ' + qos + ' message with user properties', async function () {
        await loadBroker(brokerFlow());
        const { client: sub } = await open(TCP_URL, { clientId: 'v5-sub' });
        const { client: pub } = await open(TCP_URL, { clientId: 'v5-pub' });
        await sub.subscribeAsync('v5/qos' + qos, { qos });
        const received = nextMessage(sub, 'v5/qos' + qos);
        await pub.publishAsync('v5/qos' + qos, 'hello', {
          qos,
          properties: { userProperties: { source: 'test', qos: String(qos) } }
        });
        const packet = await received;
        should(packet.payload.toString()).equal('hello');
        should(packet.qos).equal(qos);
        should(Object.assign({}, packet.properties.userProperties)).eql({ source: 'test', qos: String(qos) });
      });
    });

    it('should deliver a retained message with its properties on subscribe', async function () {
      await loadBroker(brokerFlow());
      const { client: pub } = await open(TCP_URL, { clientId: 'v5-retain-pub' });
      await pub.publishAsync('v5/retained', 'kept', {
        qos: 1,
        retain: true,
        properties: { contentType: 'text/plain', userProperties: { a: 'b' } }
      });
      const { client: sub } = await open(TCP_URL, { clientId: 'v5-retain-sub' });
      const received = nextMessage(sub, 'v5/retained');
      await sub.subscribeAsync('v5/retained', { qos: 1 });
      const packet = await received;
      should(packet.retain).be.true();
      should(packet.payload.toString()).equal('kept');
      should(packet.properties.contentType).equal('text/plain');
      should(Object.assign({}, packet.properties.userProperties)).eql({ a: 'b' });
    });

    it('should pass responseTopic and correlationData through unchanged', async function () {
      await loadBroker(brokerFlow());
      const { client: responder } = await open(TCP_URL, { clientId: 'v5-responder' });
      const { client: requester } = await open(TCP_URL, { clientId: 'v5-requester' });
      const correlationData = Buffer.from([0x00, 0x01, 0xfe, 0xff]);

      await responder.subscribeAsync('v5/request', { qos: 1 });
      await requester.subscribeAsync('v5/response', { qos: 1 });
      responder.on('message', function (topic, payload, packet) {
        if (topic !== 'v5/request') return;
        responder.publish(packet.properties.responseTopic, 'pong', {
          qos: 1,
          properties: { correlationData: packet.properties.correlationData }
        });
      });
      const response = nextMessage(requester, 'v5/response');
      await requester.publishAsync('v5/request', 'ping', {
        qos: 1,
        properties: { responseTopic: 'v5/response', correlationData }
      });
      const packet = await response;
      should(packet.payload.toString()).equal('pong');
      should(Buffer.compare(packet.properties.correlationData, correlationData)).equal(0);
    });
  });

  describe('mixed protocol versions', function () {
    it('should deliver from a v3.1.1 publisher to a v5 subscriber', async function () {
      await loadBroker(brokerFlow());
      const { client: sub } = await open(TCP_URL, { clientId: 'mixed-v5-sub' });
      const { client: pub } = await open(TCP_URL, { clientId: 'mixed-v4-pub', protocolVersion: 4 });
      await sub.subscribeAsync('mixed/a', { qos: 1 });
      const received = nextMessage(sub, 'mixed/a');
      await pub.publishAsync('mixed/a', 'from v4', { qos: 1 });
      const packet = await received;
      should(packet.payload.toString()).equal('from v4');
    });

    it('should deliver from a v5 publisher to a v3.1.1 subscriber', async function () {
      await loadBroker(brokerFlow());
      const { client: sub } = await open(TCP_URL, { clientId: 'mixed-v4-sub', protocolVersion: 4 });
      const { client: pub } = await open(TCP_URL, { clientId: 'mixed-v5-pub' });
      await sub.subscribeAsync('mixed/b', { qos: 1 });
      const received = nextMessage(sub, 'mixed/b');
      await pub.publishAsync('mixed/b', 'from v5', {
        qos: 1,
        properties: { userProperties: { dropped: 'for v4' } }
      });
      const packet = await received;
      should(packet.payload.toString()).equal('from v5');
      should(packet.properties).be.undefined();
    });
  });

  describe('last will', function () {
    async function willDelay (willDelayInterval) {
      const { n2 } = await loadBroker(brokerFlow());
      const { client: sub } = await open(TCP_URL, { clientId: 'will-sub' });
      await sub.subscribeAsync('v5/will', { qos: 1 });
      const will = {
        topic: 'v5/will',
        payload: Buffer.from('gone'),
        qos: 1,
        properties: { userProperties: { reason: 'test' } }
      };
      if (willDelayInterval) {
        will.properties.willDelayInterval = willDelayInterval;
      }
      const ready = nextOutput(n2, 'clientReady');
      const { client: dying } = await open(TCP_URL, {
        clientId: 'will-client',
        clean: false,
        // The will is published when the delay ends or the session ends,
        // whichever is first, so the session must outlive the delay.
        properties: { sessionExpiryInterval: 10 },
        will
      });
      await ready;
      const received = nextMessage(sub, 'v5/will');
      const start = Date.now();
      dying.stream.destroy(); // unexpected disconnect, no DISCONNECT packet
      const packet = await received;
      should(packet.payload.toString()).equal('gone');
      should(Object.assign({}, packet.properties.userProperties)).eql({ reason: 'test' });
      return Date.now() - start;
    }

    it('should publish the will immediately without Will Delay Interval', async function () {
      const elapsed = await willDelay(0);
      should(elapsed).be.below(1000);
    });

    it('should publish the will after the Will Delay Interval', async function () {
      const elapsed = await willDelay(1);
      should(elapsed).be.aboveOrEqual(900);
    });
  });

  describe('message expiry', function () {
    it('should forward the remaining message expiry interval', async function () {
      await loadBroker(brokerFlow());
      const { client: sub } = await open(TCP_URL, { clientId: 'exp-sub' });
      const { client: pub } = await open(TCP_URL, { clientId: 'exp-pub' });
      await sub.subscribeAsync('v5/expiry', { qos: 1 });
      const received = nextMessage(sub, 'v5/expiry');
      await pub.publishAsync('v5/expiry', 'soon gone', {
        qos: 1,
        properties: { messageExpiryInterval: 60 }
      });
      const packet = await received;
      should(packet.properties.messageExpiryInterval).be.within(59, 60);
    });

    it('should not deliver an expired retained message', async function () {
      await loadBroker(brokerFlow());
      const { client: pub } = await open(TCP_URL, { clientId: 'exp-retain-pub' });
      await pub.publishAsync('v5/expiry/retained', 'expires', {
        qos: 1,
        retain: true,
        properties: { messageExpiryInterval: 1 }
      });
      await pub.publishAsync('v5/expiry/kept', 'stays', { qos: 1, retain: true });
      await delay(2100);
      const { client: sub } = await open(TCP_URL, { clientId: 'exp-retain-sub' });
      const topics = [];
      sub.on('message', function (topic) { topics.push(topic); });
      const kept = nextMessage(sub, 'v5/expiry/kept');
      await sub.subscribeAsync('v5/expiry/#', { qos: 1 });
      await kept;
      await delay(200);
      should(topics).eql(['v5/expiry/kept']);
    });

    it('should drop an expired message from the offline queue', async function () {
      await loadBroker(brokerFlow());
      const options = {
        clientId: 'exp-offline',
        clean: false,
        properties: { sessionExpiryInterval: 60 }
      };
      const first = await open(TCP_URL, options);
      await first.client.subscribeAsync('v5/queue/#', { qos: 1 });
      await end(first.client);

      const { client: pub } = await open(TCP_URL, { clientId: 'exp-offline-pub' });
      await pub.publishAsync('v5/queue/short', 'expires', {
        qos: 1,
        properties: { messageExpiryInterval: 1 }
      });
      await pub.publishAsync('v5/queue/long', 'stays', {
        qos: 1,
        properties: { messageExpiryInterval: 60 }
      });
      await delay(2100);

      const client = mqtt.connect(TCP_URL, Object.assign({
        protocolVersion: 5,
        reconnectPeriod: 0,
        resubscribe: false
      }, options));
      clients.push(client);
      client.on('error', logClientError(client));
      const topics = [];
      client.on('message', function (topic) { topics.push(topic); });
      const long = nextMessage(client, 'v5/queue/long');
      const packet = await long;
      await delay(200);
      should(topics).eql(['v5/queue/long']);
      should(packet.properties.messageExpiryInterval).be.within(55, 58);
    });
  });

  // The following tests pin down what aedes 2.0.0-beta.1 does NOT offer, so
  // a later beta or a new node option that changes it is noticed (Task 4).
  describe('not supported in aedes 2.0.0-beta.1', function () {
    it('should not offer inbound topic aliases (topicAliasMaximum 0)', async function () {
      await loadBroker(brokerFlow());
      const { connack } = await open(TCP_URL, { clientId: 'alias-in' });
      should(connack.properties || {}).not.have.property('topicAliasMaximum');
    });

    it('should not use outbound topic aliases', async function () {
      await loadBroker(brokerFlow());
      const { client: sub } = await open(TCP_URL, {
        clientId: 'alias-out-sub',
        properties: { topicAliasMaximum: 10 }
      });
      const { client: pub } = await open(TCP_URL, { clientId: 'alias-out-pub' });
      await sub.subscribeAsync('v5/alias', { qos: 1 });
      const aliases = [];
      sub.on('packetreceive', function (packet) {
        if (packet.cmd === 'publish') {
          aliases.push(packet.properties && packet.properties.topicAlias);
        }
      });
      const second = new Promise(function (resolve) {
        let count = 0;
        sub.on('message', function () { if (++count === 2) resolve(); });
      });
      await pub.publishAsync('v5/alias', '1', { qos: 1 });
      await pub.publishAsync('v5/alias', '2', { qos: 1 });
      await second;
      should(aliases.filter(Boolean)).be.empty();
    });

    it('should reject shared subscriptions with reason code 0x9E', async function () {
      await loadBroker(brokerFlow());
      const { client, connack } = await open(TCP_URL, { clientId: 'shared' });
      should(connack.properties.sharedSubscriptionAvailable).be.false();
      const err = await client.subscribeAsync('$share/group/v5/shared', { qos: 1 })
        .then(function () { return null; }, function (e) { return e; });
      should(err).not.be.null();
      should(err.packet.granted).eql([0x9e]); // Shared Subscriptions not supported
    });

    it('should refuse topic filters past maxSubscriptions with reason code 0x97', async function () {
      await loadBroker(brokerFlow());
      const { client } = await open(TCP_URL, { clientId: 'v5-max-subs' });
      const topics = {};
      for (let i = 0; i < 1001; i++) {
        topics['v5/max/' + i] = { qos: 0 };
      }
      const err = await client.subscribeAsync(topics)
        .then(function () { return null; }, function (e) { return e; });
      should(err).not.be.null();
      const granted = err.packet.granted;
      should(granted).have.length(1001);
      should(granted.slice(0, 1000).every(function (g) { return g === 0; })).be.true();
      should(granted[1000]).equal(0x97); // Quota exceeded
    });
  });

  describe('session expiry', function () {
    it('should restore a session on reconnect within the expiry interval', async function () {
      await loadBroker(brokerFlow());
      const options = {
        clientId: 'v5-session',
        clean: false,
        properties: { sessionExpiryInterval: 60 }
      };
      const first = await open(TCP_URL, options);
      should(first.connack.sessionPresent).be.false();
      await first.client.subscribeAsync('v5/session', { qos: 1 });
      await end(first.client);

      const { client: pub } = await open(TCP_URL, { clientId: 'v5-session-pub' });
      await pub.publishAsync('v5/session', 'while offline', { qos: 1 });

      // Register the message listener before CONNACK: queued messages may
      // arrive right after it.
      const client = mqtt.connect(TCP_URL, Object.assign({
        protocolVersion: 5,
        reconnectPeriod: 0,
        resubscribe: false
      }, options));
      clients.push(client);
      client.on('error', logClientError(client));
      const received = nextMessage(client, 'v5/session');
      const connack = await new Promise(function (resolve) {
        client.once('connect', resolve);
      });
      should(connack.sessionPresent).be.true();
      const packet = await received;
      should(packet.payload.toString()).equal('while offline');
    });
  });
});

// Task 5: the file snapshot must honour MQTT 5 Message Expiry. aedes 2.x
// expires retained messages lazily, so expired ones can still be in the store.
describe('Aedes Broker MQTT 5 file persistence', function () {
  this.timeout(10000);
  let tmpDir;
  let clients;

  beforeEach(function (done) {
    clients = [];
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aedes-mqtt5-test-'));
    helper.init(require.resolve('node-red'), { userDir: tmpDir });
    helper.startServer(done);
  });
  afterEach(async function () {
    await Promise.all(clients.map(end));
    await helper.unload();
    await new Promise(function (resolve) { helper.stopServer(resolve); });
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  async function open (options) {
    const result = await connect(TCP_URL, options);
    clients.push(result.client);
    return result;
  }

  function snapshotPath () {
    return path.join(tmpDir, 'aedes-persist-n1.json');
  }

  // Stop the broker (writes the final snapshot) and return the snapshot.
  async function unloadAndReadSnapshot () {
    await Promise.all(clients.map(end));
    clients = [];
    await helper.unload();
    return JSON.parse(fs.readFileSync(snapshotPath(), 'utf8'));
  }

  it('should save messageExpiry of a retained message', async function () {
    await loadBroker(brokerFlow({ persist_to_file: true }));
    const { client: pub } = await open({ clientId: 'persist-pub' });
    const before = Date.now();
    await pub.publishAsync('v5/persist/expiring', 'expires later', {
      qos: 1,
      retain: true,
      properties: { messageExpiryInterval: 60 }
    });
    await pub.publishAsync('v5/persist/plain', 'no expiry', { qos: 1, retain: true });
    const snapshot = await unloadAndReadSnapshot();
    const expiring = snapshot.retained['v5/persist/expiring'];
    should(expiring.messageExpiry).be.within(before + 59000, Date.now() + 60000);
    should(snapshot.retained['v5/persist/plain']).not.have.property('messageExpiry');
  });

  it('should not save an expired retained message', async function () {
    await loadBroker(brokerFlow({ persist_to_file: true }));
    const { client: pub } = await open({ clientId: 'persist-pub' });
    await pub.publishAsync('v5/persist/expired', 'expires soon', {
      qos: 1,
      retain: true,
      properties: { messageExpiryInterval: 1 }
    });
    await pub.publishAsync('v5/persist/plain', 'no expiry', { qos: 1, retain: true });
    await delay(1100); // expired, but nobody subscribed: still in the store
    const snapshot = await unloadAndReadSnapshot();
    should(snapshot.retained).not.have.property('v5/persist/expired');
    should(snapshot.retained).have.property('v5/persist/plain');
  });

  it('should restore messageExpiry and skip expired messages', async function () {
    const now = Date.now();
    function entry (topic, text, messageExpiry) {
      const e = {
        topic,
        payload: Buffer.from(text).toString('base64'),
        qos: 1,
        retain: true,
        cmd: 'publish'
      };
      if (messageExpiry !== undefined) e.messageExpiry = messageExpiry;
      return e;
    }
    fs.writeFileSync(snapshotPath(), JSON.stringify({
      retained: {
        'v5/restore/expired': entry('v5/restore/expired', 'gone', now - 1000),
        'v5/restore/valid': entry('v5/restore/valid', 'valid', now + 60000),
        'v5/restore/legacy': entry('v5/restore/legacy', 'legacy') // old format
      }
    }), 'utf8');

    await loadBroker(brokerFlow({ persist_to_file: true }));
    const { client: sub } = await open({ clientId: 'restore-sub' });
    const packets = {};
    sub.on('message', function (topic, payload, packet) { packets[topic] = packet; });
    const valid = nextMessage(sub, 'v5/restore/valid');
    const legacy = nextMessage(sub, 'v5/restore/legacy');
    await sub.subscribeAsync('v5/restore/#', { qos: 1 });
    await Promise.all([valid, legacy]);
    await delay(200);

    should(Object.keys(packets).sort()).eql(['v5/restore/legacy', 'v5/restore/valid']);
    should(packets['v5/restore/valid'].properties.messageExpiryInterval).be.within(59, 60);
    should((packets['v5/restore/legacy'].properties || {}).messageExpiryInterval).be.undefined();
  });
});
