// The roadmap: phases, lessons, kit parts and the shopping list. The server only stores which
// lesson and part IDs are checked, so wording can change freely; keep the IDs stable.

export const START = "2026-12-21"; // Monday of week 1
export const TOTAL_WEEKS = 15;
export const WEEKLY_GOAL_HOURS = 3;


// Resources. Every video was checked through YouTube's oEmbed endpoint (title + channel).
const yt = (id, by, title) => ({ kind: "video", by, title, url: `https://www.youtube.com/watch?v=${id}` });
// Falstad CircuitJS: opens one of its built-in example circuits, with animated current flow.
const sim = (file, title) => ({
  kind: "sim",
  by: "Falstad",
  title,
  url: `https://www.falstad.com/circuit/circuitjs.html?startCircuit=${file}`,
});
const wokwi = (title) => ({ kind: "sim", by: "Wokwi", title, url: "https://wokwi.com/projects/new/arduino-mega" });
const PM = "Paul McWhorter";
const GS = "GreatScott!";
const EM = "Engineering Mindset";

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
      { id: "p1-ohm", title: "Ohm's law and voltage drops: LED + resistor (forward voltage, safe current)", res: [yt("BR0t3oPiWfA", PM, "Ohm's law and simple circuit design"), yt("9uHZB7-T_XA", PM, "How LEDs work"), yt("Qlayua3yjuE", GS, "LEDs and current-limiting resistors"), sim("ohms.txt", "Ohm's law")] },
      { id: "p1-kirchhoff", title: "Series vs parallel, Kirchhoff's laws: two LEDs both ways", res: [yt("5uyJezQNSHw", EM, "DC parallel circuits explained"), sim("resistors.txt", "Resistors in series and parallel")] },
      { id: "p1-power", title: "Power: P = U·I, resistor wattage ratings", res: [yt("7w5I-KbJ1Sg", GS, "Resistors (values, tolerance, power)")] },
      { id: "p1-button", title: "Digital input: button, pull-up / pull-down, floating pins", res: [yt("AgQW81zzR18", PM, "Pushbuttons, pull-up and pull-down resistors"), yt("y_QIEyC-uUk", "Adafruit", "Pull-up resistor"), wokwi("Try it on a virtual Mega")] },
      { id: "p1-divider", title: "Voltage divider with a potentiometer + analogRead (10-bit ADC)", res: [yt("XxLKfAZrhbM", "Afrotechmods", "Voltage divider tutorial"), yt("5TitZmA66bI", PM, "Reading voltage with analogRead"), yt("PUte1cmJ44A", PM, "Potentiometers"), yt("EnfjYwe2A0w", GS, "How an ADC works"), sim("voltdivide.txt", "Voltage divider"), sim("potdivide.txt", "Potentiometer divider")] },
      { id: "p1-ldr", title: "Photoresistor as a variable divider: the sensor pattern", res: [yt("WMkN-uHd-Xo", PM, "Photoresistors")] },
      { id: "p1-measure", title: "Calculate → measure → compare with the multimeter", res: [yt("CBah3vz5b-U", GS, "The multimeter"), yt("rPGoMbVSUu8", "Adafruit", "Multimeters")] },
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
      { id: "p2-schematic", title: "Schematic symbols: redraw a kit lesson as a proper schematic", res: [yt("_HZ-EQ8Hc8E", "RimstarOrg", "How to read a schematic")] },
      { id: "p2-datasheet", title: "Find the pin current limits in the ATmega2560 datasheet", res: [yt("v2d5H5k_SAc", "DigiKey", "How to read a datasheet (Becky Stern)"), yt("1EXXqWweTkI", "Phil's Lab", "How to read a datasheet")] },
      { id: "p2-pwm", title: "PWM: duty cycle, analogWrite, fading LED", res: [yt("6CRhpUV92ww", PM, "The analogWrite command"), yt("YfV-vYT3yfQ", PM, "Pulse width modulation"), wokwi("Fade an LED on a virtual Mega")] },
      { id: "p2-rgb", title: "RGB colour mixing with three PWM channels", res: [yt("r_PexDLIfH8", PM, "RGB LEDs"), yt("kj2br03bOuk", PM, "Mixing colours with an RGB LED")] },
      { id: "p2-millis", title: "Non-blocking timing with millis(): a small state machine", res: [yt("_WSDLt24XQ0", "Rachel De Barros", "Multitasking with millis()"), wokwi("Try it on a virtual Mega")] },
      { id: "p2-buzzer", title: "Active vs passive buzzer: tone() and frequencies", res: [yt("tuRAvlVBEl0", PM, "Active buzzers"), yt("dHYKRrlPNzM", PM, "Passive buzzers")] },
      { id: "p2-lcd", title: "LCD1602: wiring, contrast pot, printing values", res: [yt("4BaDaGTUgIY", PM, "Connecting an LCD display")] },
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
      { id: "p3-diode", title: "Diodes: forward drop, one-way behaviour", res: [yt("Fwj_d3uO5g8", EM, "Diodes explained"), yt("46WSCihjoRI", GS, "Diodes and bridge rectifiers"), yt("GtH8lAzQf2A", GS, "Schottky and Zener diodes"), sim("diodecurve.txt", "Diode I/V curve")] },
      { id: "p3-bjt", title: "NPN transistor as a switch: base resistor calculation", res: [yt("J4oO7PT_nzQ", EM, "Transistors explained"), yt("WRm2oUw4owE", GS, "BJT as a switch"), sim("transswitch.txt", "Transistor switch"), sim("npn.txt", "NPN transistor")] },
      { id: "p3-motor", title: "DC motor through a transistor + flyback diode, PWM speed", res: [yt("fPLEncYrl4Q", PM, "Controlling DC motors"), yt("UteZJ_7C4Mg", GS, "DC and brushless motors"), yt("hReCPMIcLHg", "EEVblog", "The dangers of inductor back-EMF"), sim("inductkick.txt", "Inductive kickback"), sim("inductkick-snub.txt", "Blocking the kickback with a diode")] },
      { id: "p3-mosfet", title: "MOSFETs: logic-level gates, why they suit pumps", res: [yt("o4_NeqlJgOs", GS, "MOSFET as a switch"), yt("DKYguNg1vmk", EM, "MOSFET vs transistor vs relay"), sim("nmosfet.txt", "n-MOSFET")] },
      { id: "p3-relay", title: "Relay module: isolation, when a relay makes sense", res: [yt("2BdevOmN-Zk", GS, "Relays and optocouplers"), sim("relay.txt", "Relay")] },
      { id: "p3-supply", title: "Separate supply for the motor, common ground" },
      { id: "p3-caps", title: "Capacitors: decoupling, bulk capacitors, motor noise", res: [yt("X4EUwTwZ110", EM, "Capacitors explained"), yt("otQGdPLyF3w", GS, "Capacitors"), sim("cap.txt", "Capacitor charging")] },
      { id: "p3-l293d", title: "L293D and the H-bridge idea (optional)", res: [yt("fxgcnJJlTd4", PM, "DC motor speed and direction")] },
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
      { id: "p4-moisture", title: "Capacitive soil moisture sensor: calibrate dry / wet", res: [yt("pFQaFnqpOtQ", "Bas on Tech", "Capacitive soil moisture sensor v1.2 / v2.0"), yt("IGP38bz-K48", "Flaura", "Why many cheap capacitive sensors misbehave, and fixes")] },
      { id: "p4-dht", title: "DHT11 temperature and humidity", res: [yt("-AvF2TsB2GI", PM, "DHT11 temperature and humidity sensor")] },
      { id: "p4-i2c", title: "I2C basics: addresses, pull-ups, scanning the bus", res: [yt("_fgWQ3TIhyE", GS, "I2C and how to use it")] },
      { id: "p4-rtc", title: "RTC module: time that survives a reset", res: [yt("MDFeU7KHG7U", "RG Innovations", "DS3231 real-time clock with Arduino")] },
      { id: "p4-dashboard", title: "Tank level + soil moisture on the LCD", res: [yt("ep7uBz43fCI", PM, "DHT11 readings on the LCD")] },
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
      { id: "p5-design", title: "Draw the full schematic and the state machine", res: [yt("1pKJ-KcHZ8g", GS, "On/off (two-position) and PID control")] },
      { id: "p5-pump", title: "Pump driven by a logic-level MOSFET from the 12 V supply" },
      { id: "p5-logic", title: "Watering logic: threshold, pump burst, soak wait", res: [yt("woTiKij76cA", GS, "Schmitt triggers: hysteresis against flapping"), wokwi("Prototype the logic on a virtual Mega")] },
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
      { id: "p6-solder", title: "Learn to solder on a practice board", res: [yt("J5Sb21qbpEQ", "EEVblog", "Soldering tutorial 1: tools"), yt("fYz5nIHH0iY", "EEVblog", "Soldering tutorial 2: technique")] },
      { id: "p6-perfboard", title: "Move the circuit to perfboard + screw terminals", res: [yt("w0c3t0fJhXU", "Adafruit", "Breadboards and perfboards")] },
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

