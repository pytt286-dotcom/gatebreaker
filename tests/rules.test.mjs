// Security-rules tests against the real Firestore emulator.
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, collectionGroup, query } from 'firebase/firestore';
import fs from 'node:fs';

const rules = fs.readFileSync('./firestore.rules', 'utf8').replaceAll('COACH_EMAIL_HERE', 'coach@test.com');
const env = await initializeTestEnvironment({ projectId: 'demo-pt', firestore: { rules, host: '127.0.0.1', port: 8080 } });
await env.clearFirestore();

const coach = env.authenticatedContext('coachUid', { email: 'coach@test.com', email_verified: true }).firestore();
const fakeCoach = env.authenticatedContext('fake', { email: 'coach@test.com', email_verified: false }).firestore();
const A = env.authenticatedContext('alice', { email: 'a@x.com' }).firestore();
const B = env.authenticatedContext('bob', { email: 'b@x.com' }).firestore();
const S = env.authenticatedContext('stranger', { email: 's@x.com' }).firestore();
const anon = env.unauthenticatedContext().firestore();

let pass = 0, fail = 0;
async function t(name, p) {
  try { await p; pass++; console.log('  ok  ', name); }
  catch (e) { fail++; console.log('  FAIL', name, '—', e.message.split('\n')[0]); }
}

// coach setup
await t('coach writes invite code', assertSucceeds(setDoc(doc(coach, 'coachPrivate/settings'), { inviteCode: 'ARISE' })));
await t('unverified "coach" email is NOT coach', assertFails(setDoc(doc(fakeCoach, 'coachPrivate/settings'), { inviteCode: 'HACK' })));
await t('coach public card', assertSucceeds(setDoc(doc(coach, 'coach/profile'), { name: 'Pytt' })));
await t('client reads coach card', assertSucceeds(getDoc(doc(A, 'coach/profile'))));
await t('anon cannot read coach card', assertFails(getDoc(doc(anon, 'coach/profile'))));
await t('client cannot read invite code', assertFails(getDoc(doc(A, 'coachPrivate/settings'))));

// joining
await t('join with wrong invite fails', assertFails(setDoc(doc(S, 'clients/stranger'), { name: 'S', invite: 'nope' })));
await t('join without invite fails', assertFails(setDoc(doc(S, 'clients/stranger'), { name: 'S' })));
await t('stranger cannot write food before joining', assertFails(setDoc(doc(S, 'clients/stranger/days/2026-11-24'), { entries: {} })));
await t('alice joins with code (case-insensitive)', assertSucceeds(setDoc(doc(A, 'clients/alice'), { name: 'Alice', invite: 'arise', consentAt: 1 })));
await t('bob joins', assertSucceeds(setDoc(doc(B, 'clients/bob'), { name: 'Bob', invite: 'ARISE', consentAt: 1 })));
await t('join without privacy consent fails', assertFails(setDoc(doc(S, 'clients/stranger'), { name: 'S', invite: 'ARISE' })));
await t('alice cannot create a profile for someone else', assertFails(setDoc(doc(A, 'clients/eve'), { name: 'Eve', invite: 'ARISE' })));
await t('alice cannot change her invite field', assertFails(updateDoc(doc(A, 'clients/alice'), { invite: 'X' })));
await t('alice updates her profile', assertSucceeds(updateDoc(doc(A, 'clients/alice'), { deficit: 500 })));

// own channel
await t('alice logs food', assertSucceeds(setDoc(doc(A, 'clients/alice/days/2026-11-24'), { entries: { e1: { name: 'Rice', kcal: 200 } } })));
await t('alice writes note', assertSucceeds(setDoc(doc(A, 'clients/alice/notes/n1'), { body: 'hi' })));
await t('alice writes summary', assertSucceeds(setDoc(doc(A, 'clients/alice/summary/2026'), { days: {} })));
await t('alice writes status', assertSucceeds(setDoc(doc(A, 'clients/alice/status/client'), { lastActive: 1 })));
await t('alice reads own food', assertSucceeds(getDoc(doc(A, 'clients/alice/days/2026-11-24'))));

