/* All page copy lives here so components stay presentational. */

export const NAV_LINKS = [
  { href: '#workspaces', label: 'Workspaces' },
  { href: '#how', label: 'How it works' },
  { href: '#demo', label: 'Live demo' },
  { href: '#start', label: 'Get started' },
];

/* ---------- Hero ---------- */

export const HERO_SIDEBAR = [
  'Today',
  'KARNA',
  'Academics',
  'Resume Lab',
  'Opportunities',
  'Projects',
  'DSA',
];

export const HERO_CARDS = [
  { ac: '#1D4ED8', as: '#EFF6FF', tag: 'Career', title: '3 openings', text: 'New internships that match your profile.' },
  { ac: '#6D28D9', as: '#F5F3FF', tag: 'Study', title: '2 study blocks', text: 'Revision for Thursday\u2019s exam, scheduled.' },
  { ac: '#B45309', as: '#FFFBEB', tag: 'Build', title: '1 milestone due', text: 'Project demo is due Friday.' },
];

/* [time, text, class] */
export const HERO_LINES = [
  ['07:14', 'Exam date added: OS on Thursday. Building study blocks.', 't'],
  ['07:14', '3 internship openings match your skills.', 't'],
  ['07:15', 'Plan for today updated. Waiting for your OK.', 'ok'],
];

/* ---------- Workspaces carousel ---------- */

const img = (name) => `/assets/landing/${name}.webp`;

/*
 * panel.stats  -> three stat tiles   [value, label]
 * panel.rows   -> label/value rows   [label, value]
 * panel.meter  -> optional progress bar (0-100) shown under the rows
 */
