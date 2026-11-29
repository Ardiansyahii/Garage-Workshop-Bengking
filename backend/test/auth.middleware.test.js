import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";

process.env.JWT_SECRET ||= "dummy-jwt-secret-for-tests-only";

const { verifyToken, authorizeRole, signToken } = await import(
  "../src/shared/middlewares/auth.js"
);

const createResponse = () => {
  const res = {
    statusCode: null,
    body: null,
  };

  res.status = (code) => {
    res.statusCode = code;
    return res;
  };

  res.json = (payload) => {
    res.body = payload;
    return res;
  };

  return res;
};

const createRequest = (token, cookies = {}) => ({
  headers: token ? { authorization: `Bearer ${token}` } : {},
  cookies,
});

test("verifyToken menolak request tanpa token dengan 401", () => {
  const req = createRequest(null);
  const res = createResponse();
  let nextCalled = false;

  verifyToken(req, res, () => {
    nextCalled = true;
  });

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.success, false);
  assert.equal(nextCalled, false);
});

test("verifyToken mengembalikan 401 untuk token dengan signature invalid", () => {
  const req = createRequest(jwt.sign({ role: "pelanggan" }, "wrong-secret"));
  const res = createResponse();

  verifyToken(req, res, () => {});

  assert.equal(res.statusCode, 401);
  assert.match(res.body.message, /tidak valid|kadaluarsa/);
});

test("verifyToken mengembalikan 401 untuk token expired", () => {
  const token = jwt.sign({ role: "pelanggan" }, process.env.JWT_SECRET, {
    expiresIn: "-1s",
  });
  const req = createRequest(token);
  const res = createResponse();

  verifyToken(req, res, () => {});

  assert.equal(res.statusCode, 401);
  assert.match(res.body.message, /tidak valid|kadaluarsa/);
});

test("verifyToken menerima token cookie yang valid dan meneruskan req.user", () => {
  const token = signToken({ id: 7, role: "admin_bengkel" });
  const req = createRequest(null, { auth_token: token });
  const res = createResponse();
  let nextCalled = false;

  verifyToken(req, res, () => {
    nextCalled = true;
  });

  assert.equal(res.statusCode, null);
  assert.equal(nextCalled, true);
  assert.equal(req.user.id, 7);
  assert.equal(req.user.role, "admin_bengkel");
});

test("authorizeRole tetap mengembalikan 403 untuk role yang tidak diizinkan", () => {
  const req = { user: { id: 7, role: "pelanggan" } };
  const res = createResponse();

  authorizeRole("admin_bengkel", "superadmin")(req, res, () => {});

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);
});
