# Reference hardware: AZ-Delivery ESP32 DevKit V4 + GC9A01A

This is the tested hardware the builder and the examples use by default.

- **Board:** AZ-Delivery ESP32 DevKit V4 (`board: az-delivery-devkit-v4`), Arduino framework
- **Display:** 1.28" 240×240 round GC9A01A TFT, 7-pin module (RST, CS, DC, SDA, SCL, GND, VCC)
- **Example display listing:** https://amzn.eu/d/0gJjlP4u

## Wiring

| Display pin | ESP32 GPIO | Two displays |
|---|---|---|
| SCL (SCK) | GPIO18 | shared |
| SDA (MOSI) | GPIO23 | shared |
| DC | GPIO16 | shared |
| RST | GPIO17 | shared |
| CS | GPIO5 | left display |
| CS | GPIO15 | right display |
| GND | GND | shared |
| VCC | 3V3 | shared |

## Display settings that work

```yaml
platform: mipi_spi
model: GC9A01A
invert_colors: true
color_order: bgr
data_rate: 20MHz
spi_mode: MODE3
```

## Configs

- One display, one eye: [`../quickstart/eyes.yaml`](../quickstart/eyes.yaml)
- One display, a whole face: [`../face-gc9a01/eyes_face.yaml`](../face-gc9a01/eyes_face.yaml)
- Two displays: [`../dual-gc9a01/eyes_dual.yaml`](../dual-gc9a01/eyes_dual.yaml)

With two displays only the first one has `reset_pin`, because both panels share the reset line and are reset once at boot. The shared DC pin uses `allow_other_uses: true`.

## ⚠️ Safety

- Power the display from the ESP32 **3V3** pin (or a regulated 3.3 V supply). Only use 5 V if you've confirmed your module accepts it.
- Always connect GND between the ESP32 and the displays.
- Check the 3V3 regulator load before adding more devices. If anything gets hot, unplug it and investigate.
- Double-check the wiring before powering on. Wrong CS/DC/RST wiring leaves the display blank.
- This is a hobby project. Use it at your own risk.