export const SLIDES = [
  {
    ac: '#1D4ED8', as: '#EFF6FF',
    cat: 'CAREER', name: 'Internship Radar', kick: 'Opportunities',
    title: 'Find internships that fit you, then track every one.',
    body: 'OPAI keeps openings, applications, deadlines and follow-ups in a single pipeline, and weighs each role against your own profile and skills so you can see where you actually stand.',
    panel: {
      label: 'Opportunity pipeline',
      stats: [['8', 'Saved'], ['3', 'Applied'], ['2', 'Follow-ups due']],
      note: 'Fit check is based on the skills in your profile.',
    },
    img: img('stairs'), alt: 'Colorful steps climbing toward an open door',
  },
  {
    ac: '#6D28D9', as: '#F5F3FF',
    cat: 'STUDY', name: 'Academics Lab', kick: 'Academics',
    title: 'Syllabi and exam dates become daily study blocks.',
    body: 'Add a syllabus or an exam date and OPAI works backwards: topics, revision blocks and a plan that fits around the rest of your week.',
    panel: {
      label: 'Exam countdown',
      stats: [['9', 'Days to exam'], ['6', 'Study blocks'], ['3', 'Topics left']],
      note: 'Blocks land in today\u2019s plan automatically.',
    },
    img: img('research'), alt: 'Folders, magnifier and glass cubes floating over a warm backdrop',
  },
  {
    ac: '#047857', as: '#ECFDF5',
    cat: 'PLAN', name: 'Today', kick: 'Daily plan',
    title: 'A realistic plan for today, rebuilt when things change.',
    body: 'Deadlines, exams and reminders are merged into one plan for the day. Something slips? Tell KARNA and the plan updates around it.',
    panel: {
      label: 'Today\u2019s plan',
      rows: [['5 of 7 tasks done', '72%']],
      meter: 72,
      note: 'One list instead of five apps.',
    },
    img: img('time'), alt: 'Floating dashboards, checkmarks and reminders',
  },
  {
    ac: '#B45309', as: '#FFFBEB',
    cat: 'CAREER', name: 'Resume Lab', kick: 'Resume Lab',
    title: 'Tailor your master resume to any job description.',
    body: 'Keep one master resume. Paste a job description and OPAI reorders and rewrites it to match, using only what is really on your resume.',
    panel: {
      label: 'Tailoring check',
      rows: [['Keywords matched', '12 / 15'], ['Bullets reworded', '4'], ['Needs your review', '2']],
      note: 'You review every change before you use it.',
    },
    img: img('resume'), alt: 'Laptop surrounded by resume pages and checklists',
  },
  {
    ac: '#0F766E', as: '#F0FDFA',
    cat: 'BUILD', name: 'Project Mgmt', kick: 'Projects',
    title: 'Turn rough notes into milestones you can finish.',
    body: 'Describe the project in plain words. OPAI breaks it into milestones and tasks, and keeps them next to your classes and exams so nothing collides.',
    panel: {
      label: 'Project board',
      rows: [['Milestone 2 of 5', 'In progress'], ['Open tasks', '7'], ['Next deadline', 'Friday']],
      note: 'Milestones feed the daily plan.',
    },
    img: img('projects'), alt: 'Project boards, milestones and targets in isometric style',
  },
  {
    ac: '#1D4ED8', as: '#EFF6FF',
    cat: 'PRACTICE', name: 'DSA Sparring', kick: 'DSA',
    title: 'Practice algorithms with hints, not spoilers.',
    body: 'Work through a roadmap of problems, get nudges instead of answers, and keep your daily LeetCode streak visible.',
    panel: {
      label: 'Daily practice',
      stats: [['12', 'Day streak'], ['2', 'Today'], ['Trees', 'Next topic']],
      note: 'Hints first. Solutions only when you ask.',
    },
    img: img('code'), alt: 'Laptop with code and algorithm symbols',
  },
  {
    ac: '#6D28D9', as: '#F5F3FF',
    cat: 'ASSISTANT', name: 'KARNA AI', kick: 'KARNA',
    title: 'KARNA: ask in plain language, get the right workspace.',
    body: 'Tell KARNA what you need. It works out which workspace the request belongs to, pulls in your notes and plan, and proposes the change.',
    panel: {
      label: 'KARNA routing',
      rows: [['You said', '\u201cMove my DSA to tomorrow\u201d'], ['Routed to', 'Today + DSA'], ['Status', 'Waiting for approval']],
      note: 'Nothing important happens without your click.',
    },
    img: img('brain'), alt: 'Glowing glass brain made of colorful fibres',
  },
  {
    ac: '#0F766E', as: '#F0FDFA',
    cat: 'MEMORY', name: 'Your Docs', kick: 'Notes & files',
    title: 'Ask questions across your own notes and files.',
    body: 'Attach notes, slides and PDFs. OPAI retrieves the relevant parts so answers and plans are grounded in what you actually uploaded.',
    panel: {
      label: 'Your library',
      stats: [['24', 'Files'], ['6', 'Courses'], ['3', 'Projects']],
      note: 'Answers are drawn from your uploaded material.',
    },
    img: img('vault'), alt: 'A cluster of colorful glass cubes',
  },
  {
    ac: '#BE123C', as: '#FFF1F2',
    cat: 'NETWORK', name: 'Warm Outreach', kick: 'Outreach',
    title: 'Prepare outreach emails, send only what you approve.',
    body: 'Keep track of the people you are writing to. OPAI prepares tailored drafts and follow-up reminders. You read, edit, and decide.',
    panel: {
      label: 'Outreach queue',
      rows: [['Drafts ready', '3'], ['Follow-ups due', '2'], ['Sent without approval', '0']],
      note: 'Drafts never leave until you say so.',
    },
    img: img('network'), alt: 'Two people meeting on a round stage, ringed by floating envelopes and message cards',
  },
  {
    ac: '#B45309', as: '#FFFBEB',
    cat: 'ROUTINE', name: 'Daily Briefs', kick: 'Briefs',
    title: 'A short brief to start every day.',
    body: 'What is due, what changed, and what to do first, gathered in one short read so your morning begins with a plan instead of a scroll.',
    panel: {
      label: 'Morning brief',
      rows: [['Due today', '3'], ['Exams this week', '1'], ['New openings', '5']],
      note: 'Takes about two minutes to read.',
    },
    img: img('idea'), alt: 'A glowing glass light bulb',
  },
];

/* ---------- How it works ---------- */

export const STEPS = [
  {
    ac: '#1D4ED8', as: '#EFF6FF', icon: 'chat',
    label: 'Step 01', title: 'You ask',
    text: 'Type what you need in any workspace, in plain language. \u201cPlan my week around the OS exam.\u201d',
    tag: 'Plain language',
  },
  {
    ac: '#6D28D9', as: '#F5F3FF', icon: 'route',
    label: 'Step 02', title: 'KARNA routes',
    text: 'Your request goes to the right workspace: Today, Academics, Resume Lab, Opportunities, Projects or DSA.',
    tag: 'Intent routing',
  },
  {
    ac: '#047857', as: '#ECFDF5', icon: 'doc',
    label: 'Step 03', title: 'OPAI updates',
    text: 'Your notes and files are retrieved and your plan changes with them, so nothing lives in a separate tab.',
    tag: 'Your docs',
  },
  {
    ac: '#B45309', as: '#FFFBEB', icon: 'shield',
    label: 'Step 04', title: 'You approve',
    text: 'Nothing is sent or changed until you say so. Emails stay drafts. Plans are proposals. Your click decides.',
    tag: 'Always your call',
  },
];

