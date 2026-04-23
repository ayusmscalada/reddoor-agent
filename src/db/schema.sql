-- Minimal Supabase Schema for REDDoor MVP

-- 1. Users
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE NOT NULL,
  role TEXT CHECK (role IN ('host', 'partner')),
  couple_id UUID, -- FK to couples
  band_level INT DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Couples
CREATE TABLE couples (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  host_id UUID REFERENCES users(id),
  partner_id UUID REFERENCES users(id),
  relationship_type TEXT,
  relationship_length TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Note: Add couple_id foreign key constraint to users after couples table is created
ALTER TABLE users ADD CONSTRAINT fk_user_couple FOREIGN KEY (couple_id) REFERENCES couples(id);

-- 3. Wishes
CREATE TABLE wishes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) NOT NULL,
  wish_text TEXT NOT NULL,
  wish_type TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Experiences
CREATE TABLE experiences (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  couple_id UUID REFERENCES couples(id) NOT NULL,
  host_letter TEXT,
  partner_letter TEXT,
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. Morning After Feedback
CREATE TABLE morning_after (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  experience_id UUID REFERENCES experiences(id) NOT NULL,
  user_id UUID REFERENCES users(id) NOT NULL,
  moment_remembered TEXT,
  too_much BOOLEAN DEFAULT FALSE,
  wished_more BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
