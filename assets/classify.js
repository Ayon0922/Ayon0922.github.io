/**
 * classify.js — reference-set cell classifier for the roster importer.
 *
 * The spreadsheet stores everything as text, so we cannot trust column types.
 * Instead we resolve each cell against strong reference types, in priority order:
 *
 *   1. known STAFF name  (constant list, fuzzy token match)
 *   2. known CARD number (from the sheet's bottom-section inventory)
 *   3. a DATE            (many messy formats)
 *   4. else -> REASON / free text, or UNCLASSIFIED (flagged)
 *
 * Browser copy of import/classify.js from github.com/Ayon0922/temp-card-tracker.
 * The matching logic is unchanged; staff and cards here are made up.
 */

'use strict';
(() => {

const DEFAULT_YEAR = 2026;

// Canonical staff list. The sheet uses first names / nicknames; we match by token.
// Placeholder names only.
const STAFF_EXAMPLE = [
    'Alex Rivera', 'Jordan Lee', 'Sam Ravi Patel', 'Taylor Kim', 'Morgan Diaz',
    'Casey Nguyen', 'Jamie Brooks', 'Riley Santos', 'Avery Chen', 'Drew Okafor',
    'Robin Silva', 'Ayon Rahman', 'Cameron Ali', 'Devon Torres', 'Quinn Adeyemi',
];
const STAFF_CANONICAL = STAFF_EXAMPLE;

// Common reason phrasings -> canonical label (kept loose; reason is free text).
const REASON_CANON = [
    [/lock\s*-?\s*out/i, 'Lockout'],
    [/lost.*(original|card)/i, 'Lost original card'],
    [/left.*(card|room|home)/i, 'Left card'],
    [/lenel|main card/i, 'Main card issue'],
];

// Written-out prefixes staff sometimes use instead of the card code.
const CARD_PREFIX_SYNONYMS = [[/^RESLIFE/i, 'RL'], [/^CONF\s*/i, 'CONF']];

const isBlank = v => v == null || String(v).trim() === '' ||
    ['nan', 'nat', 'none', 'null', 'false', '0', '0.0'].includes(String(v).trim().toLowerCase());

const clean = v => (isBlank(v) ? null : String(v).trim());

const tokenize = s => String(s).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(t => t.length >= 3);

// ─── STAFF ─────────────────────────────────────
function matchStaff(value, staffList = STAFF_CANONICAL) {
    const v = clean(value);
    if (!v) return { canonical: null, matched: false, reason: 'missing' };
    if (v.toUpperCase() === 'MISSING STAFF') return { canonical: 'MISSING STAFF', matched: false, reason: 'placeholder' };

    const vTokens = tokenize(v);
    let best = null, bestScore = 0;
    for (const canonical of staffList) {
        const cTokens = tokenize(canonical);
        const overlap = vTokens.filter(t => cTokens.includes(t)).length;
        if (overlap > bestScore) { bestScore = overlap; best = canonical; }
    }
    if (best && bestScore > 0) return { canonical: best, matched: true, reason: 'token-match' };
    return { canonical: v, matched: false, reason: 'unknown' };
}

// ─── CARD ──────────────────────────────────────
function normalizeCard(value) {
    const v = clean(value);
    if (!v) return { number: null, note: null, raw: null };
    // pull a parenthetical note like "(broken)"
    let note = null;
    const paren = v.match(/\(([^)]*)\)/);
    if (paren) note = paren[1].trim();
    let core = v.replace(/\([^)]*\)/g, '');
    for (const [re, rep] of CARD_PREFIX_SYNONYMS) core = core.replace(re, rep);
    const number = core.toUpperCase().replace(/[\s-]/g, '');
    return { number: number || null, note, raw: v };
}

// Does the text look like a card code at all (letters+digits)?
function looksLikeCard(value) {
    const v = clean(value);
    if (!v) return false;
    const compact = v.replace(/\([^)]*\)/g, '').toUpperCase().replace(/[\s-]/g, '');
    return /^[A-Z]{1,6}\d{3,6}$/.test(compact);
}

// Resolve a card cell against the known inventory (a Set of normalized numbers).
function resolveCard(value, inventory) {
    const { number, note, raw } = normalizeCard(value);
    if (!number) return { status: 'missing', number: null, note, raw };
    if (inventory.has(number)) return { status: 'ok', number, note, raw };
    // maybe a written-out synonym already applied but still not found -> suggest closest
    const suggestion = [...inventory].find(inv => inv.replace(/^[A-Z]+/, '') === number.replace(/^[A-Z]+/, ''));
    if (looksLikeCard(value)) return { status: 'unknown_card', number, note, raw, suggestion };
    return { status: 'not_a_card', number: null, note, raw };  // junk / words in card cell
}

