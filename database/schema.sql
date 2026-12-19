
CREATE DATABASE IF NOT EXISTS interview_prep_db
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE interview_prep_db;


CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,

    full_name VARCHAR(100) NOT NULL,

    email VARCHAR(150) NOT NULL UNIQUE,

    password_hash VARCHAR(255) NOT NULL,

    role ENUM('student', 'admin')
        NOT NULL DEFAULT 'student',

    status ENUM('active', 'inactive')
        NOT NULL DEFAULT 'active',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;



CREATE TABLE IF NOT EXISTS job_roles (
    job_role_id INT AUTO_INCREMENT PRIMARY KEY,

    role_name VARCHAR(100) NOT NULL UNIQUE,

    description TEXT,

    status ENUM('active', 'inactive')
        NOT NULL DEFAULT 'active',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;



CREATE TABLE IF NOT EXISTS categories (
    category_id INT AUTO_INCREMENT PRIMARY KEY,

    category_name VARCHAR(100) NOT NULL UNIQUE,

    description TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;



CREATE TABLE IF NOT EXISTS topics (
    topic_id INT AUTO_INCREMENT PRIMARY KEY,

    category_id INT NOT NULL,

    topic_name VARCHAR(150) NOT NULL,

    description TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_topics_category
        FOREIGN KEY (category_id)
        REFERENCES categories(category_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    UNIQUE KEY unique_category_topic
        (category_id, topic_name)
) ENGINE=InnoDB;



CREATE TABLE IF NOT EXISTS questions (
    question_id INT AUTO_INCREMENT PRIMARY KEY,

    category_id INT NOT NULL,

    topic_id INT NOT NULL,

    question_text TEXT NOT NULL,

    question_type ENUM('mcq', 'text')
        NOT NULL DEFAULT 'mcq',

    difficulty ENUM('easy', 'medium', 'hard')
        NOT NULL DEFAULT 'medium',

    explanation TEXT,

    status ENUM('active', 'inactive', 'draft')
        NOT NULL DEFAULT 'active',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_questions_category
        FOREIGN KEY (category_id)
        REFERENCES categories(category_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT fk_questions_topic
        FOREIGN KEY (topic_id)
        REFERENCES topics(topic_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    INDEX idx_questions_category (category_id),
    INDEX idx_questions_topic (topic_id),
    INDEX idx_questions_difficulty (difficulty)
) ENGINE=InnoDB;




CREATE TABLE IF NOT EXISTS question_options (
    option_id INT AUTO_INCREMENT PRIMARY KEY,

    question_id INT NOT NULL,

    option_label CHAR(1) NOT NULL,

    option_text TEXT NOT NULL,

    is_correct BOOLEAN NOT NULL DEFAULT FALSE,

    CONSTRAINT fk_options_question
        FOREIGN KEY (question_id)
        REFERENCES questions(question_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    UNIQUE KEY unique_question_label
        (question_id, option_label),

    INDEX idx_options_question (question_id)
) ENGINE=InnoDB;



CREATE TABLE IF NOT EXISTS question_job_roles (
    question_id INT NOT NULL,

    job_role_id INT NOT NULL,

    PRIMARY KEY (question_id, job_role_id),

    CONSTRAINT fk_qjr_question
        FOREIGN KEY (question_id)
        REFERENCES questions(question_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_qjr_job_role
        FOREIGN KEY (job_role_id)
        REFERENCES job_roles(job_role_id)
        ON DELETE CASCADE
) ENGINE=InnoDB;



CREATE TABLE IF NOT EXISTS tests (
    test_id INT AUTO_INCREMENT PRIMARY KEY,

    test_name VARCHAR(150) NOT NULL,

    description TEXT,

    job_role_id INT NULL,

    category_id INT NULL,

    difficulty ENUM('easy', 'medium', 'hard')
        DEFAULT 'medium',

    duration_minutes INT NOT NULL DEFAULT 30,

    total_questions INT NOT NULL DEFAULT 10,

    status ENUM('active', 'inactive')
        NOT NULL DEFAULT 'active',

    created_by INT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_tests_job_role
        FOREIGN KEY (job_role_id)
        REFERENCES job_roles(job_role_id)
        ON DELETE SET NULL,

    CONSTRAINT fk_tests_category
        FOREIGN KEY (category_id)
        REFERENCES categories(category_id)
        ON DELETE SET NULL,

    CONSTRAINT fk_tests_creator
        FOREIGN KEY (created_by)
        REFERENCES users(user_id)
        ON DELETE SET NULL,

    INDEX idx_tests_role (job_role_id),
    INDEX idx_tests_category (category_id)
) ENGINE=InnoDB;



CREATE TABLE IF NOT EXISTS test_questions (
    test_question_id INT AUTO_INCREMENT PRIMARY KEY,

    test_id INT NOT NULL,

    question_id INT NOT NULL,

    question_order INT NOT NULL,

    marks DECIMAL(5,2) NOT NULL DEFAULT 1.00,

    negative_marks DECIMAL(5,2) NOT NULL DEFAULT 0.00,

    CONSTRAINT fk_tq_test
        FOREIGN KEY (test_id)
        REFERENCES tests(test_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_tq_question
        FOREIGN KEY (question_id)
        REFERENCES questions(question_id)
        ON DELETE RESTRICT,

    UNIQUE KEY unique_test_question
        (test_id, question_id),

    UNIQUE KEY unique_test_order
        (test_id, question_order)
) ENGINE=InnoDB;



CREATE TABLE IF NOT EXISTS test_attempts (
    attempt_id INT AUTO_INCREMENT PRIMARY KEY,

    user_id INT NOT NULL,

    test_id INT NOT NULL,

    attempt_number INT NOT NULL,

    status ENUM('in_progress', 'submitted', 'expired')
        NOT NULL DEFAULT 'in_progress',

    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    submitted_at DATETIME NULL,

    CONSTRAINT fk_attempt_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_attempt_test
        FOREIGN KEY (test_id)
        REFERENCES tests(test_id)
        ON DELETE RESTRICT,

    UNIQUE KEY unique_user_test_attempt
        (user_id, test_id, attempt_number),

    INDEX idx_attempt_user (user_id),
    INDEX idx_attempt_test (test_id)
) ENGINE=InnoDB;



CREATE TABLE IF NOT EXISTS user_answers (
    answer_id INT AUTO_INCREMENT PRIMARY KEY,

    attempt_id INT NOT NULL,

    question_id INT NOT NULL,

    selected_option_id INT NULL,

    answer_text TEXT NULL,

    is_correct BOOLEAN NULL,

    marks_obtained DECIMAL(5,2) DEFAULT 0.00,

    answered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_answers_attempt
        FOREIGN KEY (attempt_id)
        REFERENCES test_attempts(attempt_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_answers_question
        FOREIGN KEY (question_id)
        REFERENCES questions(question_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_answers_option
        FOREIGN KEY (selected_option_id)
        REFERENCES question_options(option_id)
        ON DELETE SET NULL,

    UNIQUE KEY unique_attempt_question
        (attempt_id, question_id)
) ENGINE=InnoDB;



CREATE TABLE IF NOT EXISTS test_results (
    result_id INT AUTO_INCREMENT PRIMARY KEY,

    attempt_id INT NOT NULL UNIQUE,

    total_questions INT NOT NULL DEFAULT 0,

    attempted_questions INT NOT NULL DEFAULT 0,

    correct_answers INT NOT NULL DEFAULT 0,

    incorrect_answers INT NOT NULL DEFAULT 0,

    unanswered_questions INT NOT NULL DEFAULT 0,

    total_marks DECIMAL(8,2) NOT NULL DEFAULT 0.00,

    obtained_marks DECIMAL(8,2) NOT NULL DEFAULT 0.00,

    percentage DECIMAL(5,2) NOT NULL DEFAULT 0.00,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_results_attempt
        FOREIGN KEY (attempt_id)
        REFERENCES test_attempts(attempt_id)
        ON DELETE CASCADE
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS ai_feedback (
    feedback_id INT AUTO_INCREMENT PRIMARY KEY,

    user_id INT NOT NULL,

    attempt_id INT NULL,

    question_id INT NULL,

    feedback_type ENUM(
        'answer_explanation',
        'study_plan',
        'mock_interview'
    ) NOT NULL,

    prompt_summary TEXT,

    response_text LONGTEXT NOT NULL,

    ai_provider VARCHAR(50),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_feedback_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_feedback_attempt
        FOREIGN KEY (attempt_id)
        REFERENCES test_attempts(attempt_id)
        ON DELETE SET NULL,

    CONSTRAINT fk_feedback_question
        FOREIGN KEY (question_id)
        REFERENCES questions(question_id)
        ON DELETE SET NULL,

    INDEX idx_feedback_user (user_id)
) ENGINE=InnoDB;



CREATE TABLE IF NOT EXISTS study_recommendations (
    recommendation_id INT AUTO_INCREMENT PRIMARY KEY,

    user_id INT NOT NULL,

    topic_id INT NULL,

    source_attempt_id INT NULL,

    priority ENUM('low', 'medium', 'high')
        NOT NULL DEFAULT 'medium',

    reason TEXT,

    recommended_action TEXT NOT NULL,

    generated_by ENUM('rules', 'ai')
        NOT NULL DEFAULT 'rules',

    status ENUM('pending', 'completed', 'dismissed')
        NOT NULL DEFAULT 'pending',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_recommendation_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_recommendation_topic
        FOREIGN KEY (topic_id)
        REFERENCES topics(topic_id)
        ON DELETE SET NULL,

    CONSTRAINT fk_recommendation_attempt
        FOREIGN KEY (source_attempt_id)
        REFERENCES test_attempts(attempt_id)
        ON DELETE SET NULL,

    INDEX idx_recommendation_user (user_id)
) ENGINE=InnoDB;



INSERT IGNORE INTO job_roles
(job_role_id, role_name, description)
VALUES
(1, 'Frontend Developer',
 'Develops user interfaces and frontend applications'),

(2, 'Backend Developer',
 'Develops server-side applications and APIs'),

(3, 'Full Stack Developer',
 'Works with frontend and backend technologies'),

(4, 'Java Developer',
 'Develops applications using Java'),

(5, 'Python Developer',
 'Develops applications using Python');



INSERT IGNORE INTO categories
(category_id, category_name, description)
VALUES
(1, 'Aptitude',
 'Quantitative aptitude and logical reasoning'),

(2, 'Technical',
 'Programming and computer science concepts'),

(3, 'HR',
 'Human resources and behavioral interview questions');



INSERT IGNORE INTO topics
(topic_id, category_id, topic_name, description)
VALUES
(1, 1, 'Quantitative Aptitude',
 'Mathematical and numerical reasoning'),

(2, 1, 'Logical Reasoning',
 'Logical thinking and problem solving'),

(3, 2, 'JavaScript',
 'JavaScript programming concepts'),

(4, 2, 'DBMS',
 'Database management system concepts'),

(5, 3, 'Personal Introduction',
 'Personal introduction interview questions'),

(6, 3, 'Personal Strengths',
 'Questions about strengths and abilities');



INSERT IGNORE INTO questions
(
    question_id,
    category_id,
    topic_id,
    question_text,
    question_type,
    difficulty,
    explanation,
    status
)
VALUES

(
    1, 1, 1,
    'What is 25 percent of 200?',
    'mcq',
    'easy',
    '25 percent of 200 is 50.',
    'active'
),

(
    2, 1, 2,
    'Which number comes next: 2, 4, 6, 8, ?',
    'mcq',
    'easy',
    'The sequence increases by 2. The next number is 10.',
    'active'
),

(
    3, 2, 3,
    'What is JavaScript?',
    'mcq',
    'easy',
    'JavaScript is a programming language used to create interactive web applications.',
    'active'
),

(
    4, 2, 4,
    'What is the primary purpose of a DBMS?',
    'mcq',
    'easy',
    'A DBMS helps store, manage and retrieve data.',
    'active'
),

(
    5, 3, 5,
    'Tell me about yourself.',
    'text',
    'easy',
    'Introduce your education, skills, projects and career interests.',
    'active'
),

(
    6, 3, 6,
    'What are your strengths?',
    'text',
    'easy',
    'Explain your strengths with relevant examples.',
    'active'
);



INSERT IGNORE INTO question_options
(option_id, question_id, option_label, option_text, is_correct)
VALUES

-- Question 1
(1, 1, 'A', '25', FALSE),
(2, 1, 'B', '50', TRUE),
(3, 1, 'C', '75', FALSE),
(4, 1, 'D', '100', FALSE),

-- Question 2
(5, 2, 'A', '9', FALSE),
(6, 2, 'B', '10', TRUE),
(7, 2, 'C', '12', FALSE),
(8, 2, 'D', '14', FALSE),

-- Question 3
(9, 3, 'A', 'Database', FALSE),
(10, 3, 'B', 'Programming language', TRUE),
(11, 3, 'C', 'Operating system', FALSE),
(12, 3, 'D', 'Web browser', FALSE),

-- Question 4
(13, 4, 'A', 'Edit images', FALSE),
(14, 4, 'B', 'Manage data', TRUE),
(15, 4, 'C', 'Play videos', FALSE),
(16, 4, 'D', 'Create animations', FALSE);



INSERT IGNORE INTO question_job_roles
(question_id, job_role_id)
VALUES

-- Aptitude questions
(1, 1),
(1, 2),
(1, 3),
(1, 4),
(1, 5),

(2, 1),
(2, 2),
(2, 3),
(2, 4),
(2, 5),

-- JavaScript question
(3, 1),
(3, 3),

-- DBMS question
(4, 1),
(4, 2),
(4, 3),
(4, 4),
(4, 5),

-- HR questions
(5, 1),
(5, 2),
(5, 3),
(5, 4),
(5, 5),

(6, 1),
(6, 2),
(6, 3),
(6, 4),
(6, 5);



INSERT IGNORE INTO tests
(
    test_id,
    test_name,
    description,
    job_role_id,
    category_id,
    difficulty,
    duration_minutes,
    total_questions,
    status
)
VALUES
(
    1,
    'Full Stack Developer - Sample Test',
    'A sample test containing aptitude and technical questions.',
    3,
    NULL,
    'easy',
    15,
    4,
    'active'
);



INSERT IGNORE INTO test_questions
(
    test_id,
    question_id,
    question_order,
    marks,
    negative_marks
)
VALUES
(1, 1, 1, 1.00, 0.00),
(1, 2, 2, 1.00, 0.00),
(1, 3, 3, 1.00, 0.00),
(1, 4, 4, 1.00, 0.00);