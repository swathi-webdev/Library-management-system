-- Library Management System - Sample Seed Data
-- Note: Plain-text admin passwords are NEVER stored in SQL files.
-- The initial admin account is created securely using bcrypt via the Phase 2
-- admin initialization script reading credentials from environment variables.

USE library_management;

-- Master Seed Data: UG & PG Degree Departments, Designations, and Book Categories
INSERT IGNORE INTO departments (name, program_level, code, description, is_active) VALUES
('B.Sc Computer Science', 'UG', 'BSC-CS', 'Undergraduate Bachelor of Science in Computer Science', 1),
('B.Sc Mathematics', 'UG', 'BSC-MAT', 'Undergraduate Bachelor of Science in Mathematics', 1),
('B.Sc Physics', 'UG', 'BSC-PHY', 'Undergraduate Bachelor of Science in Physics', 1),
('B.Com', 'UG', 'BCOM', 'Undergraduate Bachelor of Commerce', 1),
('BCA', 'UG', 'BCA', 'Undergraduate Bachelor of Computer Applications', 1),
('B.A English', 'UG', 'BA-ENG', 'Undergraduate Bachelor of Arts in English Literature', 1),
('M.Sc Computer Science', 'PG', 'MSC-CS', 'Postgraduate Master of Science in Computer Science', 1),
('M.Sc Mathematics', 'PG', 'MSC-MAT', 'Postgraduate Master of Science in Mathematics', 1),
('M.Sc Physics', 'PG', 'MSC-PHY', 'Postgraduate Master of Science in Physics', 1),
('M.Com', 'PG', 'MCOM', 'Postgraduate Master of Commerce', 1),
('MCA', 'PG', 'MCA', 'Postgraduate Master of Computer Applications', 1),
('M.A English', 'PG', 'MA-ENG', 'Postgraduate Master of Arts in English Literature', 1),
('Ph.D Computer Science', 'PhD', 'PHD-CS', 'Doctoral Research in Computer Science', 1),
('Ph.D Mathematics', 'PhD', 'PHD-MAT', 'Doctoral Research in Mathematics', 1),
('Ph.D Commerce', 'PhD', 'PHD-COM', 'Doctoral Research in Commerce & Management', 1),
('DCA', 'Diploma', 'DCA', 'Diploma in Computer Applications', 1),
('PGDCA', 'Diploma', 'PGDCA', 'Post Graduate Diploma in Computer Applications', 1),
('Diploma in Library Science', 'Diploma', 'DLS', 'Diploma in Library and Information Science', 1);

INSERT IGNORE INTO designations (name, program_level, max_books_allowed, loan_days, is_active) VALUES
('UG Student', 'UG', 3, 14, 1),
('PG Student', 'PG', 5, 21, 1),
('PhD Scholar', 'PhD', 8, 30, 1),
('Diploma Student', 'Diploma', 3, 14, 1),
('Research Scholar', 'PhD', 6, 30, 1),
('Assistant Professor', 'Faculty', 8, 30, 1),
('Professor', 'Faculty', 10, 45, 1),
('Library Staff', 'Other', 5, 21, 1);

INSERT IGNORE INTO book_categories (name, shelf_prefix, description, is_active) VALUES
('Computer Science', 'CS', 'Programming, algorithms, databases, and systems', 1),
('Psychology', 'PSY', 'Cognitive science and behavioral studies', 1),
('History', 'HIS', 'World and regional historical works', 1),
('Literature', 'LIT', 'Classic and modern literature', 1),
('Mathematics', 'MAT', 'Calculus, linear algebra, and discrete math', 1);

-- Sample Books
INSERT IGNORE INTO books (
    isbn,
    barcode,
    title,
    author,
    category,
    publisher,
    published_year,
    total_quantity,
    available_quantity,
    shelf_location,
    description
) VALUES
(
    '9780132350884',
    'LIB-000001',
    'Clean Code: A Handbook of Agile Software Craftsmanship',
    'Robert C. Martin',
    'Computer Science',
    'Prentice Hall',
    2008,
    5,
    5,
    'CS-A1',
    'Practical principles and patterns for writing maintainable, clean software.'
),
(
    '9780201633610',
    'LIB-000002',
    'Design Patterns: Elements of Reusable Object-Oriented Software',
    'Erich Gamma, Richard Helm, Ralph Johnson, John Vlissides',
    'Computer Science',
    'Addison-Wesley',
    1994,
    3,
    3,
    'CS-A2',
    'Classic catalog of 23 foundational object-oriented design patterns.'
),
(
    '9780262046305',
    'LIB-000003',
    'Introduction to Algorithms',
    'Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, Clifford Stein',
    'Computer Science',
    'MIT Press',
    2022,
    4,
    4,
    'CS-B1',
    'Comprehensive textbook covering data structures, graph algorithms, and complexity.'
),
(
    '9780143127741',
    'LIB-000004',
    'Thinking, Fast and Slow',
    'Daniel Kahneman',
    'Psychology',
    'Farrar, Straus and Giroux',
    2011,
    4,
    4,
    'PSY-C1',
    'Exploration of the two cognitive systems that drive human judgment and decision-making.'
),
(
    '9780062316097',
    'LIB-000005',
    'Sapiens: A Brief History of Humankind',
    'Yuval Noah Harari',
    'History',
    'Harper',
    2015,
    6,
    6,
    'HIS-D2',
    'Survey of human history from the Stone Age to the twenty-first century.'
),
(
    '9780140449136',
    'LIB-000006',
    'The Odyssey',
    'Homer',
    'Literature',
    'Penguin Classics',
    1996,
    3,
    3,
    'LIT-E1',
    'Ancient Greek epic poem following Odysseus on his journey home from Troy.'
);

-- Sample Members
INSERT IGNORE INTO members (
    full_name,
    email,
    phone_number,
    program_level,
    department,
    address,
    registration_date,
    membership_status
) VALUES
(
    'Aarav Sharma',
    'aarav.sharma@college.edu',
    '+91-9876543210',
    'UG',
    'B.Sc Computer Science',
    '14 Vidya Nagar, Pune',
    '2026-01-15',
    'active'
),
(
    'Priya Nair',
    'priya.nair@college.edu',
    '+91-9876543211',
    'PG',
    'M.Sc Computer Science',
    '28 MG Road, Kochi',
    '2026-02-02',
    'active'
),
(
    'Rohan Verma',
    'rohan.verma@college.edu',
    '+91-9876543212',
    'UG',
    'B.Com',
    '9 Civil Lines, Jaipur',
    '2026-02-18',
    'active'
),
(
    'Meera Krishnan',
    'meera.krishnan@college.edu',
    '+91-9876543213',
    'PG',
    'M.Sc Mathematics',
    '42 Anna Salai, Chennai',
    '2026-03-05',
    'inactive'
);
