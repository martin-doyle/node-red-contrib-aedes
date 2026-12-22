# node-red-contrib-aedes Changelog

## Dec 22, 2026, Version 2.0.0-beta.3 (beta, npm tag `beta`)
### Notable changes
- Update aedes to version 2.2 (security and robustness fixes: inbound QoS 2
  limit per session across reconnects, last will handling, client takeover)
- Update ws to version 8.23 (security fix GHSA-37g9-w4hg-h9qr)

## Dec 11, 2026, Version 2.0.0-beta.2 (beta, npm tag `beta`)
### Notable changes
- New editor tab *Limits*: maximum subscriptions per client (default 1000,
  0 = unlimited), maximum packet size, connect timeout and drain timeout.
  Existing flows keep their current behaviour
- Refused subscriptions (for example past the subscription limit or `$share`
  filters) are logged as warnings with client ID and reason code

## Dec 10, 2026, Version 2.0.0-beta.1 (beta, npm tag `beta`)
### Notable changes
- Breaking: requires Node.js 22.19 or later
- MQTT 5 support (beta): update aedes to version 2.1, which contains all
  known security fixes (2.0.0-beta.0 used the deprecated aedes 2.0.0-beta.1)
- Includes the changes of version 1.4.2; the limit of 1000 topic filters per
  client answers MQTT 5 clients with reason code 0x97
- Published on npm under the `beta` tag: `npm install node-red-contrib-aedes@beta`

## Dec 10, 2026, Version 1.4.2
### Notable changes
- Update aedes to version 1.3 (security fixes GHSA-7rcr-g932-x8pv, GHSA-mc7q-4fqm-xcc7, GHSA-c2x5-2w4r-hm72)
- Limit each client to 1000 distinct topic filters; filters beyond the limit are refused (SUBACK return code 128)
- Version 0.15.x is deprecated: please upgrade to 1.x (same requirements)
- Version 0.11.x is kept for older Node.js versions without further fixes: use it only in trusted networks

## Dec 06, 2026, Version 2.0.0-beta.0 (pre-release, GitHub only)
### Notable changes
- Breaking: requires Node.js 22.19 or later
- MQTT 5 support (beta): update aedes to version 2.0.0-beta.1
- File snapshot keeps the message expiry of MQTT 5 retained messages and
  drops expired ones
- Not published to npm. aedes 2.0.0-beta.1 lacks the security fixes of
  aedes 1.1.3 and 1.2.0 (GHSA-52qw-whmv-87c5, GHSA-5jvp-3p2v-5qgf,
  GHSA-p8r9-qf8w-p73r): do not expose it to untrusted networks

## Dec 06, 2026, Version 1.4.1
### Notable changes
- Fix: broker errors (e.g. persistence failures) no longer crash Node-RED
- Fix: WebSocket clients can connect again on Node.js 26
- CI: test on Node.js 26
- Corrected the file persistence tip and described file persistence in the help text

## Oct 04, 2026, Version 1.4.0
### Notable changes
- Update aedes to version 1.2

## Aug 16, 2026, Version 1.3.0
### Notable changes
- Update aedes to version 1.1
- Update Node-RED to version 5

## Feb 19, 2026, Version 1.2.0
### Notable changes
- Added file-based snapshot persistence with automatic recovery on Node-RED restart

## Feb 15, 2026, Version 1.1.0
### Notable changes
- Improved help documentation
- Improved UI
- Added German locale (de)

## Feb 14, 2026, Version 1.0.0
### Notable changes
- Update aedes to version 1.0.0

## Jul 22, 2025, Version 0.15.0
### Notable changes
- TLS configuration with local filess

## Jul 02, 2025, Version 0.14.0
### Breaking changes
- Dependencies require NodeJS 20
- Requires NodeR-RED 3 and up
- Update aedes to version 0.51.3
- Update edes-persistence-mongodb to version 9.3.0

## Jul 29, 2024, Version 0.13.2
### Notable changes
- New tests with NodeJS 22

## Jun 21, 2024, Version 0.13.1
### Notable changes
- Update aedes to version 0.51.2

## Feb 16, 2024, Version 0.13.0
### Notable changes
- Update aedes to version 0.51.0

