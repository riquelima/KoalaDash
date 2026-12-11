/**
 * Seeds a fully simulated demo account:
 *
 *   email:    testaccount@koaladash.com
 *   password: 12345
 *
 * All names, addresses, amounts and times are fictional and generated here.
 * Nothing is copied from a real company's inbox.
 *
 * Usage: node scripts/seed-test-account.mjs
 *        (uses .data/koaladash.json, or KOALADASH_DATA_DIR when set)
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const DATA_DIR =
  process.env.KOALADASH_DATA_DIR || path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "koaladash.json");

const TEST_EMAIL = "testaccount@koaladash.com";
const TEST_PASSWORD = "12345";
const TZ = "America/New_York";

/* ------------------------------------------------------------------ */
/* Date helpers (same ET rules the app uses)                            */
/* ------------------------------------------------------------------ */

const pad = (n) => String(n).padStart(2, "0");
const etFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function etParts(ms) {
  const parts = {};
  for (const p of etFormatter.formatToParts(new Date(ms))) parts[p.type] = p.value;
  const y = Number(parts.year);
  const m = Number(parts.month);
  const d = Number(parts.day);
  const min = (Number(parts.hour) % 24) * 60 + Number(parts.minute);
  return { y, m, d, min, key: `${pad(m)}/${pad(d)}/${y}` };
}

