# Metric node and the readings box

A Metric node is a cube or a bar that shows one live reading from the device you are using. It is the first slice of OmniMonitor. Nothing leaves your device and only the node's settings are saved, never the readings.

- **Make one:** press N and choose Metric, use the Create ribbon, or `Omni Metric create id(speed) metric(fps) shape(bar) size(3)`.
- **Readings:** fps, frameMs (frame time), heapMB (JS memory), nodes, drawCalls, triangles, battery, netDown (network speed), cores, deviceMemory.
- **Colour:** green is fine, amber is a warning, red is bad, blue is just information (cores, memory). Grey means the device cannot give that reading.
- **Not available:** some readings are missing on some devices (JS memory is Chrome only; battery and network speed are not in every browser, and iPhone Safari gives neither). Those say "not available". They are never guessed.
- **Shape:** a cube grows evenly; a bar grows up from its base. `Omni Metric set id(speed) shape(cube) size(2) min(0) max(60) smooth(0.3)` (smooth 0 follows at once, higher is calmer).
- **Look now:** `Omni Monitor read` lists every reading; `Omni Monitor read metric(fps)` gives one. `Omni Metric list` shows your Metric nodes.
- **Readings box:** `Omni Monitor hud on` (or `off`) shows a small box with the readings of your Metric nodes, or the main five if you have none. The Inspector has the same switch.

Not built yet: readings from outside the device (venues, sensors, other devices), alerts, charts of the history, and component rooms. The history is kept in memory only (the last 60 seconds, one sample every half second).
