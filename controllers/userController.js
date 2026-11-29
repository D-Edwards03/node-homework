const { userSchema } = require("../validation/userSchema");
const crypto = require("crypto");
const util = require("util");
const scrypt = util.promisify(crypto.scrypt);
const prisma = require("../db/prisma");

async function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString("hex");
    const derivedKey = await scrypt(password, salt, 64);
    return `${salt}:${derivedKey.toString("hex")}`;
}

async function comparePassword(inputPassword, storedHash) {
    const [salt, key] = storedHash.split(":");
    const derivedKey = await scrypt(inputPassword, salt, 64);
    return key === derivedKey.toString("hex");
}

async function register(req, res, next) {
  if (!req.body) req.body = {};

  const { error, value } = userSchema.validate(req.body, { abortEarly: false });
  if (error) {
    return res.status(400).json({
      message: "Validation failed",
      details: error.details,
    });
  }

  value.hashed_password = await hashPassword(value.password);
  delete value.password;

  const { name, email, hashed_password } = value;

  let user = null;
  try {
    user = await prisma.user.create({
      data: { name, email, hashed_password },
      select: { name: true, email: true, id: true }
    });
  } catch (err) {
    if (err.name === "PrismaClientKnownRequestError" && err.code === "P2002") {
      return res.status(400).json({ message: "Email already registered" });
    } else {
      return next(err);
    }
  }

  global.user_id = user.id;

  return res.status(201).json({
    name: user.name,
    email: user.email,
  });
}

async function logon(req, res, next) {
  if (!req.body) req.body = {};
  let { email, password } = req.body;

  if (!email || !password) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  try {
    email = email.toLowerCase();
    const user = await prisma.user.findUnique({ where: { email }});

    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const goodCredentials = await comparePassword(password, user.hashed_password);

    if (!goodCredentials) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    global.user_id = user.id;
    return res.status(200).json({
      name: user.name,
      email: user.email,
    });
  } catch (err) {
    return next(err);
  }
}

function logoff (req, res) {
    global.user_id = null;
    return res.sendStatus(200);
}

module.exports = {
    register,
    logon,
    logoff
}