// privacy between clients
await t('bob CANNOT read alice profile', assertFails(getDoc(doc(B, 'clients/alice'))));
await t('bob CANNOT read alice food', assertFails(getDoc(doc(B, 'clients/alice/days/2026-11-24'))));
await t('bob CANNOT list alice notes', assertFails(getDocs(collection(B, 'clients/alice/notes'))));
await t('bob CANNOT write into alice channel', assertFails(setDoc(doc(B, 'clients/alice/notes/x'), { body: 'spy' })));
await t('bob CANNOT list all clients', assertFails(getDocs(collection(B, 'clients'))));
await t('bob CANNOT collection-group status', assertFails(getDocs(query(collectionGroup(B, 'status')))));
await t('bob CANNOT collection-group summary', assertFails(getDocs(query(collectionGroup(B, 'summary')))));
await t('bob CANNOT collection-group days', assertFails(getDocs(query(collectionGroup(B, 'days')))));
await t('bob CANNOT read alice plan', assertFails(getDoc(doc(B, 'plans/alice'))));
await t('anon CANNOT read alice', assertFails(getDoc(doc(anon, 'clients/alice/days/2026-11-24'))));

// plans (coach-only basis)
await t('coach sets alice plan', assertSucceeds(setDoc(doc(coach, 'plans/alice'), { metrics: [{ id: 'weight', freq: 'daily' }] })));
await t('alice reads her plan', assertSucceeds(getDoc(doc(A, 'plans/alice'))));
await t('alice CANNOT change her plan', assertFails(updateDoc(doc(A, 'plans/alice'), { metrics: [] })));
await t('alice CANNOT create her plan', assertFails(setDoc(doc(A, 'plans/bob'), { metrics: [] })));

// coach private notes
await t('coach writes private note', assertSucceeds(setDoc(doc(coach, 'coachNotes/alice'), { body: 'knee injury' })));
await t('alice CANNOT read coach private note', assertFails(getDoc(doc(A, 'coachNotes/alice'))));

// chat
await t('alice sends message as client', assertSucceeds(setDoc(doc(A, 'clients/alice/messages/m1'), { from: 'client', text: 'hi coach', at: 1 })));
await t('alice CANNOT impersonate coach', assertFails(setDoc(doc(A, 'clients/alice/messages/m2'), { from: 'coach', text: 'fake', at: 2 })));
await t('coach sends message', assertSucceeds(setDoc(doc(coach, 'clients/alice/messages/m3'), { from: 'coach', text: 'Session 5pm', at: 3 })));
await t('alice CANNOT delete coach message', assertFails(deleteDoc(doc(A, 'clients/alice/messages/m3'))));
await t('alice deletes own message', assertSucceeds(deleteDoc(doc(A, 'clients/alice/messages/m1'))));
await t('bob CANNOT read alice chat', assertFails(getDocs(collection(B, 'clients/alice/messages'))));
await t('message over 4000 chars rejected', assertFails(setDoc(doc(A, 'clients/alice/messages/m4'), { from: 'client', text: 'x'.repeat(4001), at: 4 })));

// v2 hardening
const img = 'data:image/jpeg;base64,' + 'A'.repeat(2000);
await t('alice uploads a real image', assertSucceeds(setDoc(doc(A, 'clients/alice/photos/p1'), { data: img, kind: 'food' })));
await t('photo that is not an image is rejected', assertFails(setDoc(doc(A, 'clients/alice/photos/p2'), { data: '<script>alert(1)</script>', kind: 'food' })));
await t('svg/html data URL rejected', assertFails(setDoc(doc(A, 'clients/alice/photos/p3'), { data: 'data:text/html;base64,PHNjcmlwdD4=', kind: 'food' })));
await t('photo over 1 MB rejected', assertFails(setDoc(doc(A, 'clients/alice/photos/p4'), { data: 'data:image/jpeg;base64,' + 'A'.repeat(1000001) })));
await t('junk subcollection rejected', assertFails(setDoc(doc(A, 'clients/alice/junk/x'), { a: 1 })));
await t('client cannot fake coach read receipt', assertFails(setDoc(doc(A, 'clients/alice/status/coach'), { chatReadAt: 1 })));
await t('client writes own chat status', assertSucceeds(setDoc(doc(A, 'clients/alice/status/chat'), { lastAt: 1 })));
await t('huge note rejected', assertFails(setDoc(doc(A, 'clients/alice/notes/big'), { body: 'x'.repeat(20001) })));
await t('profile without a name rejected', assertFails(updateDoc(doc(A, 'clients/alice'), { name: '' })));
await t('progress saved', assertSucceeds(setDoc(doc(A, 'clients/alice/progress/2026'), { items: {} })));
await t('coach collection-group progress', assertSucceeds(getDocs(query(collectionGroup(coach, 'progress')))));
await t('bob CANNOT collection-group progress', assertFails(getDocs(query(collectionGroup(B, 'progress')))));
await t('bob CANNOT read alice photo', assertFails(getDoc(doc(B, 'clients/alice/photos/p1'))));