function addDays(key, delta) {
  const y = Number(key.slice(6));
  const m = Number(key.slice(0, 2));
  const d = Number(key.slice(3, 5));
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${pad(dt.getUTCMonth() + 1)}/${pad(dt.getUTCDate())}/${dt.getUTCFullYear()}`;
}

const dayNumber = (key) =>
  Number(key.slice(6) + key.slice(0, 2) + key.slice(3, 5));

function epochET(dayKey, minuteOfDay) {
  const y = Number(dayKey.slice(6));
  const m = Number(dayKey.slice(0, 2));
  const d = Number(dayKey.slice(3, 5));
  let guess = Date.UTC(y, m - 1, d) + minuteOfDay * 60_000 + 5 * 3_600_000;
  for (let i = 0; i < 2; i++) {
    const actual = etParts(guess);
    const dayDiff = (dayNumber(dayKey) - dayNumber(actual.key)) * 1440;
    const minDiff = minuteOfDay - actual.min;
    guess += (dayDiff + minDiff) * 60_000;
  }
  return guess;
}

/* ------------------------------------------------------------------ */
/* Deterministic pseudo-random generator                                */
/* ------------------------------------------------------------------ */

let seed = 20261210;
function rnd() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
const randInt = (min, max) => min + Math.floor(rnd() * (max - min + 1));

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

/* ------------------------------------------------------------------ */
/* Simulated dataset                                                   */
/* ------------------------------------------------------------------ */

const now = Date.now();
const today = etParts(now);
const TODAY = today.key;
const YESTERDAY = addDays(TODAY, -1);
const TOMORROW = addDays(TODAY, 1);
const DAY_AFTER = addDays(TODAY, 2);
const nowMin = today.min;

const TEAMS = {
  "Camila Rocha": "Team 1",
  "Derrick Lane": "Team 1",
  "Sofia Alvarez": "Team 2",
  "Tomas Neri": "Team 2",
};

const messages = {};
const add = (msg) => {
  messages[msg.id] = msg;
};

let nextId = 4300;

/**
 * Creates a booking plus its simulated e-mail trail.
 * events: subset of ["otw", "in", "out"]; times are relative to the booking.
 */
function makeBooking(cfg) {
  const id = String((nextId += randInt(3, 9)));
  const bk = {
    id,
    cu: cfg.cu,
    ph: cfg.ph,
    day: cfg.day,
    st: cfg.st,
    en: cfg.st + 120,
    ad: cfg.ad,
    sv: cfg.sv,
    fq: cfg.fq,
    pr: cfg.pr,
    to: cfg.to,
    pm: cfg.pm,
  };
  const key = `${id}|${cfg.day}`;

  add({
    id: `seed-${id}-new`,
    t: epochET(addDays(cfg.day, -2), 9 * 60 + randInt(0, 50)),
    k: "newb",
    s: "New booking",
    bid: id,
    bk,
  });

  for (const kind of cfg.events || []) {
    const eventMin =
      kind === "otw" ? cfg.eventBase - 18 : kind === "in" ? cfg.eventBase : cfg.eventBase + randInt(60, 100);
    add({
      id: `seed-${id}-${kind}`,
      t: epochET(cfg.day, eventMin),
      k: kind,
      s: kind === "otw" ? "On the way" : kind === "in" ? "Clocked in" : "Clocked out",
      bid: id,
      who: cfg.pr[0],
      bk,
    });
  }

  if (cfg.cancel) {
    add({
      id: `seed-${id}-canc`,
      t: epochET(cfg.day, Math.max(60, cfg.st - 50)),
      k: "canc",
      s: "Booking cancelled by client",
      bid: id,
      bk,
    });
  }

  if (cfg.unassigned) {
    add({
      id: `seed-${id}-unas`,
      t: epochET(cfg.day, Math.max(60, cfg.st - 40)),
      k: "unas",
      s: "Booking unassigned",
      bid: id,
      bk: { ...bk, pr: [] },
    });
  }

  if (cfg.reminder) {
    add({
      id: `seed-${id}-rem`,
      t: epochET(TODAY, 20 * 60),
      k: "rem",
      s: "coming up soon",
      bid: id,
      bk,
    });
  }

  if (cfg.pay) {
    add({
      id: `seed-${id}-pay`,
      t: epochET(cfg.day, Math.min(22 * 60, cfg.st + 150)),
      k: "rcv",
      s: `${cfg.pay.amt} payment received from ${cfg.pay.cu}`,
      cu: cfg.pay.cu,
      amt: cfg.pay.amt,
      d: cfg.pay.d,
    });
  }

  if (cfg.review) {
    add({
      id: `seed-${id}-rev`,
      t: epochET(cfg.day, Math.min(22 * 60, cfg.st + 180)),
      k: cfg.review.rt < 4 ? "low" : "rev",
      s: `New ${cfg.review.rt} star rating`,
      cu: cfg.cu,
      who: cfg.review.who,
      rt: cfg.review.rt,
      d: cfg.review.d,
    });
  }

  if (cfg.declined) {
    add({
      id: `seed-${id}-decl`,
      t: epochET(cfg.day, Math.max(60, cfg.st - 30)),
      k: "decl",
      s: "Card declined",
      cu: cfg.cu,
      amt: cfg.to,
      d: "Visa ending 4242",
    });
  }

  return { id, key, bk };
}

const yesterdayEarly = makeBooking({
  cu: "Amanda Ribeiro",
  ph: "404-555-0142",
  ad: "118 Maple Ridge Dr",
  sv: "Deep Cleaning",
  fq: "Weekly",
  to: "$210.00",
  pm: "Zelle",
  pr: ["Camila Rocha"],
  day: YESTERDAY,
  st: 8 * 60,
  events: ["otw", "in", "out"],
  eventBase: 8 * 60 + 8,
  pay: { cu: "Amanda Ribeiro", amt: "$210.00", d: "Square" },
  review: { rt: 5, who: "Camila Rocha", d: "Spotless work and great communication." },
});

const yesterdayLater = makeBooking({
  cu: "Franklin Moss",
  ph: "404-555-0198",
  ad: "1450 Windy Hill Rd",
  sv: "Standard Cleaning",
  fq: "Monthly",
  to: "$150.00",
  pm: "Venmo",
  pr: ["Derrick Lane"],
  day: YESTERDAY,
  st: 13 * 60,
  events: ["otw", "in", "out"],
  eventBase: 13 * 60 + 5,
  pay: { cu: "Franklin Moss", amt: "$150.00", d: "Venmo" },
});

const todayDone = makeBooking({
  cu: "Devon Blake",
  ph: "404-555-0177",
  ad: "390 Glenwood Ave NE",
  sv: "Move-in / Move-out",
  fq: "One-time",
  to: "$340.00",
  pm: "Square",
  pr: ["Sofia Alvarez"],
  day: TODAY,
  st: Math.max(60, nowMin - 260),
  events: ["otw", "in", "out"],
  eventBase: Math.max(70, nowMin - 250),
  pay: { cu: "Devon Blake", amt: "$340.00", d: "Square" },
  review: { rt: 2, who: "Sofia Alvarez", d: "Arrived later than promised." },
});

const todayCleaning = makeBooking({
  cu: "Gabriela Nunes",
  ph: "404-555-0116",
  ad: "88 Cascade Heights Blvd",
  sv: "Deep Cleaning",
  fq: "Bi-weekly",
  to: "$260.00",
  pm: "Zelle",
  pr: ["Camila Rocha"],
  day: TODAY,
  st: Math.max(90, nowMin - 55),
  events: ["otw", "in"],
  eventBase: Math.max(95, nowMin - 45),
  declined: true,
});

const todayOtw = makeBooking({
  cu: "Harper Quinn",
  ph: "404-555-0121",
  ad: "2301 Marietta St NW",
  sv: "Standard Cleaning",
  fq: "Weekly",
  to: "$195.00",
  pm: "Square",
  pr: ["Tomas Neri"],
  day: TODAY,
  st: Math.min(nowMin + 20, 20 * 60),
  events: ["otw"],
  eventBase: Math.max(20, nowMin - 8),
  pay: { cu: "H. Quinn", amt: "$195.00", d: "Venmo" },
});

const todayScheduled = makeBooking({
  cu: "Elena Petrova",
  ph: "404-555-0155",
  ad: "612 Ansley Park Pl",
  sv: "Post-construction",
  fq: "One-time",
  to: "$420.00",
  pm: "Cartão",
  pr: ["Derrick Lane"],
  day: TODAY,
  st: Math.min(nowMin + 150, 19 * 60),
});

const todayCancelled = makeBooking({
  cu: "Marcus Reed",
  ph: "404-555-0133",
  ad: "77 Brookhaven Walk",
  sv: "Standard Cleaning",
  fq: "Bi-weekly",
  to: "$180.00",
  pm: "Zelle",
  pr: ["Sofia Alvarez"],
  day: TODAY,
  st: Math.min(nowMin + 90, 17 * 60),
  cancel: true,
});

const todayUnassigned = makeBooking({
  cu: "Priya Raman",
  ph: "404-555-0189",
  ad: "2045 Peachtree View Ct",
  sv: "Standard Cleaning",
  fq: "Weekly",
  to: "$175.00",
  pm: "Venmo",
  pr: [],
  day: TODAY,
  st: Math.min(nowMin + 210, 19 * 60),
  unassigned: true,
});

const tomorrowConfirmed = makeBooking({
  cu: "Brandon Cole",
  ph: "404-555-0168",
  ad: "1450 Windy Hill Rd",
  sv: "Standard Cleaning",
  fq: "Weekly",
  to: "$165.00",
  pm: "Venmo",
  pr: ["Derrick Lane"],
  day: TOMORROW,
  st: 9 * 60,
  reminder: true,
  pay: { cu: "Brandon Cole", amt: "$165.00", d: "Zelle" },
});

makeBooking({
  cu: "Jasmine Wade",
  ph: "404-555-0104",
  ad: "88 Cascade Heights Blvd",
  sv: "Deep Cleaning",
  fq: "Monthly",
  to: "$290.00",
  pm: "Square",
  pr: ["Sofia Alvarez"],
  day: TOMORROW,
  st: 11 * 60,
});

// Rescheduled from tomorrow to the day after.
const movedFrom = makeBooking({
  cu: "Oscar Villanueva",
  ph: "404-555-0171",
  ad: "410 Edgewood Ave",
  sv: "Standard Cleaning",
  fq: "One-time",
  to: "$185.00",
  pm: "Zelle",
  pr: ["Tomas Neri"],
  day: TOMORROW,
  st: 14 * 60,
});
add({
  id: `seed-${movedFrom.id}-mod`,
  t: epochET(TODAY, 10 * 60),
  k: "mod",
  s: "Booking modified",
  bid: movedFrom.id,
  prev: TOMORROW,
  pst: 14 * 60,
  bk: {
    ...movedFrom.bk,
    day: DAY_AFTER,
    st: 16 * 60,
    en: 18 * 60,
  },
});

const recurring = [
  {
    id: "rec-willow-mon",
    cu: "Willow Day Spa",
    wd: 1,
    st: 21 * 60,
    en: 22 * 60,
    ad: "18 Auburn Ave",
    sv: "Commercial",
  },
  {
    id: "rec-willow-wed",
    cu: "Willow Day Spa",
    wd: 3,
    st: 21 * 60,
    en: 22 * 60,
    ad: "18 Auburn Ave",
    sv: "Commercial",
  },
  {
    id: "rec-cedar-fri",
    cu: "Cedar Office Loft",
    wd: 5,
    st: 18 * 60,
    en: 19 * 60,
    ad: "410 Edgewood Ave",
    sv: "Office",
  },
];

const state = {
  gmailConnected: true,
  gmailEmail: TEST_EMAIL,
  lastSyncAt: now - 5 * 60_000,
  lastFullSyncAt: now - 60 * 60_000,
  lastSyncStatus: "ok",
  lastSyncError: null,
  messages,
  teams: TEAMS,
  recurring,
  paidManual: {
    [todayCleaning.key]: { a: "260.00", v: "Zelle", t: now - 25 * 60_000 },
  },
  hiddenBookings: {},
  confirmations: {
    [tomorrowConfirmed.key]: {
      status: "confirmed",
      by: TEST_EMAIL,
      at: now - 15 * 60_000,
    },
  },
  commissionPct: 55,
};

const account = {
  tenant: TEST_EMAIL,
  email: TEST_EMAIL,
  name: "Test Account",
  createdAt: now - 2 * 86_400_000,
  trialEndsAt: now + 363 * 86_400_000,
  blocked: 0,
  lastLoginAt: now,
};

const user = {
  email: TEST_EMAIL,
  passwordHash: hashPassword(TEST_PASSWORD),
  role: "admin",
  tenant: TEST_EMAIL,
  createdAt: now,
};

/* ------------------------------------------------------------------ */
/* Merge into the local store                                          */
/* ------------------------------------------------------------------ */

let disk = { states: {}, oauthByTenant: {}, pushSubscriptions: {}, users: {}, accounts: {} };
if (fs.existsSync(DATA_FILE)) {
  disk = { ...disk, ...JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) };
}
disk.states = { ...(disk.states || {}), [TEST_EMAIL]: state };
disk.users = { ...(disk.users || {}), [TEST_EMAIL]: user };
disk.accounts = { ...(disk.accounts || {}), [TEST_EMAIL]: account };

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.writeFileSync(DATA_FILE, JSON.stringify(disk, null, 2));

console.log(`Seeded ${TEST_EMAIL} (password ${TEST_PASSWORD}) in ${DATA_FILE}`);
console.log(`Bookings: ${Object.keys(state.messages).length} simulated e-mails`);
