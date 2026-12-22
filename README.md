# node-red-contrib-aedes
MQTT Broker for Node-RED based on [Aedes](https://github.com/moscajs/aedes).

You can use the MQTT protocol in Node-RED without an external MQTT broker like Mosquitto.

![Node.js CI](https://github.com/martin-doyle/node-red-contrib-aedes/workflows/Node.js%20CI/badge.svg)
[![js-semistandard-style](https://img.shields.io/badge/code%20style-semistandard-brightgreen.svg?style=flat-square)](https://github.com/standard/semistandard)
[![Codacy Badge](https://api.codacy.com/project/badge/Grade/898bf62b040a4d999b150487e9cc837b)](https://www.codacy.com/manual/martin-doyle/node-red-contrib-aedes?utm_source=github.com&amp;utm_medium=referral&amp;utm_content=martin-doyle/node-red-contrib-aedes&amp;utm_campaign=Badge_Grade)
<!--
[![Dependency Status](https://david-dm.org/martin-doyle/node-red-contrib-aedes.svg)](https://david-dm.org/martin-doyle/node-red-contrib-aedes)
[![devDependency Status](https://david-dm.org/martin-doyle/node-red-contrib-aedes/dev-status.svg)](https://david-dm.org/martin-doyle/node-red-contrib-aedes#info=devDependencies)
-->
[![Open Source Love](https://badges.frapsoft.com/os/mit/mit.svg?v=102)](https://github.com/ellerbrock/open-source-badge/)
[![NPM version](https://img.shields.io/npm/v/node-red-contrib-aedes.svg?style=flat)](https://www.npmjs.com/node-red-contrib-aedes)

## Background
This node was created because the original MQTT broker [node-red-contrib-mqtt-broker](https://github.com/zuhito/node-red-contrib-mqtt-broker) uses [mosca](https://github.com/moscajs/mosca) which is no longer maintained.
## Installation
You can install the node directly within the editor by using the [Palette Manager](https://nodered.org/docs/user-guide/editor/palette/manager).

To install the node from the command-line, you can use the following command from within your user data directory (by default, ```$HOME/.node-red```):
```sh
npm install node-red-contrib-aedes
```
## Flows
Just put this node on Node-RED and hit the deploy button. The MQTT Broker will run on your Node-RED instance.
![flows](./flows.png)

## Features
- Standard TCP Support
- WebSocket Support via port or path
- SSL / TLS
- Message Persistence (In-memory or MongoDB)
- File-based snapshot persistence
- Configurable limits (tab *Limits*): distinct topic filters per client (default 1000; filters beyond the limit are refused with SUBACK return code 128, MQTT 5: `0x97`, and logged as a warning), maximum packet size, connect timeout and drain timeout

For more information see [Aedes](https://github.com/moscajs/aedes/blob/master/README.md#features).

## MQTT 5 (beta)
> [!NOTE]
> This is a **beta** of version 2.0. It is published on npm under the `beta`
> tag; the default install (`latest`) stays on version 1.x.

This version is based on **aedes 2.2**, accepts MQTT 3.1, 3.1.1 and 5.0
clients over TCP, TLS and WebSocket and requires **Node.js 22.19 or later**.
It is meant for users who need MQTT 5 now, e.g. for Home Assistant or evcc
([issue #97](https://github.com/martin-doyle/node-red-contrib-aedes/issues/97)).
MQTT 5 support in aedes is partial and may still change in minor aedes
releases; MQTT 3.1 / 3.1.1 clients are not affected.

### Install
From your Node-RED user directory (by default `$HOME/.node-red`), then restart Node-RED:
```sh
npm install node-red-contrib-aedes@beta
```
The Node-RED Palette Manager only offers the stable version.

Back to the stable version:
```sh
npm install node-red-contrib-aedes@latest
```

### Supported (tested)
- Connect over TCP, TLS and WebSocket; authentication (wrong credentials:
  reason code `0x87` Not authorized)
- Publish / subscribe with QoS 0, 1, 2 and user properties
- Retained messages with properties (in memory)
- Request / response (`responseTopic`, `correlationData`)
- Mixed MQTT 3.1.1 and 5.0 clients
- Last will, with and without Will Delay Interval
- Session expiry
- Message expiry (live, offline queue, retained)

### Not supported
- Shared subscriptions (`$share/...`): rejected with reason code `0x9E`
- Topic aliases
- Enhanced authentication (AUTH packet)
- Flow control towards clients (the client's Receive Maximum is not enforced on delivery)
- Multiple subscription identifiers when one message matches several subscriptions

### Known limitations
- File persistence keeps only the message expiry of retained messages; other
  MQTT 5 properties (content type, user properties, response topic,
  correlation data) are lost on restart.
- Session expiry and will delay timers are held in memory: they do not
  survive a restart of Node-RED.
- MongoDB persistence is untested with MQTT 5. The MQTT 5 subscription
  identifier is not stored by `aedes-persistence-mongodb` and is lost when a
  persistent session reconnects.
- MQTT 3.1 / 3.1.1 clients that connect with an empty client id and
  `clean: false` are now rejected (return code 2), as the specification
  requires. Clients based on MQTT.js cannot send such a request anyway.

The full status of MQTT 5 in aedes is tracked in
[aedes #821](https://github.com/moscajs/aedes/issues/821).
Please report problems and results in
[issue #97](https://github.com/martin-doyle/node-red-contrib-aedes/issues/97).

## Server without public IP or behind firewall
If your server is behind a firewall or you cannot open any ports other than the standard http/https ports, the MQTT broker node can be accessible by public clients through a WebSocket path.

When your Node-RED server address is `https://yourserver/`, you can set the WebSocket to bind to, e.g., `"/ws/mqtt"` path, to have `wss://yourserver/ws/mqtt` WebSocket at port `443`.

You can also bind the WebSocket to the root `"/"` path and having `wss://yourserver/` WebSocket listening at port `443` (or `ws://yourserver/` at port `80`).
 
## Version Compatibility

Version 1.x is based on **Aedes version 1.3** and requires **Node.js >= 20** and **Node-RED >= 3.0**. The MQTT 5 beta 2.0.0-beta is based on **Aedes version 2.2** (see above) and requires **Node.js >= 22.19**.

**Version 0.15.x is deprecated.** It was based on Aedes 0.51 and is no longer maintained. It has the same requirements as the current version (Node.js >= 20, Node-RED >= 3.0), so please upgrade to the latest 1.x release:
```sh
npm install node-red-contrib-aedes@latest
```

If you are running an older Node.js version (e.g. on locked-down or legacy hardware), you can use the legacy version **0.11.5** of this package. It is kept for these systems but no longer receives fixes: it is based on Aedes 0.49, which has known security vulnerabilities that are fixed only in newer Aedes versions. **Use the legacy version only in trusted networks** and do not expose the broker to the internet or to untrusted clients.

To install the legacy version using the `legacy` dist-tag:
```sh
npm install node-red-contrib-aedes@legacy
```
The older `version-11` dist-tag points to the same version and keeps working.

For more details, see [issue #85](https://github.com/martin-doyle/node-red-contrib-aedes/issues/85).

## License

 Licensed under [MIT](./LICENSE).
