/* eslint-env mocha */
/* eslint no-console: ["error", { allow: ["warn", "error"] }] */
/**
 * Tests for the broker limits of the "Limits" tab (docs/MQTT5-BETA-PLAN.md,
 * Task 12): max_subscriptions, max_packet_size, connect_timeout,
 * drain_timeout, and the warning for refused subscriptions.
 */
const helper = require('node-red-node-test-helper');
const aedesNode = require('../aedes.js');
const mqtt = require('mqtt');
const should = require('should');
const net = require('net');
const { logClientError } = require('./test-utils');

helper.init(require.resolve('node-red'));

const TCP_URL = 'mqtt://localhost:1883';

function brokerFlow (extra) {
  return [Object.assign({
    id: 'n1',
    type: 'aedes broker',
    mqtt_port: '1883',
    name: 'Aedes 1883',
    wires: [[], []]
  }, extra || {})];
}

function loadBroker (flow) {
  return new Promise(function (resolve, reject) {
    helper.load(aedesNode, flow, function () {
      const n1 = helper.getNode('n1');
      n1._initPromise.then(function () { resolve(n1); }, reject);
    });
  });
}

function connect (options) {
  return new Promise(function (resolve, reject) {
    const client = mqtt.connect(TCP_URL, Object.assign({ resubscribe: false, reconnectPeriod: -1 }, options));
    client.on('error', logClientError(client));
    client.once('connect', function (connack) { resolve({ client, connack }); });
    client.once('close', function () { reject(new Error('connection closed before CONNACK')); });
  });
}

function end (client) {
  return new Promise(function (resolve) {
    if (!client || client.disconnected) return resolve();
    client.end(function () { resolve(); });
  });
}

// node.warn messages (RED._ returns the key in the test helper)
function warnings (key) {
  return helper.log().args
    .map(function (args) { return args[0]; })
    .filter(function (entry) { return entry.level === helper.log().WARN && entry.msg === key; });
}

describe('Aedes Broker limits', function () {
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

  async function open (options) {
    const result = await connect(options);
    clients.push(result.client);
    return result;
  }

  describe('settings', function () {
    it('should use the defaults for a flow without limit fields', async function () {
      const n1 = await loadBroker(brokerFlow());
      should(n1._broker.maxSubscriptions).equal(1000);
      should(n1._broker.maximumPacketSize).equal(0);
      should(n1._broker.connectTimeout).equal(30000);
      should(n1._broker.opts.drainTimeout).equal(60000);
    });

    it('should use the defaults for empty limit fields', async function () {
      const n1 = await loadBroker(brokerFlow({
        max_subscriptions: '', max_packet_size: '', connect_timeout: '', drain_timeout: ''
      }));
      should(n1._broker.maxSubscriptions).equal(1000);
      should(n1._broker.maximumPacketSize).equal(0);
      should(n1._broker.connectTimeout).equal(30000);
      should(n1._broker.opts.drainTimeout).equal(60000);
      warnings('aedes-mqtt-broker.warn.invalid-limit').should.have.length(0);
    });

    it('should pass configured limits to aedes (timeouts in seconds)', async function () {
      const n1 = await loadBroker(brokerFlow({
        max_subscriptions: '5', max_packet_size: '2048', connect_timeout: '10', drain_timeout: '20'
      }));
      should(n1._broker.maxSubscriptions).equal(5);
      should(n1._broker.maximumPacketSize).equal(2048);
      should(n1._broker.connectTimeout).equal(10000);
      should(n1._broker.opts.drainTimeout).equal(20000);
    });

    it('should warn and use the defaults for invalid limit values', async function () {
      const n1 = await loadBroker(brokerFlow({
        max_subscriptions: 'abc', max_packet_size: '1.5', connect_timeout: '0', drain_timeout: '-1'
      }));
      should(n1._broker.maxSubscriptions).equal(1000);
      should(n1._broker.maximumPacketSize).equal(0);
      should(n1._broker.connectTimeout).equal(30000);
      should(n1._broker.opts.drainTimeout).equal(60000);
      warnings('aedes-mqtt-broker.warn.invalid-limit').should.have.length(4);
    });
  });

  describe('max_subscriptions', function () {
    it('should refuse filters past a configured limit and log a warning', async function () {
      const n1 = await loadBroker(brokerFlow({ max_subscriptions: '2' }));
      const warned = new Promise(function (resolve) {
        n1.on('call:warn', function (call) { resolve(call.args[0]); });
      });
      const { client } = await open({ clientId: 'limited' });
      const err = await client.subscribeAsync({ 'a/1': { qos: 0 }, 'a/2': { qos: 0 }, 'a/3': { qos: 0 } })
        .then(function () { return null; }, function (e) { return e; });
      should(err).not.be.null();
      should(err.packet.granted).eql([0, 0, 128]);
      should(await warned).equal('aedes-mqtt-broker.warn.subscribe-refused');
    });

    it('should not limit subscriptions with 0', async function () {
      const n1 = await loadBroker(brokerFlow({ max_subscriptions: '0' }));
      should(n1._broker.maxSubscriptions).equal(0);
      const { client } = await open({ clientId: 'unlimited' });
      const topics = {};
      for (let i = 0; i < 1001; i++) {
        topics['u/' + i] = { qos: 0 };
      }
      const granted = await client.subscribeAsync(topics);
      should(granted).have.length(1001);
      warnings('aedes-mqtt-broker.warn.subscribe-refused').should.have.length(0);
    });
  });

  describe('max_packet_size', function () {
    it('should advertise the limit to MQTT 5 clients', async function () {
      await loadBroker(brokerFlow({ max_packet_size: '2048' }));
      const { connack } = await open({ clientId: 'v5-size', protocolVersion: 5 });
      should(connack.properties.maximumPacketSize).equal(2048);
    });

    it('should disconnect a client that sends a larger packet', async function () {
      await loadBroker(brokerFlow({ max_packet_size: '2048' }));
      const { client } = await open({ clientId: 'big-sender' });
      const closed = new Promise(function (resolve) { client.once('close', resolve); });
      client.publish('big', Buffer.alloc(4096), { qos: 0 });
      await closed;
    });
  });

  describe('connect_timeout', function () {
    it('should close a connection that sends no CONNECT in time', async function () {
      await loadBroker(brokerFlow({ connect_timeout: '1' }));
      const start = Date.now();
      await new Promise(function (resolve, reject) {
        const socket = net.connect(1883, 'localhost');
        socket.on('error', function () {});
        socket.on('close', resolve);
        setTimeout(function () {
          socket.destroy();
          reject(new Error('connection not closed by the broker'));
        }, 5000);
      });
      should(Date.now() - start).be.within(900, 3000);
    });
  });
});