// ─── DATE ──────────────────────────────────────
const pad = n => String(n).padStart(2, '0');
const MONTHS = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];

// True only for real calendar dates and times (rejects month 21, Feb 30, 25:00).
function isRealDateTime(y, mo, d, hh = 0, mi = 0, ss = 0) {
    const dt = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d)));
    return dt.getUTCFullYear() === Number(y) && dt.getUTCMonth() === Number(mo) - 1 &&
        dt.getUTCDate() === Number(d) && Number(hh) < 24 && Number(mi) < 60 && Number(ss) < 60;
}

function parseFlexibleDate(value) {
    const v = clean(value);
    if (!v) return { iso: null, kind: 'missing', raw: null };
    const low = v.toLowerCase();
    if (['unsure', 'unknown', 'n/a', 'tbd', '?'].includes(low)) return { iso: null, kind: 'unparseable', raw: v };

    // time only, e.g. "15:20:30.500000" or "3:05PM"  -> flag: no date
    if (/^\d{1,2}:\d{2}(:\d{2})?(\.\d+)?\s*(am|pm)?$/i.test(v)) return { iso: null, kind: 'time_only', raw: v };

    // ISO-ish "2026-06-10 18:05:30" (tolerate trailing junk/dot)
    let m = v.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) {
        const [_, y, mo, d, hh, mi, ss] = m;
        if (!isRealDateTime(y, mo, d, hh || 0, mi || 0, ss || 0)) return { iso: null, kind: 'unparseable', raw: v };
        const time = hh != null ? ` ${pad(hh)}:${mi}:${ss || '00'}` : '';
        return { iso: `${y}-${mo}-${d}${time}`, kind: hh != null ? 'datetime' : 'date', raw: v };
    }
    // US "6/19/2026" or "6/19/26" or "6/19" (assume DEFAULT_YEAR), optional time "6/12 - 3:05PM"
    m = v.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?:\s*[- ]\s*(\d{1,2}):(\d{2})\s*(am|pm)?)?/i);
    if (m) {
        let [_, mo, d, y, hh, mi, ap] = m;
        y = y ? (y.length === 2 ? 2000 + Number(y) : Number(y)) : DEFAULT_YEAR;
        let H = hh != null ? Number(hh) : null;
        if (H != null && ap) { const P = ap.toLowerCase() === 'pm'; if (P && H < 12) H += 12; if (!P && H === 12) H = 0; }
        if (!isRealDateTime(y, mo, d, H || 0, mi || 0)) return { iso: null, kind: 'unparseable', raw: v };
        const time = H != null ? ` ${pad(H)}:${mi}:00` : '';
        return { iso: `${y}-${pad(mo)}-${pad(d)}${time}`, kind: H != null ? 'datetime' : 'date', raw: v };
    }
    // "June 19 2026", "19 Jun"
    m = low.match(/(\d{1,2})?\s*([a-z]{3,})\.?\s*(\d{1,2})?,?\s*(\d{4})?/);
    if (m && MONTHS.includes(m[2].slice(0, 3))) {
        const mo = MONTHS.indexOf(m[2].slice(0, 3)) + 1;
        const d = m[3] || m[1] || '1';
        const y = m[4] || DEFAULT_YEAR;
        if (!isRealDateTime(y, mo, d)) return { iso: null, kind: 'unparseable', raw: v };
        return { iso: `${y}-${pad(mo)}-${pad(d)}`, kind: 'date', raw: v };
    }
    return { iso: null, kind: 'unparseable', raw: v };
}

// ─── generic single-cell classifier (for shifted-column detection) ──
function classifyValue(value, { staffList = STAFF_CANONICAL, inventory = new Set() } = {}) {
    if (isBlank(value)) return { type: 'blank' };
    const card = resolveCard(value, inventory);
    if (card.status === 'ok') return { type: 'card', value: card.number };
    const staff = matchStaff(value, staffList);
    if (staff.matched) return { type: 'staff', value: staff.canonical };
    const date = parseFlexibleDate(value);
    if (date.kind === 'datetime' || date.kind === 'date') return { type: 'date', value: date.iso };
    if (looksLikeCard(value)) return { type: 'card_like_unknown', value: card.number };
    return { type: 'text', value: clean(value) };
}

function canonReason(value) {
    const v = clean(value);
    if (!v) return null;
    for (const [re, label] of REASON_CANON) if (re.test(v)) return label;
    return v;
}

window.Roster = { classifyValue, parseFlexibleDate, normalizeCard, resolveCard, looksLikeCard };
})();
