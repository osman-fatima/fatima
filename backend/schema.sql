CREATE DATABASE IF NOT EXISTS i_nailed_it
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE i_nailed_it;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL,
  phone VARCHAR(32) NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY users_email_unique (email)
);

CREATE TABLE IF NOT EXISTS appointments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NULL,
  customer_name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL,
  phone VARCHAR(32) NOT NULL,
  appointment_date DATE NOT NULL,
  services JSON NOT NULL,
  extras JSON NOT NULL,
  note VARCHAR(1000) NOT NULL DEFAULT '',
  total_price DECIMAL(8, 2) NOT NULL,
  status ENUM('requested', 'confirmed', 'completed', 'cancelled')
    NOT NULL DEFAULT 'requested',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY appointments_user_id_index (user_id),
  KEY appointments_date_index (appointment_date),
  CONSTRAINT appointments_user_fk FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE SET NULL
);
