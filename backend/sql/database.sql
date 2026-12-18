-- Library Management System - Database & Schema Definition
-- Engine: MySQL 8.0+

CREATE DATABASE IF NOT EXISTS library_management
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE library_management;

-- 1. Master Tables: Departments, Designations, and Book Categories
CREATE TABLE IF NOT EXISTS departments (
    department_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    program_level ENUM('UG', 'PG', 'PhD', 'Diploma', 'Faculty', 'Other') NOT NULL DEFAULT 'UG',
    code VARCHAR(20) NULL,
    description VARCHAR(255) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_departments_name UNIQUE (name),
    CONSTRAINT uq_departments_code UNIQUE (code),
    INDEX idx_departments_level (program_level)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS designations (
    designation_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    program_level ENUM('UG', 'PG', 'PhD', 'Diploma', 'Faculty', 'Other') NOT NULL DEFAULT 'UG',
    max_books_allowed INT UNSIGNED NOT NULL DEFAULT 3,
    loan_days INT UNSIGNED NOT NULL DEFAULT 14,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_designations_name UNIQUE (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS book_categories (
    category_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    shelf_prefix VARCHAR(20) NULL,
    description VARCHAR(255) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_book_categories_name UNIQUE (name)
) ENGINE=InnoDB;

-- 2. Members table: stores library patrons eligible to borrow books.
CREATE TABLE IF NOT EXISTS members (
    member_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(120) NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    program_level ENUM('UG', 'PG', 'PhD', 'Diploma', 'Faculty', 'Other') NOT NULL DEFAULT 'UG',
    department VARCHAR(100) NOT NULL DEFAULT 'General',
    designation VARCHAR(100) NULL,
    address TEXT NULL,
    registration_date DATE NOT NULL,
    membership_status ENUM('active', 'inactive', 'suspended') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_members_email UNIQUE (email),
    INDEX idx_members_full_name (full_name),
    INDEX idx_members_status (membership_status),
    INDEX idx_members_program_dept (program_level, department)
) ENGINE=InnoDB;

-- 2. Users table: stores admin credentials now; structured to support member logins later.
CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(120) NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'member') NOT NULL DEFAULT 'admin',
    member_id INT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_users_username UNIQUE (username),
    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT fk_users_member FOREIGN KEY (member_id) REFERENCES members(member_id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    INDEX idx_users_role (role)
) ENGINE=InnoDB;

-- 3. Books table: stores catalog details, scannable barcodes, and live inventory counts.
CREATE TABLE IF NOT EXISTS books (
    book_id INT AUTO_INCREMENT PRIMARY KEY,
    isbn VARCHAR(20) NOT NULL,
    barcode VARCHAR(50) NULL,
    title VARCHAR(255) NOT NULL,
    author VARCHAR(150) NOT NULL,
    category VARCHAR(100) NOT NULL,
    publisher VARCHAR(150) NULL,
    published_year SMALLINT UNSIGNED NULL,
    total_quantity INT UNSIGNED NOT NULL DEFAULT 1,
    available_quantity INT UNSIGNED NOT NULL DEFAULT 1,
    shelf_location VARCHAR(50) NULL,
    description TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_books_isbn UNIQUE (isbn),
    CONSTRAINT uq_books_barcode UNIQUE (barcode),
    CONSTRAINT chk_books_quantity CHECK (available_quantity <= total_quantity),
    INDEX idx_books_title (title),
    INDEX idx_books_author (author),
    INDEX idx_books_category (category)
) ENGINE=InnoDB;

-- 4. Book Issues table: tracks borrowing, due dates, returns, and assessed overdue fines.
CREATE TABLE IF NOT EXISTS book_issues (
    issue_id INT AUTO_INCREMENT PRIMARY KEY,
    book_id INT NOT NULL,
    member_id INT NOT NULL,
    issued_by INT NULL,
    issue_date DATE NOT NULL,
    return_due_date DATE NOT NULL,
    actual_return_date DATE NULL,
    status ENUM('issued', 'returned') NOT NULL DEFAULT 'issued',
    fine_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    notes VARCHAR(255) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_issues_book FOREIGN KEY (book_id) REFERENCES books(book_id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_issues_member FOREIGN KEY (member_id) REFERENCES members(member_id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_issues_issued_by FOREIGN KEY (issued_by) REFERENCES users(user_id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT chk_issues_due_date CHECK (return_due_date >= issue_date),
    CONSTRAINT chk_issues_fine_non_negative CHECK (fine_amount >= 0.00),
    INDEX idx_issues_book_id (book_id),
    INDEX idx_issues_member_id (member_id),
    INDEX idx_issues_status (status),
    INDEX idx_issues_due_date (return_due_date),
    INDEX idx_issues_issue_date (issue_date)
) ENGINE=InnoDB;

-- 5. Fine Payments table: append-only ledger supporting partial and full fine payments.
CREATE TABLE IF NOT EXISTS fine_payments (
    payment_id INT AUTO_INCREMENT PRIMARY KEY,
    issue_id INT NOT NULL,
    member_id INT NOT NULL,
    recorded_by INT NULL,
    fine_amount DECIMAL(10, 2) NOT NULL,
    amount_paid DECIMAL(10, 2) NOT NULL,
    payment_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    payment_method ENUM('cash', 'upi', 'card', 'bank_transfer', 'other') NOT NULL DEFAULT 'cash',
    payment_status ENUM('partial', 'paid') NOT NULL DEFAULT 'paid',
    remarks VARCHAR(255) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_fine_payments_issue FOREIGN KEY (issue_id) REFERENCES book_issues(issue_id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_fine_payments_member FOREIGN KEY (member_id) REFERENCES members(member_id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_fine_payments_recorded_by FOREIGN KEY (recorded_by) REFERENCES users(user_id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT chk_fine_payments_amounts CHECK (fine_amount >= 0.00 AND amount_paid > 0.00),
    INDEX idx_fine_payments_issue_id (issue_id),
    INDEX idx_fine_payments_member_id (member_id),
    INDEX idx_fine_payments_date (payment_date)
) ENGINE=InnoDB;
