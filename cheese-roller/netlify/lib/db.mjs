import { getDatabase } from '@netlify/database';

let db;
// Every query here is fixed text with $1, $2... values, so nothing a player types can become part of it.
export async function q(text, values = []) { db ??= getDatabase(); return db.sql.unsafe(text, values, { rowMode: 'object' }); }
