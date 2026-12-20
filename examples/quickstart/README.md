# Quick Start

Single compact YAML. The Eyes Engine component creates the four selects (Style, Color, Motion, Count) itself, so they appear in the web portal and Home Assistant without any `select:` block in the YAML.

## File

- `eyes.yaml`

## Before flashing

1. Place `web/eyes.html` next to the YAML (or adjust the `html:` path).
2. Set your Wi-Fi secrets (`wifi_ssid`, `wifi_password`, `fallback_password`).
3. Adjust board / pins if you are not using the default AZ-Delivery ESP32 DevKit V4 + GC9A01A.

## Default hardware

- Board: AZ-Delivery ESP32 DevKit V4
- Display: 240×240 GC9A01A (7-pin)
- Pins: SCL=GPIO18, SDA=GPIO23, CS=GPIO5, DC=GPIO16, RST=GPIO17
- Product link: https://amzn.eu/d/0gJjlP4u

## ⚠️ Electronics

Power the display from 3V3, common ground, double-check wiring.

After flashing open `http://<device-ip>/eyes` for the visual selector, or use the normal ESPHome web portal selects.
