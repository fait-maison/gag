// The roadmap: phases, lessons, kit parts and the shopping list. The server only stores which
// lesson and part IDs are checked, so wording can change freely; keep the IDs stable.

export const START = "2026-12-21"; // Monday of week 1
export const TOTAL_WEEKS = 15;
export const WEEKLY_GOAL_HOURS = 3;

export const PHASES = [
  {
    id: 1,
    title: "DC basics, again",
    weeks: [1, 3],
    hours: 9,
    summary:
      "Ohm's law with voltage drops, Kirchhoff, dividers, power ratings, pull-ups and the ADC.",
    kit: ["LEDs", "RGB LED", "Resistors", "Buttons", "Potentiometer", "Photoresistor"],
    lessons: [
      { id: "p1-ohm", title: "Ohm's law and voltage drops: LED + resistor (forward voltage, safe current)" },
      { id: "p1-kirchhoff", title: "Series vs parallel, Kirchhoff's laws: two LEDs both ways" },
      { id: "p1-power", title: "Power: P = U·I, resistor wattage ratings" },
      { id: "p1-button", title: "Digital input: button, pull-up / pull-down, floating pins" },
      { id: "p1-divider", title: "Voltage divider with a potentiometer + analogRead (10-bit ADC)" },
      { id: "p1-ldr", title: "Photoresistor as a variable divider: the sensor pattern" },
      { id: "p1-measure", title: "Calculate → measure → compare with the multimeter" },
    ],
  },
  {
    id: 2,
    title: "Schematics, datasheets, PWM",
    weeks: [4, 5],
    hours: 6,
    summary:
      "Read schematic symbols and datasheets, PWM with analogWrite, non-blocking code with millis().",
    kit: ["RGB LED", "Active buzzer", "Passive buzzer", "LCD1602"],
    lessons: [
      { id: "p2-schematic", title: "Schematic symbols: redraw a kit lesson as a proper schematic" },
      { id: "p2-datasheet", title: "Find the pin current limits in the ATmega2560 datasheet" },
      { id: "p2-pwm", title: "PWM: duty cycle, analogWrite, fading LED" },
      { id: "p2-rgb", title: "RGB colour mixing with three PWM channels" },
      { id: "p2-millis", title: "Non-blocking timing with millis(): a small state machine" },
      { id: "p2-buzzer", title: "Active vs passive buzzer: tone() and frequencies" },
      { id: "p2-lcd", title: "LCD1602: wiring, contrast pot, printing values" },
    ],
  },
  {
    id: 3,
    title: "Switching loads",
    weeks: [6, 8],
    hours: 9,
    summary:
      "Diodes, transistors and MOSFETs as switches, flyback, relays, separate supplies, capacitors.",
    kit: ["DC motor + fan", "NPN transistors", "Diodes", "Relay", "Power supply module", "L293D", "Capacitors"],
    lessons: [
      { id: "p3-diode", title: "Diodes: forward drop, one-way behaviour" },
      { id: "p3-bjt", title: "NPN transistor as a switch: base resistor calculation" },
      { id: "p3-motor", title: "DC motor through a transistor + flyback diode, PWM speed" },
      { id: "p3-mosfet", title: "MOSFETs: logic-level gates, why they suit pumps" },
      { id: "p3-relay", title: "Relay module: isolation, when a relay makes sense" },
      { id: "p3-supply", title: "Separate supply for the motor, common ground" },
      { id: "p3-caps", title: "Capacitors: decoupling, bulk capacitors, motor noise" },
      { id: "p3-l293d", title: "L293D and the H-bridge idea (optional)" },
    ],
  },
  {
    id: 4,
    title: "Sensors and I2C",
    weeks: [9, 10],
    hours: 6,
    summary: "Sensor calibration, avoiding corrosion, the I2C bus, keeping time with an RTC.",
    kit: ["Water level sensor", "DHT11", "RTC module", "LCD1602"],
    lessons: [
      { id: "p4-waterlevel", title: "Water level sensor as tank gauge, powered only while reading" },
      { id: "p4-moisture", title: "Capacitive soil moisture sensor: calibrate dry / wet" },
      { id: "p4-dht", title: "DHT11 temperature and humidity" },
      { id: "p4-i2c", title: "I2C basics: addresses, pull-ups, scanning the bus" },
      { id: "p4-rtc", title: "RTC module: time that survives a reset" },
      { id: "p4-dashboard", title: "Tank level + soil moisture on the LCD" },
    ],
  },
  {
    id: 5,
    title: "Indoor prototype",
    weeks: [11, 12],
    hours: 6,
    summary: "The whole system on the desk: state machine, pump driver and fail-safes.",
    kit: ["Everything so far", "Pump", "MOSFET", "12 V supply"],
    lessons: [
      { id: "p5-design", title: "Draw the full schematic and the state machine" },
      { id: "p5-pump", title: "Pump driven by a logic-level MOSFET from the 12 V supply" },
      { id: "p5-logic", title: "Watering logic: threshold, pump burst, soak wait" },
      { id: "p5-failsafe", title: "Fail-safes: empty-tank lockout, max run time, daily cap" },
      { id: "p5-test", title: "One pot watered automatically for a full week" },
    ],
  },
  {
    id: 6,
    title: "Balcony build",
    weeks: [13, 15],
    hours: 9,
    summary: "From breadboard to something that lives outside: solder, enclose, plumb, go live.",
    kit: ["Soldering iron", "Perfboard", "Enclosure", "Tank + tubing"],
    lessons: [
      { id: "p6-solder", title: "Learn to solder on a practice board" },
      { id: "p6-perfboard", title: "Move the circuit to perfboard + screw terminals" },
      { id: "p6-enclosure", title: "Weatherproof enclosure, cable glands, drip loops" },
      { id: "p6-power", title: "Outdoor power plan" },
      { id: "p6-plumbing", title: "Tank, tubing, drip emitters, float switch" },
      { id: "p6-esp32", title: "ESP32 + Wi-Fi logging (optional)" },
      { id: "p6-live", title: "Running on the balcony 🌱" },
    ],
  },
];

export const SHOPPING = [
  { id: "multimeter", name: "Multimeter (auto-ranging)", when: "Now", price: 20, note: "Needed from phase 1" },
  { id: "moisture", name: "Capacitive soil moisture sensors v1.2 ×3", when: "Week 8", price: 8, note: "Not the resistive fork kind: it corrodes" },
  { id: "pump", name: "12 V pump (submersible or peristaltic)", when: "Week 8", price: 12 },
  { id: "mosfet", name: "Logic-level MOSFETs (IRLZ44N) + diodes (1N5819)", when: "Week 8", price: 6 },
  { id: "psu", name: "12 V 2 A power supply + barrel jack adapter", when: "Week 8", price: 12, note: "Also powers the Mega through its jack" },
  { id: "tubing", name: "4/7 mm tubing + drip emitters", when: "Week 8", price: 10 },
  { id: "float", name: "Float switch for the tank", when: "Week 8", price: 5 },
  { id: "soldering", name: "Soldering iron kit + solder", when: "Week 12", price: 30 },
  { id: "perfboard", name: "Perfboard + screw terminals", when: "Week 12", price: 10 },
  { id: "enclosure", name: "IP65 enclosure + cable glands", when: "Week 12", price: 15 },
  { id: "tank", name: "Water tank with lid (10–20 L)", when: "Week 12", price: 15 },
  { id: "esp32", name: "ESP32 dev board (optional)", when: "Optional", price: 8 },
];
