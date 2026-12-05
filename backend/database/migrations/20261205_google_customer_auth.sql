USE bengkel_db;

-- Google-only accounts do not have a WhatsApp number until they complete
-- their customer profile. MySQL UNIQUE indexes allow multiple NULL values.
ALTER TABLE users
  MODIFY whatsapp VARCHAR(20) NULL;

CREATE TABLE IF NOT EXISTS user_auth_providers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  provider ENUM('google') NOT NULL DEFAULT 'google',
  provider_id VARCHAR(255) NOT NULL,
  email VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uk_auth_provider UNIQUE (provider, provider_id),
  CONSTRAINT fk_auth_provider_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_auth_provider_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Add this constraint as well when the table was created from an earlier
-- version of the provided schema.
SET @add_user_provider_unique = IF(
  (SELECT COUNT(*) FROM information_schema.statistics
   WHERE table_schema = DATABASE()
     AND table_name = 'user_auth_providers'
     AND index_name = 'uk_auth_user_provider') = 0,
  'ALTER TABLE user_auth_providers ADD CONSTRAINT uk_auth_user_provider UNIQUE (user_id, provider)',
  'SELECT 1'
);
PREPARE add_user_provider_unique_stmt FROM @add_user_provider_unique;
EXECUTE add_user_provider_unique_stmt;
DEALLOCATE PREPARE add_user_provider_unique_stmt;
