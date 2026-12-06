import { DatabaseSync } from 'node:sqlite';
import { initialState, validateBackup } from '../shared/domain.mjs';
import { QUOTES, quoteDay } from '../shared/quotes.mjs';

function restoreActive(active, subjects) {
    const recoverable = active && typeof active.id === 'string' && subjects.some(subject => subject.id === active.subjectId) &&
        Number.isFinite(active.elapsedMs) && active.elapsedMs >= 0 && ['study', 'review', 'break'].includes(active.kind) &&
        Number.isFinite(active.targetSeconds) && Number.isFinite(active.startedAt);
    if (!recoverable) return null;
    // Recover the saved time without counting the period when the application was closed.
    return { ...active, note: typeof active.note === 'string' ? active.note : '', running: false };
}

export class Store {
    constructor(path) {
        this.db = new DatabaseSync(path);
        this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY CHECK (id=1), version INTEGER NOT NULL, body TEXT NOT NULL, updated_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS philosopher_quotes (id TEXT PRIMARY KEY, text TEXT NOT NULL, author TEXT NOT NULL, work TEXT NOT NULL, source TEXT NOT NULL, sort_order INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS quote_calendar (day TEXT PRIMARY KEY, quote_id TEXT NOT NULL REFERENCES philosopher_quotes(id));`);
        this.readStatement = this.db.prepare('SELECT body FROM app_state WHERE id=1');
        this.writeStatement = this.db.prepare('INSERT INTO app_state (id,version,body,updated_at) VALUES(1,1,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body,version=excluded.version,updated_at=excluded.updated_at');
        const insert = this.db.prepare('INSERT INTO philosopher_quotes (id,text,author,work,source,sort_order) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET text=excluded.text,author=excluded.author,work=excluded.work,source=excluded.source,sort_order=excluded.sort_order');
        this.db.exec('BEGIN');
        try {
            QUOTES.forEach((q, i) => insert.run(q.id, q.text, q.author, q.work, q.source, i));
            this.db.exec('COMMIT');
        }
        catch (error) {
            this.db.exec('ROLLBACK');
            throw error;
        }
        this.quotes = this.db.prepare('SELECT id,text,author,work,source FROM philosopher_quotes ORDER BY sort_order,id').all();
        this.dailyStatement = this.db.prepare('SELECT q.id,q.text,q.author,q.work,q.source FROM quote_calendar c JOIN philosopher_quotes q ON q.id=c.quote_id WHERE c.day=?');
        this.calendarStatement = this.db.prepare('INSERT INTO quote_calendar (day,quote_id) VALUES(?,?) ON CONFLICT(day) DO NOTHING');
        this.cachedQuote = null;
    }
    quoteOfDay(now = Date.now()) {
        const { date, ordinal } = quoteDay(now);
        if (this.cachedQuote?.date === date)
            return this.cachedQuote;
        let quote = this.dailyStatement.get(date);
        if (!quote) {
            let index = ((ordinal % this.quotes.length) + this.quotes.length) % this.quotes.length;
            const previous = new Date(now);
            previous.setDate(previous.getDate() - 1);
            if (this.dailyStatement.get(quoteDay(previous).date)?.id === this.quotes[index].id)
                index = (index + 1) % this.quotes.length;
            this.calendarStatement.run(date, this.quotes[index].id);
            quote = this.dailyStatement.get(date);
        }
        this.cachedQuote = Object.freeze({ ...quote, date });
        return this.cachedQuote;
    }
    read() {
        const row = this.readStatement.get();
        if (!row) return initialState();
        const raw = JSON.parse(row.body);
        const state = validateBackup(raw);
        state.active = restoreActive(raw.active, state.subjects);
        if (state.sessions.some(session => session.id === raw.lastStudyId && session.kind !== 'break')) {
            state.lastStudyId = raw.lastStudyId;
        }
        return state;
    }

    write(state) {
        this.writeStatement.run(JSON.stringify(state), Date.now());
    }

    close() {
        this.db.close();
    }
}
