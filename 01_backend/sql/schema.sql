
CREATE TABLE users(
    id SERIAL PRIMARY KEY,
    student_code TEXT NOT NULL UNIQUE ,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL ,
    phone TEXT,
    major TEXT NOT NULL CHECK(major IN ('CNTT','ATTT','DTVT')),
    class_name TEXT NOT NULl,
    admission_year INTEGER NOT NULL CHECK(admission_year between 2000 and 2100),
    role TEXT NOT NULL DEFAULT 'student' CHECK (role IN('student' ,'admin')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN('active' ,'locked' , 'pending')),
    created_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE grades(
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE ,
    course_code TEXT NOT NULL,
    course_name TEXT NOT NULL,
    credits INTEGER NOT NULL CHECK (credits BETWEEN 1 AND 6),
    attempt INTEGER NOT NULL DEFAULT 1 CHECK (attempt >=1),
    score10 NUMERIC(3,1) NOT NULL CHECK (score10 BETWEEN 0 AND 10),
    is_final BOOLEAN NOT NULL DEFAULT FALSE ,
    created_at TIMESTAMP NOT NULL DEFAULT now(),
    UNIQUE(user_id, course_code , attempt)
);
CREATE TABLE IF NOT EXISTS gpa_snapshots ( --IF NOT EXISTS kiểm tra an toàn nếu có bảng rồi thì bỏ qua chứ không báo lỗi
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, -- on delet cascase , ở đây dùng khóa ngoại lấy user_id
  -- của bảng users nếu users bị xóa thì các thuộc tính khác của bảng này cũng xóa theo tránh dữ liệu mồ côi
  courses JSONB NOT NULL, --JSONB là kiểu dữ liệu của postgre sql
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS news (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    summary TEXT,
    category TEXT NOT NULL,
    image_url text,
    published_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE saved_marked_news (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    news_id INTEGER NOT NULL REFERENCES news(id) ON DELETE CASCADE,
    saved BOOLEAN NOT NULL DEFAULT false ,
    marked BOOLEAN NOT NULL DEFAULT false,
    PRIMARY KEY (user_id , news_id) 
);
CREATE TABLE schedule (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE ,
    subject VARCHAR(150) NOT NULL ,
    room VARCHAR(150), 
    start_period SMALLINT NOT NULL CHECK (start_period BETWEEN 1 AND 12),
    end_period SMALLINT NOT NULL CHECK (end_period BETWEEN 1 AND 12),
    day_of_week SMALLINT NOT NULL CHECK(day_of_week BETWEEN 2 AND 6),
    valid_from   DATE NOT NULL,
    valid_to    DATE NOT NULL,
    note TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT now(),
    CHECK (end_period >= start_period AND end_period - start_period <= 5),
    CHECK (valid_to >= valid_from)
);
CREATE TABLE documents (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, /*xóa 1 user thì các quan hệ đi cùng cũng bị xóa */
    title TEXT NOT NULL,
    description TEXT,
    url TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'other' CHECK (category IN('it' , 'security' ,'electronics' , 'general' , 'other')),
    created_at TIMESTAMP NOT NULL DEFAULT now(),
    updated_at TIMESTAMP,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN('approved' , 'rejected' ,'pending')),
    reject_reason TEXT
);
CREATE TABLE saved_documents(
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE ,
    document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    save BOOLEAN NOT NULL DEFAULT false,
    PRIMARY KEY (user_id , document_id)
);
ALTER TABLE news 
ADD COLUMN IF NOT EXISTS source_name TEXT ,
ADD COLUMN IF NOT EXISTS source_url TEXT UNIQUE ,
ADD COLUMN IF NOT EXISTS attachment_url TEXT,
ADD COLUMN IF NOT EXISTS is_visible BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS fetched_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE news
ALTER COLUMN published_at TYPE TIMESTAMPTZ