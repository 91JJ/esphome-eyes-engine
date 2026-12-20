# Working Example: AZ-Delivery ESP32 DevKit V4 + GC9A01A Round Display

**Status:** Fully working reference configuration (YAML + lambda drawing).
This is the current production setup for the original hardware. It is kept as a complete, tested example while the custom C++ Eyes Engine component is developed.

## Hardware

- **Board:** AZ-Delivery ESP32 DevKit V4 (or compatible ESP32 DevKit)
- **Display:** 1.28" 240×240 round GC9A01A TFT (7-pin module: RST, CS, DC, SDA, SCL, GND, VCC)
- **Example product link (display):** https://amzn.eu/d/0gJjlP4u

### Wiring (tested)

| Display Pin | ESP32 GPIO |
|-------------|------------|
| SCL (SCK)   | GPIO18     |
| SDA (MOSI)  | GPIO23     |
| CS          | GPIO5      |
| DC          | GPIO16     |
| RST         | GPIO17     |
| GND         | GND        |
| VCC         | 3V3        |

**Important display settings that work:**
- `platform: mipi_spi`
- `model: GC9A01A`
- `spi_mode: MODE3`
- `invert_colors: true`
- `color_order: bgr`
- `data_rate: 20MHz`

## Files in this example

- `eyes.yaml` – full working configuration with ~60 eye styles, colour select, motion, single/dual, custom web page
- `eyes_index.html` – visual selector page served at `/eyes`

## Quick start

1. Copy `eyes.yaml` into your ESPHome config.
2. Update Wi-Fi secrets and static IP if needed.
3. Flash.
4. Open `http://<device-ip>/eyes` for the visual selector, or use the default ESPHome portal.

## ⚠️ Electronics Safety Warnings

- **Power:** The 7-pin GC9A01A modules have the backlight hard-wired. Power the display from the ESP32 **3V3** pin (or a regulated 3.3 V supply). Do not connect VCC to 5 V unless you have confirmed the specific module is 5 V tolerant.
- **Common ground:** Always connect GND between the ESP32 and the display.
- **Current:** Do not power multiple high-current devices from the ESP32’s 3V3 regulator without checking the load. If the display or board gets hot, stop and investigate.
- **Wiring:** Double-check pin connections before powering on. Incorrect CS/DC/RST wiring can leave the display blank or in an undefined state.
- **Static and handling:** Handle bare modules with care. Avoid shorting pins.
- **This is a hobby project.** Use at your own risk. The authors are not responsible for damaged hardware.

## Notes

- This example still uses YAML + lambda drawing. It is intentionally preserved so nothing is lost.
- The new Eyes Engine custom component will eventually replace the drawing logic while keeping the same selects and web interface style.
- Dual-eye support in this YAML is software-level (single physical display). Physical dual displays will be added as a separate example later.
