import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database(path.join(__dirname, 'meetsense.db'));

// Initialize tables
db.exec(`
  CREATE TABLE IF NOT EXISTS meetings (
    id TEXT PRIMARY KEY,
    title TEXT,
    date TEXT,
    duration TEXT,
    status TEXT,
    summary TEXT,
    sentiment TEXT,
    raw_transcript TEXT
  );

  CREATE TABLE IF NOT EXISTS transcript_entries (
    id TEXT PRIMARY KEY,
    meeting_id TEXT,
    speaker TEXT,
    text TEXT,
    timestamp TEXT,
    importance TEXT,
    FOREIGN KEY(meeting_id) REFERENCES meetings(id)
  );

  CREATE TABLE IF NOT EXISTS action_items (
    id TEXT PRIMARY KEY,
    meeting_id TEXT,
    task TEXT,
    priority TEXT,
    status TEXT,
    responsible TEXT,
    FOREIGN KEY(meeting_id) REFERENCES meetings(id)
  );
`);

export default db;
