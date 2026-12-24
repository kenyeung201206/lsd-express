/**
 * Append a failure to data/problems.json (§9 self-repair). The self-repair routine reads this file after each push.
 * Env: STEP (which step failed), LOG (file whose last lines are the error), MESSAGE (optional text). Never put secrets in logs.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Problem } from '../src/lib/schemas';
import { z } from 'zod';

const file = 'data/problems.json';
const problems = z.array(Problem).parse(existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []);
const step = process.env.STEP ?? 'unknown';
const log = process.env.LOG && existsSync(process.env.LOG) ? readFileSync(process.env.LOG, 'utf8').trim().split('\n').slice(-8).join('\n') : '';
const error = (process.env.MESSAGE ?? log ?? 'no details').slice(0, 1500) || 'no details';
const now = new Date().toISOString();
const id = `${step}:${error.split('\n')[0]!.slice(0, 60)}`;
const p = problems.find((x) => x.id === id && x.status !== 'fixed');
if (p) { p.lastSeen = now; p.count++; } else problems.push({ id, firstSeen: now, lastSeen: now, count: 1, step, error, status: 'open' });
writeFileSync(file, JSON.stringify(problems, null, 2) + '\n');
console.log(`recorded problem: ${id}`);