## Dec 23, 2023, Version 0.12.0
### Notable changes
- Update aedes to version 0.50.1

## Mar 13, 2023, Version 0.11.1
### Notable changes
- LevelDB removed, crashes on certain systems

## Mar 13, 2023, Version 0.11.0
### Notable changes
- Add LevelDB persistence

## Mar 03, 2023, Version 0.10.0
### Notable changes
- Update aedes to version 0.49.0


## Dec 27, 2022, Version 0.9.1
### Notable changes
- Update aedes to version 0.48.1
- Update aedes-persistence-mongodb to version 9.1.1

## Oct 23, 2022, Version 0.9
### Notable changes
- Update aedes to version 0.48
- Update node-red-node-test-helper to version 0.3.0

## Jun 03, 2022, Version 0.8.2
### Notable changes
- Fix Scorecard Warnings

## May 29, 2022, Version 0.8.1
### Notable changes
- Fix issue with incomplete credentials

## May 22, 2022, Version 0.8
### Notable changes
- Update aedes to version 0.47

## Feb 18, 2022, Version 0.7
### Notable changes
- Fix Close Time Out Issue
## Oct 17, 2021, Version 0.6
### Notable changes
- Add output node for publish events

## Apr 23, 2021, Version 0.5.2
### Notable changes
- Update aedes to version 0.46

## Mar 08, 2021, Version 0.5.1
### Notable changes
- Update aedes to version 0.45

## Feb 25, 2021, Version 0.5.0
### Notable changes
- Add mqtt over websocket path (Thanks Ori Novanda)

## Feb, 21, 2021, Version 0.4.2
### Notable changes
- Update aedes to version 0.44.2
- Dependency badge from David-DM added again

## Dec, 22, 2020, Version 0.4.1
### Notable changes
- Dependency badge from David-DM removed
- Dependabot added

## Oct, 29, 2020, Version 0.4.0
### Notable changes
- Update Aedes to version 0.44

## Oct, 13, 2020, Version 0.3.7
### Notable changes
- Update Aedes to version 0.43

## May, 16, 2020, Version 0.3.6
### Notable changes
- Update Aedes to version 0.42

## April, 07, 2020, Version 0.3.5
### Notable changes
- Update Aedes to version 0.41

## March 26, 2020, Version 0.3.4

### Fixes
- Certificate loading (Reported in issue #17)

## March 26, 2020, Version 0.3.3

### Fixes
- Typing error on aedes.html (Reported in issue #17)

## March 22, 2020, Version 0.3.2

### Notable changes
- Update aedes-persistence-mongodb to version 8

## March 10, 2020, Version 0.3.1

### Notable changes
- Add secure WSS connection

## Feb 25, 2020, Version 0.3.0
### Notable changes
- Add secure SSL / TLS connection
### Fixes
- Reformat code to [semistandard](https://github.com/standard/semistandard)
- Prepare internationaization (only en-US implemented so far)
- Rearrange property windows to allow more features 

## Feb 20, 2020, Version 0.2.0

### Notable changes
- Add status to node
 
### Fixes
- Move username and password to credentials

## Feb 17, 2020, Version 0.1.1

### Fixes

- Fix another "port already in use" error

## Feb 16, 2020, Version 0.1.0

### Notable changes
- Add authentication
- Add mqtt over websocket

### Fixes

- Fix "port already in use" errors
 
### Commits
- [[`Version 0.1.0`](https://github.com/martin-doyle/node-red-contrib-aedes/commit/9a0f2390674de155c5f48de4ad2415448417d1b9)] - Version 0.1.0
- [[`Add mqtt over websocket`](https://github.com/martin-doyle/node-red-contrib-aedes/commit/9a0f2390674de155c5f48de4ad2415448417d1b9)] - Add mqtt over websocket
- [[`Add authentication`](https://github.com/martin-doyle/node-red-contrib-aedes/commit/0005fc587cd8082b2055162b056055314ac694bc)] - Add authentication

## Feb 15, 2020, Initial commit

### Notable changes
- Initial commit
 
### Commits
- [[`Initial commit`](https://github.com/martin-doyle/node-red-contrib-aedes/commit/3b10df634bba92665d486ef83933eafc8d57f9dc)] - Initial commit
