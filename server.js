require("dotenv").config();
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const multer = require("multer");
const { v4: uuidv4 } = require("uuid");
const mongoose = require("mongoose");
require("./database");

const app = express();
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static("uploads"));

/* ================= MODELS ================= */

const Officer = mongoose.model(
  "Officer",
  new mongoose.Schema(
    {
      matricule: { type: String, unique: true },
      passwordHash: String,
      grade: String,
      speciality: String,
      isAdmin: Boolean,
      dutyStatus: { type: String, default: "OFF" },
      dutyStart: Date,
      totalDutyMinutes: { type: Number, default: 0 }
    },
    { timestamps: true }
  )
);

const Citizen = mongoose.model(
  "Citizen",
  new mongoose.Schema(
    {
      fullname: String,
      discordId: String,
      photo: String,
      notes: String
    },
    { timestamps: true }
  )
);

const Casier = mongoose.model(
  "Casier",
  new mongoose.Schema({
    citizenId: mongoose.Schema.Types.ObjectId,
    offenses: []
  })
);

const Report = mongoose.model(
  "Report",
  new mongoose.Schema(
    {
      officerId: String,
      badgeNumber: String,
      unit: String,
      date: String,
      startTime: String,
      endTime: String,
      sector: String,
      summary: String,
      interventions: [],
      finesCount: Number,
      arrestsCount: Number,
      seizedItems: String
    },
    { timestamps: true }
  )
);

const Evidence = mongoose.model(
  "Evidence",
  new mongoose.Schema(
    {
      filePath: String,
      uploadedBy: String,
      linkedTo: String
    },
    { timestamps: true }
  )
);

/* ================= AUTH ================= */

const auth = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.sendStatus(401);

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.sendStatus(403);
  }
};

/* ================= LOGIN ================= */

app.post("/api/auth/login", async (req, res) => {
  const { matricule, password } = req.body;

  const officer = await Officer.findOne({ matricule });
  if (!officer) return res.status(400).json({ error: "Not found" });

  const ok = await bcrypt.compare(password, officer.passwordHash);
  if (!ok) return res.status(400).json({ error: "Wrong password" });

  const token = jwt.sign({ id: officer._id }, process.env.JWT_SECRET);
  res.json({ token, officer });
});

/* ================= ME ================= */

app.get("/api/me", auth, async (req, res) => {
  const officer = await Officer.findById(req.user.id);
  res.json(officer);
});

/* ================= ADMIN CREATE OFFICER ================= */

app.post("/api/admin/create-officer", auth, async (req, res) => {
  const me = await Officer.findById(req.user.id);
  if (!me.isAdmin) return res.sendStatus(403);

  const { matricule, password, grade, speciality } = req.body;

  const hash = await bcrypt.hash(password, 10);

  const officer = await Officer.create({
    matricule,
    passwordHash: hash,
    grade,
    speciality,
    isAdmin: false
  });

  res.json(officer);
});

/* ================= DUTY TOGGLE ================= */

app.post("/api/duty/toggle", auth, async (req, res) => {
  const officer = await Officer.findById(req.user.id);

  if (officer.dutyStatus === "OFF") {
    officer.dutyStatus = "ON";
    officer.dutyStart = new Date();
  } else {
    const minutes = (Date.now() - officer.dutyStart) / 60000;
    officer.totalDutyMinutes += minutes;
    officer.dutyStatus = "OFF";
  }

  await officer.save();
  res.json(officer);
});

/* ================= CITIZENS ================= */

app.get("/api/citizens", auth, async (req, res) => {
  const list = await Citizen.find();
  res.json(list);
});

/* ================= CASIER (AUTO CREATE) ================= */

app.post("/api/casiers", auth, async (req, res) => {
  const { fullname, offense } = req.body;

  let citizen = await Citizen.findOne({ fullname });
  if (!citizen) citizen = await Citizen.create({ fullname });

  let casier = await Casier.findOne({ citizenId: citizen._id });
  if (!casier)
    casier = await Casier.create({
      citizenId: citizen._id,
      offenses: []
    });

  casier.offenses.push(offense);
  await casier.save();

  res.json({ success: true });
});

/* ================= REPORTS ================= */

app.post("/api/reports", auth, async (req, res) => {
  const report = await Report.create(req.body);
  res.json(report);
});

/* ================= EVIDENCE ================= */

const upload = multer({ dest: "uploads/", limits: { fileSize: 5 * 1024 * 1024 } });

app.post("/api/evidence/upload", auth, upload.single("file"), async (req, res) => {
  const ev = await Evidence.create({
    filePath: req.file.path,
    uploadedBy: req.user.id,
    linkedTo: req.body.linkedTo
  });

  res.json(ev);
});

/* ================= ENQUETES ================= */

app.get("/api/enquetes", auth, async (req, res) => {
  const officer = await Officer.findById(req.user.id);

  const allowed =
    officer.speciality === "Detective" ||
    officer.grade.includes("Sergeant") ||
    officer.grade.includes("Chief") ||
    officer.grade.includes("Commander");

  if (!allowed) return res.sendStatus(403);

  res.json([]); // simple pour V1
});

app.listen(process.env.PORT || 5000, () =>
  console.log("🚔 LAPD MDT running")
);