// coach sees everything
await t('coach lists clients', assertSucceeds(getDocs(collection(coach, 'clients'))));
await t('coach collection-group status', assertSucceeds(getDocs(query(collectionGroup(coach, 'status')))));
await t('coach collection-group summary', assertSucceeds(getDocs(query(collectionGroup(coach, 'summary')))));
await t('coach reads alice food', assertSucceeds(getDoc(doc(coach, 'clients/alice/days/2026-11-24'))));
await t('coach edits alice note', assertSucceeds(setDoc(doc(coach, 'clients/alice/notes/n1'), { body: 'edited by coach' })));
await t('client cannot delete own profile', assertFails(deleteDoc(doc(A, 'clients/alice'))));

// ---- v3: chat replies, reactions, edits ----
await t('coach message for v3 tests', assertSucceeds(setDoc(doc(coach, 'clients/alice/messages/c1'), { from: 'coach', text: 'Eat more protein', at: 10 })));
await t('alice replies quoting a message', assertSucceeds(setDoc(doc(A, 'clients/alice/messages/r1'), { from: 'client', text: 'How much?', at: 11, re: { id: 'c1', from: 'coach', text: 'Eat more protein' } })));
await t('reply quote over 200 chars rejected', assertFails(setDoc(doc(A, 'clients/alice/messages/r2'), { from: 'client', text: 'x', at: 12, re: { id: 'c1', from: 'coach', text: 'y'.repeat(201) } })));
await t('unknown message fields rejected', assertFails(setDoc(doc(A, 'clients/alice/messages/r3'), { from: 'client', text: 'x', at: 13, rx: { coach: '👍' } })));
await t('alice reacts to coach message', assertSucceeds(updateDoc(doc(A, 'clients/alice/messages/c1'), { 'rx.client': '👍' })));
await t('coach reacts to alice message', assertSucceeds(updateDoc(doc(coach, 'clients/alice/messages/r1'), { 'rx.coach': '💪' })));
await t('alice CANNOT set the coach\'s reaction', assertFails(updateDoc(doc(A, 'clients/alice/messages/c1'), { 'rx.coach': '😂' })));
await t('alice CANNOT edit coach message text', assertFails(updateDoc(doc(A, 'clients/alice/messages/c1'), { text: 'Eat less protein', edited: 20 })));
await t('alice edits her own message', assertSucceeds(updateDoc(doc(A, 'clients/alice/messages/r1'), { text: 'How many grams?', edited: 21 })));
await t('alice CANNOT change who sent her message', assertFails(updateDoc(doc(A, 'clients/alice/messages/r1'), { from: 'coach' })));
await t('alice CANNOT change the time of a message', assertFails(updateDoc(doc(A, 'clients/alice/messages/r1'), { at: 1 })));
await t('coach edits own message', assertSucceeds(updateDoc(doc(coach, 'clients/alice/messages/c1'), { text: 'Eat more protein: 120 g', edited: 22 })));
await t('reaction must be short', assertFails(updateDoc(doc(A, 'clients/alice/messages/c1'), { 'rx.client': 'x'.repeat(20) })));
await t('bob CANNOT react in alice chat', assertFails(updateDoc(doc(B, 'clients/alice/messages/c1'), { 'rx.client': '👍' })));