// Sites to practise on, shown in their own card.
export const TOOLS = [
  {
    name: "Falstad CircuitJS",
    url: "https://www.falstad.com/circuit/circuitjs.html",
    what: "Draw a circuit and watch current flow, with live voltages. Best for building intuition. The ⚡ links on lessons open its ready-made examples.",
  },
  {
    name: "Wokwi",
    url: "https://wokwi.com/projects/new/arduino-mega",
    what: "A virtual Arduino Mega in the browser with LEDs, buttons, LCD, DHT, servo… Write and run real sketches before wiring anything.",
  },
  {
    name: "Tinkercad Circuits",
    url: "https://www.tinkercad.com/circuits",
    what: "Breadboard-style simulator with a virtual multimeter (Arduino Uno only). Free account needed.",
  },
];

// Channels behind most of the videos.
export const CHANNELS = [
  { name: "Paul McWhorter", url: "https://www.youtube.com/watch?v=fJWR7dBuc18", what: "Arduino lessons built on the same Elegoo kit. Start at lesson 1." },
  { name: "GreatScott! · Electronic Basics", url: "https://www.youtube.com/watch?v=CBah3vz5b-U", what: "Short, clear episodes on one component each." },
  { name: "The Engineering Mindset", url: "https://www.youtube.com/watch?v=J4oO7PT_nzQ", what: "Animated explanations of what happens inside parts." },
];
