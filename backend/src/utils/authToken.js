const jwt = require("jsonwebtoken");
const { SECRET_KEY } = require("../middlewares/auth");

const createApplicationToken = (user) =>
  jwt.sign(
    {
      id: user.id,
      role: user.role,
      bengkel_id: user.bengkel_id,
    },
    SECRET_KEY,
    { expiresIn: "24h" },
  );

const formatAuthenticatedUser = (user) => ({
  id: user.id,
  name: user.name,
  whatsapp: user.whatsapp,
  role: user.role,
  bengkel_id: user.bengkel_id,
});

module.exports = { createApplicationToken, formatAuthenticatedUser };