// ---- v3: push notification markers + tokens ----
await t('alice drops a marker for her own channel', assertSucceeds(setDoc(doc(A, 'pushq/q1'), { uid: 'alice', kind: 'msg', from: 'client', at: 1, ref: 'r1' })));
await t('alice CANNOT drop a marker for bob', assertFails(setDoc(doc(A, 'pushq/q2'), { uid: 'bob', kind: 'msg', from: 'client', at: 1 })));
await t('alice CANNOT pretend a marker is from the coach', assertFails(setDoc(doc(A, 'pushq/q3'), { uid: 'alice', kind: 'plan', from: 'coach', at: 1 })));
await t('marker with text rejected (job builds the text itself)', assertFails(setDoc(doc(A, 'pushq/q4'), { uid: 'alice', kind: 'msg', from: 'client', at: 1, text: 'spam' })));
await t('unknown marker kind rejected', assertFails(setDoc(doc(A, 'pushq/q5'), { uid: 'alice', kind: 'other', from: 'client', at: 1 })));
await t('coach drops a marker for a client', assertSucceeds(setDoc(doc(coach, 'pushq/q6'), { uid: 'alice', kind: 'plan', from: 'coach', at: 1 })));
await t('nobody reads markers (not even the coach)', assertFails(getDoc(doc(coach, 'pushq/q6'))));
await t('stranger without a profile CANNOT drop markers', assertFails(setDoc(doc(S, 'pushq/q7'), { uid: 'stranger', kind: 'msg', from: 'client', at: 1 })));
await t('anon CANNOT drop markers', assertFails(setDoc(doc(anon, 'pushq/q8'), { uid: 'alice', kind: 'msg', from: 'client', at: 1 })));
await t('alice saves her push token', assertSucceeds(setDoc(doc(A, 'clients/alice/meta/push'), { tokens: { t1: { t: 'tok', at: 1 } }, prefs: { chat: true } }, { merge: true })));
await t('bob CANNOT read alice push token', assertFails(getDoc(doc(B, 'clients/alice/meta/push'))));
await t('alice saves her language (1.10, for Thai notifications)', assertSucceeds(setDoc(doc(A, 'clients/alice/meta/push'), { lang: 'th' }, { merge: true })));
await t('bob CANNOT change alice\'s language', assertFails(setDoc(doc(B, 'clients/alice/meta/push'), { lang: 'en' }, { merge: true })));
await t('coach saves his push token', assertSucceeds(setDoc(doc(coach, 'coachPrivate/push'), { tokens: { t2: { t: 'tok2', at: 1 } } }, { merge: true })));
await t('alice CANNOT read coach push token', assertFails(getDoc(doc(A, 'coachPrivate/push'))));
await t('alice CANNOT write the notifier state', assertFails(setDoc(doc(A, 'pushState/run'), { last: {} })));
await t('alice saves her colour theme', assertSucceeds(updateDoc(doc(A, 'clients/alice'), { theme: 'rose' })));
await t('alice saves her appearance', assertSucceeds(updateDoc(doc(A, 'clients/alice'), { look: { eq: { ring: 'thin', bg: 'stars' }, got: ['ring:thin', 'bg:stars'] } })));
await t('appearance cannot carry other data', assertFails(updateDoc(doc(A, 'clients/alice'), { look: { eq: {}, got: [], junk: 'x' } })));
await t('appearance list cannot be huge', assertFails(updateDoc(doc(A, 'clients/alice'), { look: { eq: {}, got: Array.from({ length: 500 }, (_, i) => 'x' + i) } })));
await t('appearance must be a map', assertFails(updateDoc(doc(A, 'clients/alice'), { look: 'x'.repeat(5000) })));
await t('bob cannot change alice\'s appearance', assertFails(updateDoc(doc(B, 'clients/alice'), { look: { eq: {}, got: [] } })));