/* ---------- Demo simulator ---------- */

/* log entries are [text, class] where class is 't' (working) or 'ok' (done) */
export const SCENARIOS = {
  study: {
    tab: 'Study',
    heading: 'Ask: \u201cPlan my week around the OS exam\u201d',
    badge: 'Study',
    ac: ['#6D28D9', '#F5F3FF'],
    description: 'KARNA reads your syllabus and exam date, counts the days left, and proposes revision blocks that fit around your classes and your project work.',
    metrics: [['Days to exam', '9'], ['Blocks proposed', '6'], ['Topics covered', '8 / 11']],
    log: [
      ['Read syllabus and exam date', 't'],
      ['Matched 11 topics to 9 days', 't'],
      ['Placed 6 study blocks around classes', 't'],
      ['Plan ready. Waiting for your approval', 'ok'],
    ],
    done: 'Approved. Study blocks added to today\u2019s plan.',
  },
  career: {
    tab: 'Career',
    heading: 'Ask: \u201cTailor my resume for this internship\u201d',
    badge: 'Career',
    ac: ['#1D4ED8', '#EFF6FF'],
    description: 'Paste a job description. OPAI compares it with your master resume, reorders what is relevant, and rewords bullets using only what you have really done.',
    metrics: [['Keywords matched', '12 / 15'], ['Bullets reworded', '4'], ['Flagged for review', '2']],
    log: [
      ['Parsed job description', 't'],
      ['Compared with master resume', 't'],
      ['Reworded 4 bullets, flagged 2 for you', 't'],
      ['Draft ready. Waiting for your approval', 'ok'],
    ],
    done: 'Approved. Tailored resume saved. Nothing was sent anywhere.',
  },
  build: {
    tab: 'Build',
    heading: 'Ask: \u201cBreak my project into milestones\u201d',
    badge: 'Build',
    ac: ['#0F766E', '#F0FDFA'],
    description: 'Describe the project in a few lines. OPAI proposes milestones and tasks with dates, and keeps them next to your other deadlines.',
    metrics: [['Milestones', '5'], ['Tasks', '18'], ['First deadline', 'Friday']],
    log: [
      ['Read project notes', 't'],
      ['Split into 5 milestones', 't'],
      ['Dated 18 tasks against your calendar', 't'],
      ['Board ready. Waiting for your approval', 'ok'],
    ],
    done: 'Approved. Milestones added to your project board.',
  },
};

/* ---------- Gallery ---------- */

export const GALLERY = [
  {
    src: img('planet'), alt: 'Glass sphere ringed by orbiting colorful lines',
    title: 'Everything in orbit', text: 'Classes, projects and career moves around one plan.',
  },
  {
    src: img('crowd'), alt: 'Tiny figures joined by colorful threads', position: '30% 50%',
    title: 'People, not cold emails', text: 'Outreach you review first.',
  },
  {
    src: img('rings'), alt: 'Rings, spheres and ribbons floating together',
    title: 'Pieces that fit', text: 'Tools that talk to each other.',
  },
];

/* ---------- Footer ---------- */

export const FOOTER_COLUMNS = [
  {
    title: 'Workspaces',
    links: [
      { label: 'Today', href: '/signup' },
      { label: 'KARNA', href: '/signup' },
      { label: 'Academics', href: '/signup' },
      { label: 'Resume Lab', href: '/signup' },
    ],
  },
  {
    title: 'More',
    links: [
      { label: 'Opportunities', href: '/signup' },
      { label: 'Projects', href: '/signup' },
      { label: 'DSA practice', href: '/signup' },
      { label: 'Daily briefs', href: '/signup' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'Feedback', href: '/feedback.html' },
      { label: 'Contact', href: 'mailto:tiruvenkatesh123@gmail.com' },
      { label: 'Privacy', href: '/privacy' },
      { label: 'Terms', href: '/terms' },
    ],
  },
];
