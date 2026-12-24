/* Updated 25 Dec 2026. Past events removed; only upcoming or still-running listings kept.
   Sources: Internshala, Devpost, HackerNoon, aicommunitydays.ai, happeningnext, Masai, and the official ICPC India sites.
   Deadlines can be extended: always confirm on the organiser's page.
   t: hackathon | icpc | contest   s/e: event start/end   d: registration (or submission) deadline
   tba: finale date not announced   rec: recurring, no fixed date */
const DP = ['Devpost', 'https://devpost.com/hackathons'];
const IS = ['Internshala', 'https://internshala.com/competitions/'];
const EN = ['eventnews.in', 'https://eventnews.in/upcoming-hackathons-in-india-2026/'];
const HN = ['HackerNoon', 'https://hackernoon.com/12-hackathons-worth-your-fall-and-winter'];
const AI = ['aicommunitydays.ai', 'https://aicommunitydays.ai/hackathon'];
const HP = ['happeningnext', 'https://happeningnext.com/'];
const MS = ['Masai', 'https://www.masaischool.com/resources/student-hackathons-2027-india'];
const ev = (src, o) => ({ v: src[0], u: src[1], m: 'Online', f: 'Free', ...o });

export const EVENTS = [
  /* ---- Upcoming: January to March 2027 ---- */
  ev(IS, { id: 'afterhours-2027', t: 'hackathon', n: 'AFTERHOURS.exe 2027', o: 'HackIndia Originals with CBIT Hyderabad', v: 'Internshala', u: 'https://internshala.com/competitions/afterhoursexe-2027/', m: 'Check page', s: '2027-01-22', e: '2027-01-23', d: '2027-01-05', i: 'National-level 24-hour overnight hackathon. Registration closes 5 Jan; the event runs 22 Jan 9 AM to 23 Jan 12 PM IST.' }),
  ev(IS, { id: 'aicni-goa-2027', t: 'hackathon', n: 'AICNI Goa AI Hackathon 2027', o: 'AICNI', v: 'Internshala', u: 'https://internshala.com/competitions/aicni-goa-ai-hackathon-2027/', m: 'Check page', s: '2027-01-09', e: '2027-01-10', f: 'Paid, see page', i: 'AI build. Hacking begins 9 Jan at 12 PM IST; project submission and winners on 10 Jan.' }),
  ev(IS, { id: 'kitbreeze-2027', t: 'hackathon', n: 'KitBreeze All-India AI & Tech Hackathon 2027', o: 'KitBreeze Technologies', v: 'Internshala', u: 'https://internshala.com/competitions/kitbreeze-all-india-ai-tech-hackathon-2027/', m: 'Check page', s: '2027-01-01', e: '2027-01-19', d: '2027-01-05', i: 'Four rounds: case study (1–5 Jan), video pitch (7–10 Jan), architecture blueprint (12–15 Jan), then a 48-hour live build (17–19 Jan).' }),
  ev(IS, { id: 'converge-2027', t: 'hackathon', n: 'CONVERGE 2027: National Level Hackathon', o: 'E-Cell, IIT Tirupati', v: 'Internshala', u: 'https://internshala.com/competitions/converge-2027-national-level-hackathon/', m: 'On-site', p: 'IIT Tirupati, Tirupati', s: '2027-01-29', e: '2027-01-30', d: '2027-01-20', f: '₹1,000 per participant', i: 'Open to students from colleges across India. Accommodation registration opens 10 Jan.' }),
  ev(HN, { id: 'united-hacks-v8', t: 'hackathon', n: 'United Hacks V8', o: 'United Hacks', s: '2027-01-08', e: '2027-01-10', f: 'Check page', i: 'Student-led hackathon open to everyone aged 13 and above. Projects are built online.' }),
  ev(AI, { id: 'aicd-2027', t: 'hackathon', n: 'AICD Global Hackathon 2027: App + Agent', o: 'AI Community Days', s: '2027-01-16', e: '2027-04-24', d: '2027-01-05', i: 'Build an app with an AI agent that runs inside it. Team applications close 5 Jan; national shortlists are announced 10 Jan.' }),
  ev(HP, { id: 'mamba-delhi', t: 'hackathon', n: 'Mamba Meets Delhi', o: 'Listed on happeningnext', m: 'On-site', p: 'Delhi', s: '2027-01-23', f: 'Approval required', i: 'In-person hackathon from 10:00 to 20:00 with lunch and dinner. Bring your laptop and charger; seats are limited.' }),
  ev(MS, { id: 'hacksprint-3', t: 'hackathon', n: 'Hacksprint 3.0', o: 'Hacksprint', s: '2027-01-29', i: 'Online hackathon listed for 29 Jan 2027. Check the organiser page for the rules.' }),
  ev(MS, { id: 'innerve-11', t: 'hackathon', n: 'Innerve 11.0', o: 'Innerve', m: 'On-site', s: '2027-01-29', i: 'Offline hackathon listed for 29 Jan 2027. Check the organiser page for the venue.' }),
  ev(DP, { id: 'developerweek-2027', t: 'hackathon', n: 'DeveloperWeek 2027 Hackathon', o: 'DeveloperWeek', m: 'Hybrid', p: 'Santa Clara, CA, and online', s: '2027-01-25', e: '2027-02-11', f: 'Check page', i: 'Build online from 25 Jan to 11 Feb, with in-person finals at Santa Clara Convention Center on 10–11 Feb. Pre-registration required on Devpost.' }),
  ev(DP, { id: 'twilio-voice-ai', t: 'hackathon', n: 'Twilio Voice AI Hackathon', o: 'Twilio', d: '2027-01-25', pr: '$30,000', i: 'Build AI agents that people can talk to. Submissions close 25 Jan 2027.' }),
  ev(IS, { id: 'hacksaigon-2027', t: 'hackathon', n: 'HackSaigon: Innovation Sprint 2027', o: 'HackSaigon', v: 'Internshala', u: 'https://internshala.com/competitions/hacksaigon-innovation-sprint/', s: '2027-02-19', e: '2027-02-21', d: '2027-02-01', i: '36-hour international online sprint on supply-chain problems. Open to undergraduates and recent graduates aged 18+. Registration opens 15 Dec 2026.' }),
  ev(MS, { id: 'diversion-2k27', t: 'hackathon', n: 'Diversion 2k27', o: 'Diversion', m: 'On-site', s: '2027-03-06', i: 'Offline hackathon listed for 6 Mar 2027. Check the organiser page for details.' }),

  /* ---- Still running or closing soon ---- */
  ev(EN, { id: 'chainshift', t: 'hackathon', n: 'ChainShift 2026: Web3 Hackathon', o: 'ChainShift', d: '2026-12-16', s: '2026-12-18', e: '2026-12-27', f: 'Free (₹999/team for Round 2)', i: 'Build 18 to 26 Dec, pitch 27 Dec, results 30 Dec.' }),
  ev(DP, { id: '305codefest', t: 'hackathon', n: '305 CodeFest: December 2026', o: 'ColorStack at FIU', d: '2026-12-31', i: 'Open online CodeFest on Devpost.' }),

  /* ---- ICPC and national events ---- */
  { id: 'sih-2026', t: 'hackathon', n: 'Smart India Hackathon 2026: Grand Finale', o: 'Ministry of Education Innovation Cell + AICTE', v: 'sih.gov.in', u: 'https://sih.gov.in/', m: 'On-site', p: 'Nodal centres across India', tba: true, d: '2026-10-09', f: 'Free', pr: 'Government-backed awards', i: '36-hour non-stop finale in December 2026. Idea submission closed on 9 Oct, and exact finale dates are not published yet.' },
  { id: 'icpc-amritapuri', t: 'icpc', n: 'ICPC Amritapuri Regional 2026 (onsite)', o: 'ICPC Asia West · Amrita', v: 'amritaicpc.in', u: 'https://amritaicpc.in/', m: 'On-site', p: 'Kollam, Bengaluru, Coimbatore, Mysuru', d: '2026-09-25', s: '2027-01-01', e: '2027-01-02', f: '₹1,500 per team (preliminary)', pr: '₹3 lakh pool · 350+ onsite slots', i: 'Registration closed. Onsite shortlist was due by 15 Oct; 20 slots are reserved for women teams.' },
  { id: 'icpc-westcont', t: 'icpc', n: 'ICPC Asia West Continent Championship', o: 'ICPC Asia West', v: 'wc.indiaicpc.in', u: 'https://wc.indiaicpc.in/', m: 'On-site', p: 'By invitation', s: '2027-03-20', e: '2027-03-21', f: 'Invite only', i: 'Top teams from the regional sites (Amritapuri, Chennai, Kanpur, Mathura and others) qualify for the World Finals path.' },

  /* ---- Recurring practice contests ---- */
  { id: 'lc-weekly', t: 'contest', rec: true, n: 'LeetCode Weekly and Biweekly Contests', o: 'LeetCode', v: 'LeetCode', u: 'https://leetcode.com/contest/', m: 'Online', f: 'Free', i: 'Standing contests every week. Good practice before ICPC rounds.' },
  { id: 'cf-rounds', t: 'contest', rec: true, n: 'Codeforces Rounds', o: 'Codeforces', v: 'Codeforces', u: 'https://codeforces.com/contests', m: 'Online', f: 'Free', i: 'Rated rounds several times a month. Check the contest page for the next start time.' },
  { id: 'cc-starters', t: 'contest', rec: true, n: 'CodeChef Starters', o: 'CodeChef', v: 'CodeChef', u: 'https://www.codechef.com/contests', m: 'Online', f: 'Free', i: 'Weekly rated contests for all levels.' },
];
