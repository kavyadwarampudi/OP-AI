import ShaderBg from '../menu/ShaderBg.jsx';
import '../shared/page.css';
import './legal.css';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { initTheme } from '../lib/theme.js';

initTheme();

const UPDATED = '2 December 2026';
const CONTACT = 'tiruvenkatesh123@gmail.com';

export default function PrivacyPage() {
  return (
    <div className="pg-page">
      <div className="pg-bg" aria-hidden="true"><ShaderBg /></div>
      <div className="pg-wrap lg">
        <div className="lg-top">
          <a href="/" className="lg-back">&larr; OPAI</a>
          <ThemeToggle />
        </div>
        <article className="lg-doc">
          <h1>Privacy Policy</h1>
          <p className="lg-meta">OPAI &middot; Last updated {UPDATED}</p>
          <p>OPAI is a study and career workspace for students (Today, Academics, KARNA, IIT Mail, Resume Lab and more), built by Tiru & Jagan , Team. This page explains what we collect, why, who else handles it, and how you can remove it. We do not sell your data and we do not show ads.</p>
          
          <h2>Team</h2>
          <ul>
            <li><b>Lalith</b></li>
            <li><b>Kavya</b></li>
            <li><b>Revanth</b></li>
            <li><b>Jagan</b></li>
            <li><b>Yozan</b></li>
          </ul>

          <h2>What we collect</h2>
          <ul>
            <li><b>Account details.</b> Your email address, name and profile picture from your sign-in (email and password, or Google sign-in through Supabase).</li>
            <li><b>What you add to OPAI.</b> Your exams and calendar, syllabi and study packs, KARNA chats, documents you add to KARNA, saved resume and IIT Mail drafts, your selected professors, and files such as your CV. These are stored under your account and are only readable by you.</li>
            <li><b>Gmail, only if you connect it.</b> See the Google section below.</li>
            <li><b>Technical data.</b> Our hosts keep ordinary server logs (such as IP address and request time) for security and fixing errors.</li>
          </ul>

          <h2>Student Passport</h2>
          <p>Your Passport draft is private. When you explicitly publish it, a separate snapshot of the fields you reviewed becomes accessible to anyone who has its public link. Saving new private edits does not change the published snapshot. You can unpublish or delete it, and account deletion also removes it. Search engines are asked not to index these pages, but visitors may copy or redistribute public information; we cannot recall copies. Do not publish private contact details, access-token links, sensitive records or another person's data. Public profiles are student-provided, not independently verified credentials.</p>
          <h2>Manual UPI payments</h2>
          <p>If you use paid membership checkout, we store the order ID, account ID, plan, amount, receiving UPI ID, transaction reference, timestamps and review status. Authorized administrators use this information only to reconcile payments, activate access, prevent duplicate claims and resolve disputes. Do not submit a UPI PIN, OTP, bank password or bank statement. On account deletion, the account link is removed; payment reconciliation records may be retained for fraud prevention, disputes and applicable recordkeeping duties. Contact support to discuss retention or correction.</p>
          <h2>How we use it</h2>
          <p>Only to run the features you use: showing your data back to you, writing answers and study material with KARNA, preparing and sending the emails you ask us to send, and protecting the service from abuse (for example, daily sending limits). We do not use your data for advertising, and we do not use it to train AI models ourselves.</p>

          <h2>Google user data (Gmail)</h2>
          <p>IIT Mail can send emails from your own Gmail account, but only after you choose <b>Connect Gmail</b> and approve Google&rsquo;s consent screen.</p>
          <ul>
            <li><b>Permission requested:</b> <code>gmail.send</code> only. OPAI can send an email you have reviewed and told it to send. It <b>cannot read, search or delete</b> your inbox, drafts or contacts.</li>
            <li><b>What we store:</b> a refresh token that lets OPAI send on your behalf, encrypted before it is saved, plus your Google email address. We also keep a log of what was sent (recipient, subject and time, not the message body) to enforce a daily limit.</li>
            <li><b>What we do with it:</b> we use the permission only to send the emails you trigger in IIT Mail. We do not use it for anything else, we do not share it with anyone, and no person at OPAI reads your mail.</li>
            <li><b>Remove it any time:</b> click <b>Disconnect</b> in IIT Mail, which revokes the permission at Google and deletes the stored token. You can also remove OPAI at <a href="https://myaccount.google.com/permissions" rel="noopener noreferrer">myaccount.google.com/permissions</a>.</li>
          </ul>
          <p>OPAI&rsquo;s use and transfer of information received from Google APIs will adhere to the <a href="https://developers.google.com/terms/api-services-user-data-policy" rel="noopener noreferrer">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>

          <h2>AI features</h2>
          <p>When you chat with KARNA, generate study material, or explicitly request Resume Lab AI review, rewriting or personalization, the text needed for that request is sent to our AI provider, <b>Groq</b>, to produce the answer. This can include your message, recent messages from the same chat, excerpts from documents you added to KARNA, syllabus text you uploaded in Academics, and the resume text and job description you select for Resume Lab AI. Resume Lab uploads are processed to extract text; the original import file is not retained by Resume Lab. Your saved resume drafts, extracted text and versions are stored in your account until deleted. The AI key is kept on our server and never in your browser. Because AI can be wrong, check important facts yourself.</p>

          <h2>Who else handles your data</h2>
          <p>We use these services to run OPAI. They process data only to provide their service to us.</p>
          <ul>
            <li><b>Supabase</b>: sign-in and our database.</li>
            <li><b>Cloudflare R2 (or equivalent private storage)</b>: files you upload, such as your CV. The files are private and are shared only through short-lived links.</li>
            <li><b>Render</b> (backend hosting) and <b>Vercel</b> (website hosting).</li>
            <li><b>Google</b>: sign-in and, if you connect it, Gmail sending.</li>
            <li><b>Groq</b>: AI answers, as described above.</li>
          </ul>
          <p>We may disclose information if the law requires it. If OPAI is ever transferred to someone else, we will tell you first and the same promises will apply.</p>

          <h2>How we protect it</h2>
          <p>Every request is checked against your sign-in. Each database row belongs to one user and is protected by row-level security, so one account cannot read another&rsquo;s data. Gmail tokens are encrypted and kept in a table that browsers cannot read. Connections use HTTPS. No system is perfectly secure, so please use a strong password.</p>

          <h2>How long we keep it, and deleting it</h2>
          <p>We keep your data until you delete it or ask us to delete your account. You can delete individual KARNA chats, documents, files and saved items inside the app, and disconnect Gmail in IIT Mail. To delete your whole account, including your files, chats, saved data and stored Gmail token, email us at <a href={`mailto:${CONTACT}`}>{CONTACT}</a> from the address you signed up with. Backups and provider logs may keep copies for a short time afterwards.</p>

          <h2>Your choices</h2>
          <p>You can ask us for a copy of your data, to correct it, or to delete it. Write to the address below and we will answer within a reasonable time.</p>

          <h2>Children</h2>
          <p>OPAI is meant for college students and is not directed at children under 13. If you believe a child has given us data, contact us and we will delete it.</p>

          <h2>Changes</h2>
          <p>If we change this policy in a way that matters, we will update the date above and, for big changes, tell you in the app.</p>

          <h2>Contact</h2>
          <p>Questions or requests: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
        </article>
      </div>
    </div>
  );
}
