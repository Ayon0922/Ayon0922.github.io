/**
 * rules.js: the decision rules behind three of my projects, for the demos on this page.
 *
 *   Parking    github.com/Ayon0922/umbc-parking-system       check_reservation_overlap() in 02_routines.sql
 *   Workout    github.com/Ayon0922/workout-analytics-engine  compute_recommendation() in database.py
 *   MoneyMate  github.com/Ayon0922/moneymate                 index.html
 *
 * Parking and workout are translated from SQL and Python. MoneyMate's code is copied, with a
 * shorter merchant list and with the transactions and date passed in instead of read from the app.
 */

'use strict';
(() => {

/* ---------- Parking ---------- */

// The trigger's WHERE clause: same spot, and the two windows overlap.
// Bookings that only touch (one ends as the next starts) are allowed.
const findOverlap = (saved, r) => saved.find(o => o.spot === r.spot && r.start < o.end && r.end > o.start);

/* ---------- Workout ---------- */

const HEAVY = ['squat', 'deadlift', 'overhead press', 'military press'];
const repRange = lift => {
  const n = lift.toLowerCase();
  if (HEAVY.some(k => n.includes(k))) return [5, 8];
  if (n.includes('bench press') && n.includes('barbell') && !n.includes('incline') && !n.includes('decline')) return [5, 8];
  return [8, 12];
};
const e1rm = (weight, reps) => weight * (1 + reps / 30); // Epley formula

// Python's round(): halves go to the even neighbour
const roundEven = x => { const f = Math.floor(x), d = x - f; return d > .5 || (d === .5 && f % 2) ? f + 1 : f; };

const nextSet = ({ weight, reps, rpe }, [min, max]) => {
  if (rpe != null && rpe >= 9.5) return { rule: 'hold', weight, reps };
  if (reps < max) return { rule: 'rep', weight, reps: reps + 1 };
  return { rule: 'weight', weight: roundEven((weight + Math.max(weight * .05, 2.5)) / 2.5) * 2.5, reps: min };
};

/* ---------- MoneyMate ---------- */

const MERCHANT_ALIASES=[
 [/amazon|amzn/i,"Amazon"],[/apple\.?com|itunes/i,"Apple"],[/chipotle/i,"Chipotle"],
 [/uber\s*\*?\s*eats|ubereats/i,"Uber Eats"],[/uber\s*\*?\s*one/i,"Uber One"],[/\bubr\b|uber/i,"Uber"],[/lyft/i,"Lyft"],
 [/cinemark/i,"Cinemark"],[/\bamc\b/i,"AMC"],
 [/starbucks/i,"Starbucks"],[/dunkin/i,"Dunkin'"],[/mcdonald/i,"McDonald's"],[/taco bell/i,"Taco Bell"],
 [/chick.?fil|chickfil/i,"Chick-fil-A"],[/panda/i,"Panda Express"],[/popeye/i,"Popeyes"],[/domino/i,"Domino's"],
 [/shake shack/i,"Shake Shack"],[/wawa/i,"Wawa"],[/royal farm/i,"Royal Farms"],
 [/netflix/i,"Netflix"],[/spotify/i,"Spotify"],[/hulu/i,"Hulu"],[/disney/i,"Disney+"],[/grammarly/i,"Grammarly"],
 [/\bsteam\b/i,"Steam"],[/nintendo/i,"Nintendo"],[/playstation/i,"PlayStation"],
 [/walmart|wal-mart/i,"Walmart"],[/target/i,"Target"],[/giant/i,"Giant"],[/costco/i,"Costco"],[/dollar tree/i,"Dollar Tree"],
 [/whole foods/i,"Whole Foods"],[/trader joe/i,"Trader Joe's"],[/\bcvs\b/i,"CVS"],[/walgreen/i,"Walgreens"],
 [/nike/i,"Nike"],[/zara/i,"Zara"],[/uniqlo/i,"Uniqlo"],
 [/paypal/i,"PayPal"],[/cash app/i,"Cash App"],[/venmo/i,"Venmo"],
 [/bookstore/i,"Bookstore"],[/anthropic|claude/i,"Claude"],[/openai|chatgpt/i,"ChatGPT"],[/cursor/i,"Cursor"],
 [/charmpass/i,"CharmPass (MTA)"],[/baltimore gas|\bbge\b/i,"BGE"],[/doordash/i,"DoorDash"],[/weis markets/i,"Weis Markets"],
];
function displayName(note){
  const n=note||"";
  const z=n.match(/zelle payment (to|from)\s+(.+)/i);
  if(z)return "Zelle · "+z[2].split(/\s+/).slice(0,2).join(" ");
  if(/\batm\b/i.test(n))return /deposit/i.test(n)?"ATM deposit":/withdraw/i.test(n)?"ATM cash out":"ATM";
  if(/remote.*deposit|check deposit/i.test(n))return "Check deposit";
  for(const [rx,name] of MERCHANT_ALIASES)if(rx.test(n))return name;
  let d=n.replace(/^(tst\s*\*|sq\s*\*|pp\*+|paypal\s*\*|ppp\*|ck\*|pos debit|recurring\s+)/i,"") // strip POS-processor prefixes
         .replace(/\*.*/,"")            // drop ids after a remaining *
         .replace(/#?\d{3,}\S*/g,"")    // drop long numbers/ids
         .replace(/\b[A-Za-z]{2}\s*$/,"") // drop trailing state code
         .replace(/\s+/g," ").trim();
  d=d.split(/\s+/).slice(0,3).join(" ");
  return d||n;
}
const CAT_KEYWORDS=[
 ["food",["starbucks","dunkin","mcdonald","taco bell","chipotle","chick","shake shack","domino","panda","subway","pizza","cava","panera","wendy","five guys","kfc","popeye","wawa","sheetz","royal farm","cafe","restaurant","grill","kitchen","deli","sushi","thai","halal","biryani","uber eats","ubereats","doordash","grubhub","canteen","bakery"]],
 ["groceries",["giant","walmart","target","aldi","lidl","weis","safeway","costco","sam's","dollar tree","food lion","whole foods","trader joe","h mart","patel","grocer","lotte","shoppers"]],
 ["transport",["uber","lyft","shell","exxon"," bp ","marathon","sunoco"," gas","mta","transit","parking","amtrak","megabus","toll","e-zpass","ezpass","citgo","charmpass","mva","auto care","muffler","tire"]],
 ["bills",["apple.com","google","spotify","netflix","hulu","disney","prime","adobe","grammarly","icloud","t-mobile","tmobile","verizon","at&t","xfinity","comcast","insurance","rent","membership","chatgpt","openai","claude","anthropic","cursor","umbc"]],
 ["shopping",["amazon","amzn","ebay","nike","shein","best buy","gamestop","nintendo","playstation","steam","zara","uniqlo","temu","h&m","bookstore"]],
 ["goingout",["liquor","tavern","cinema","cinemark"," amc","brewing","lounge","ticket","bar ","events"]],
 ["health",["cvs","walgreen","rite aid","pharmacy","dental","clinic","hospital","gym","fitness"]],
];

// autoCategorize(), also saying why: seen before, learned words, or built-in words
function categorize(note, txns) {
  const n = (note || '').toLowerCase().trim(); if (!n) return null;
  const spend = txns.filter(t => t.type === 'expense' && t.note);
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0];
  const mem = {};
  spend.filter(t => t.note === note).forEach(t => { mem[t.cat] = (mem[t.cat] || 0) + 1; });
  if (top(mem)) return { cat: top(mem)[0], why: 'seen' };
  const words = Object.create(null);
  spend.filter(t => t.cat && t.cat !== 'transfer' && t.cat !== 'other').forEach(t =>
    (t.note.toLowerCase().match(/[a-z]{3,}/g) || []).forEach(w => { (words[w] = words[w] || {})[t.cat] = (words[w][t.cat] || 0) + 1; }));
  const score = {}, hits = (n.match(/[a-z]{3,}/g) || []).filter(w => words[w]);
  hits.forEach(w => { for (const c in words[w]) score[c] = (score[c] || 0) + words[w][c]; });
  const best = top(score);
  if (best && best[1] >= 2) return { cat: best[0], why: 'learned', word: hits.find(w => words[w][best[0]]) };
  for (const [cat, kws] of CAT_KEYWORDS) { const k = kws.find(k => n.includes(k)); if (k) return { cat, why: 'built in', word: k.trim() }; }
  return null;
}

// The month-end forecast from suggestions()
function forecast({ balance, spent, day, daysLeft }) {
  const burn = day > 0 ? spent / day : 0, end = balance - burn * daysLeft;
  const safe = daysLeft > 0 ? Math.max(0, balance) / daysLeft : 0;
  return { burn, end, safe, state: balance <= 0 ? 'empty' : end < 0 ? 'short' : end < balance * .15 ? 'tight' : 'good' };
}

const SUB_KW=/APPLE\.COM|MEMBERSHIP|SPOTIFY|NETFLIX|ADOBE|GRAMMARLY|ICLOUD|HULU|DISNEY\+|PRIME VIDEO|CHATGPT|OPENAI|CLAUDE|ANTHROPIC|UBER ?ONE|AMAZON LUNA|PATREON|YOUTUBE PREMIUM|CURSOR|XBOX|PLAYSTATION|NINTENDO/i;
function _mkey(note){return (note||"").toUpperCase().replace(/[^A-Z]/g,"").slice(0,14);}
function _gapStats(arr){
  arr.sort((a,b)=>a.date.localeCompare(b.date));
  const g=[];for(let i=1;i<arr.length;i++)g.push((new Date(arr[i].date)-new Date(arr[i-1].date))/864e5);
  if(!g.length)return {mean:0,sd:0};
  const mean=g.reduce((a,b)=>a+b,0)/g.length,sd=Math.sqrt(g.reduce((a,b)=>a+(b-mean)**2,0)/g.length);
  return {mean,sd};
}
function detectRecurring(txns, today){
  const cut=new Date(new Date(today)-180*864e5).toISOString().slice(0,10);
  const byMerch={},byMA={};
  txns.filter(t=>t.type==="expense"&&t.cat!=="transfer"&&t.note).forEach(t=>{
    const mk=_mkey(t.note);if(mk.length<3)return;
    (byMerch[mk]=byMerch[mk]||[]).push(t);
    (byMA[mk+"|"+Math.round(t.amount)]=byMA[mk+"|"+Math.round(t.amount)]||[]).push(t);
  });
  const subs=[],seen=new Set();
  // known subscription brands: bill irregularly, so use monthly average over last 6mo
  Object.values(byMerch).forEach(arr=>{
    if(!SUB_KW.test(arr[0].note))return;
    const recent=arr.filter(t=>t.date>=cut);
    if(new Set(recent.map(t=>t.date.slice(0,7))).size<3)return;
    const monthly=recent.reduce((s,t)=>s+t.amount,0)/6;
    const {mean,sd}=_gapStats(arr),last=arr[arr.length-1],reliable=sd<10&&mean>=25&&mean<=40;
    subs.push({name:last.note,cat:last.cat,monthly,count:recent.length,last:last.date,
      next:reliable?new Date(new Date(last.date).getTime()+mean*864e5).toISOString().slice(0,10):null});
    seen.add(_mkey(arr[0].note));
  });
  // unknown but strictly regular monthly fixed charge
  Object.values(byMA).forEach(arr=>{
    const mk=_mkey(arr[0].note);if(seen.has(mk)||arr.length<3)return;
    if(new Set(arr.map(t=>t.date.slice(0,7))).size<3)return;
    const {mean,sd}=_gapStats(arr);if(!(mean>=26&&mean<=35&&sd<6))return;
    const amts=arr.map(t=>t.amount).sort((a,b)=>a-b),med=amts[Math.floor(amts.length/2)],last=arr[arr.length-1];
    subs.push({name:last.note,cat:last.cat,monthly:med*(30/mean),count:arr.length,last:last.date,
      next:new Date(new Date(last.date).getTime()+mean*864e5).toISOString().slice(0,10)});
  });
  return subs.sort((a,b)=>b.monthly-a.monthly);
}

window.Rules = { findOverlap, repRange, e1rm, nextSet, displayName, categorize, forecast, detectRecurring };
})();
