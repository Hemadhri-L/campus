USE test;

-- bcrypt hash for password: vk18@123
INSERT IGNORE INTO users (id, name, email, password, role, phone_number) VALUES
  (1, 'Admin', 'admin@campus.edu', '$2a$10$z4fuH928L4yZCnfr6YnCGeH72hHm8YaM3daW5fnMHjV4GHCXq3v5i', 'admin', '9999999999');