// 1.11 training (meta/train + meta/wk{year}), profile pictures, coach picture
const wk = { items: { w1: { d: '2026-12-01', at: 1, name: 'Upper A', ex: [{ x: 'bench', s: [{ w: 60, r: 8 }] }] } } };
await t('alice saves her training plan', assertSucceeds(setDoc(doc(A, 'clients/alice/meta/train'), { plan: { type: 'ul', cycle: [] }, unit: 'kg', years: { 2026: true } })));
await t('alice saves a workout', assertSucceeds(setDoc(doc(A, 'clients/alice/meta/wk2026'), wk, { merge: true })));
await t('alice reads her workouts', assertSucceeds(getDoc(doc(A, 'clients/alice/meta/wk2026'))));
await t('bob CANNOT read alice\'s workouts', assertFails(getDoc(doc(B, 'clients/alice/meta/wk2026'))));
await t('bob CANNOT read alice\'s training plan', assertFails(getDoc(doc(B, 'clients/alice/meta/train'))));
await t('bob CANNOT write a workout for alice', assertFails(setDoc(doc(B, 'clients/alice/meta/wk2026'), wk, { merge: true })));
await t('stranger without a profile CANNOT save workouts', assertFails(setDoc(doc(S, 'clients/stranger/meta/wk2026'), wk)));
await t('coach reads alice\'s workouts', assertSucceeds(getDoc(doc(coach, 'clients/alice/meta/wk2026'))));
await t('coach logs a PT session for alice', assertSucceeds(setDoc(doc(coach, 'clients/alice/meta/wk2026'), { items: { w2: { d: '2026-12-02', at: 2, ex: [], by: 'coach' } } }, { merge: true })));
await t('coach edits alice\'s plan', assertSucceeds(setDoc(doc(coach, 'clients/alice/meta/train'), { plan: { type: 'fb', cycle: [], by: 'coach' } }, { merge: true })));
await t('alice saves her training summary for the roster', assertSucceeds(setDoc(doc(A, 'clients/alice/status/client'), { wk: { xp: 100, n: 1 } }, { merge: true })));
await t('alice saves her answer to the question of the day (1.16)', assertSucceeds(setDoc(doc(A, 'clients/alice/status/client'), { qz: { n: 1, r: 1, d: '2026-12-20', q: 'd1', v: 'a' } }, { merge: true })));
await t('bob CANNOT answer for alice', assertFails(setDoc(doc(B, 'clients/alice/status/client'), { qz: { n: 9 } }, { merge: true })));
await t('coach saves his client order (1.16)', assertSucceeds(setDoc(doc(coach, 'coachPrivate/settings'), { order: ['alice', 'bob'], pins: ['bob'] }, { merge: true })));
await t('client CANNOT read or change the coach\'s order', assertFails(setDoc(doc(A, 'coachPrivate/settings'), { order: ['alice'] }, { merge: true })));
await t('coach reads training summaries on the roster', assertSucceeds(getDocs(query(collectionGroup(coach, 'status')))));
await t('bob CANNOT collection-group meta (workouts)', assertFails(getDocs(query(collectionGroup(B, 'meta')))));
await t('alice sets a profile picture', assertSucceeds(setDoc(doc(A, 'clients/alice/photos/avatar'), { data: img, kind: 'avatar', date: '2026-12-01', at: 1 })));
await t('alice marks it on her profile', assertSucceeds(updateDoc(doc(A, 'clients/alice'), { av: 1 })));
await t('profile picture must be a real image', assertFails(setDoc(doc(A, 'clients/alice/photos/avatar'), { data: '<svg onload=alert(1)>', kind: 'avatar' })));
await t('bob CANNOT see alice\'s picture', assertFails(getDoc(doc(B, 'clients/alice/photos/avatar'))));
await t('coach sees alice\'s picture', assertSucceeds(getDoc(doc(coach, 'clients/alice/photos/avatar'))));
await t('alice removes her picture', assertSucceeds(deleteDoc(doc(A, 'clients/alice/photos/avatar'))));
await t('coach sets his picture', assertSucceeds(setDoc(doc(coach, 'coach/avatar'), { data: img, at: 1 })));
await t('clients see the coach picture', assertSucceeds(getDoc(doc(A, 'coach/avatar'))));
await t('client CANNOT change the coach picture', assertFails(setDoc(doc(A, 'coach/avatar'), { data: img, at: 2 })));
await t('anon CANNOT see the coach picture', assertFails(getDoc(doc(anon, 'coach/avatar'))));

console.log(`\n${pass} passed, ${fail} failed`);
await env.cleanup();
process.exit(fail ? 1 : 0);
