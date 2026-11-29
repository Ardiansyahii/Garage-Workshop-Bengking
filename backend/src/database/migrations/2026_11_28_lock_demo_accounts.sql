-- Locks demo accounts that were previously seeded with the shared password
-- "Admin123!". The rows are kept on purpose: the demo customers own booking
-- history, so deleting them would cascade that history away.
--
-- The new value is a bcrypt hash of a random string that is not stored
-- anywhere, so the old credentials stop working. Any locked account must use
-- the forgot-password (OTP) flow to regain access.
--
-- Safe to run more than once: only rows that still carry the demo hash are
-- touched, so a password already changed by the owner is left alone.

SET @locked_password := '$2b$10$lH81/An6L5So4pjWdHZV0.oBFo/q3lKZbzYwNTKwCDjhmbRchcUg2';

-- Both hashes verify the old shared password "Admin123!"; the second one is a
-- re-hash of the same password that some environments already picked up.
SET @demo_password_a := '$2b$10$Nkf8CpaukmAnu/h09q/pPufR7GhGZv2Vp5V2BdAMplmeZ0eSEqp5e';
SET @demo_password_b := '$2b$10$zKbfxnZc2glEqQeAvlHydOHZdjcyWV54q006ZwOXzzkQu0Kx0In8O';

UPDATE users
SET password = @locked_password
WHERE whatsapp IN ('000000', '08111111111', '08222222222', '08333333333', '08444444444')
  AND password IN (@demo_password_a, @demo_password_b);
