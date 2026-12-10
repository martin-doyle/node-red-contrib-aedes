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
- Limit of 1000 distinct topic filters per client: filters beyond the limit are refused (SUBACK return code 128)

For more information see [Aedes](https://github.com/moscajs/aedes/blob/master/README.md#features).

## MQTT 5 (beta)
> [!WARNING]
> This is a **pre-release** for testing, available on GitHub only, not on npm.
> It uses **aedes 2.0.0-beta.1**, which does not contain the security fixes of
> aedes 1.1.3 and 1.2.0. In particular GHSA-52qw-whmv-87c5 (unauthenticated
> remote denial of service) is not fixed, nor are GHSA-5jvp-3p2v-5qgf and
> GHSA-p8r9-qf8w-p73r. **Do not expose this broker to untrusted networks.**
> `npm audit` does not warn about it.

This version accepts MQTT 3.1, 3.1.1 and 5.0 clients over TCP, TLS and
WebSocket and requires **Node.js 22.19 or later**. It is meant for users who
need MQTT 5 now, e.g. for Home Assistant or evcc
([issue #97](https://github.com/martin-doyle/node-red-contrib-aedes/issues/97)).

### Install
From your Node-RED user directory (by default `$HOME/.node-red`), then restart Node-RED:
```sh
npm install --allow-git=root github:martin-doyle/node-red-contrib-aedes#v2.0.0-beta.0
```
npm 12 and later only install from GitHub with `--allow-git=root`; older npm
versions ignore the option. Installing from GitHub needs `git` on the target
system. Alternatively, download the tarball attached to the
[GitHub release](https://github.com/martin-doyle/node-red-contrib-aedes/releases/tag/v2.0.0-beta.0)
and install it with `npm install ./node-red-contrib-aedes-2.0.0-beta.0.tgz`.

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

### Known limitations
- File persistence keeps only the message expiry of retained messages; other
  MQTT 5 properties (content type, user properties, response topic,
  correlation data) are lost on restart.
- MongoDB persistence is untested with MQTT 5. The MQTT 5 subscription
  identifier is not stored by `aedes-persistence-mongodb` and is lost when a
  persistent session reconnects.
- Inherited from aedes 2.0.0-beta.1: Reason String not sent on all
  acknowledgements ([aedes #823](https://github.com/moscajs/aedes/issues/823)),
  message expiry is held in memory only and not stored by the persistence
  packages ([aedes #839](https://github.com/moscajs/aedes/issues/839)), not
  cluster-safe ([aedes #841](https://github.com/moscajs/aedes/issues/841)).
- MQTT 3.1 / 3.1.1 clients that connect with an empty client id and
  `clean: false` are now rejected (return code 2), as the specification
  requires. Clients based on MQTT.js cannot send such a request anyway.

Please report problems and results in
[issue #97](https://github.com/martin-doyle/node-red-contrib-aedes/issues/97).

## Server without public IP or behind firewall
If your server is behind a firewall or you cannot open any ports other than the standard http/https ports, the MQTT broker node can be accessible by public clients through a WebSocket path.

When your Node-RED server address is `https://yourserver/`, you can set the WebSocket to bind to, e.g., `"/ws/mqtt"` path, to have `wss://yourserver/ws/mqtt` WebSocket at port `443`.

You can also bind the WebSocket to the root `"/"` path and having `wss://yourserver/` WebSocket listening at port `443` (or `ws://yourserver/` at port `80`).
 
## Version Compatibility

Version 1.x is based on **Aedes version 1.3** and requires **Node.js >= 20** and **Node-RED >= 3.0**. The MQTT 5 pre-release 2.0.0-beta is based on aedes 2.0.0-beta.1 (see above) and requires **Node.js >= 22.19**.

**Version 0.15.x is deprecated.** It was based on Aedes 0.51 and is no longer maintained. It has the same requirements as the current version (Node.js >= 20, Node-RED >= 3.0), so please upgrade to the latest 1.x release:
```sh
npm install node-red-contrib-aedes@latest
```

If you are running an older Node.js version (e.g. on locked-down or legacy hardware), you can use version **0.11.x** of this package. It is kept for these systems but no longer receives fixes: it is based on Aedes 0.49, which has known security vulnerabilities that are fixed only in newer Aedes versions. **Use version 0.11.x only in trusted networks** and do not expose the broker to the internet or to untrusted clients.

To install the compatible version using the `version-11` dist-tag:
```sh
npm install node-red-contrib-aedes@version-11
```

For more details, see [issue #85](https://github.com/martin-doyle/node-red-contrib-aedes/issues/85).

## License

 Licensed under [MIT](./LICENSE).
