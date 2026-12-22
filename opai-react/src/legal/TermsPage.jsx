import '../shared/page.css';
import './legal.css';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { initTheme } from '../lib/theme.js';

initTheme();

const UPDATED = '2 December 2026';
const CONTACT = 'tiruvenkatesh123@gmail.com';

export default function TermsPage() {
  return (
    <div className="pg-page">
      <div className="pg-bg" aria-hidden="true"><i /><i /><i /></div>
      <div className="pg-wrap lg">
        <div className="lg-top">
          <a href="/" className="lg-back">&larr; OPAI</a>
          <ThemeToggle />
        </div>
        <article className="lg-doc">
          <h1>Terms of Service</h1>
          <p className="lg-meta">OPAI &middot; Last updated {UPDATED}</p>
          <p>These terms cover your use of OPAI, a study and career workspace for students built by Tiru Venkatesh and Himesh. By creating an account or using OPAI you agree to them. If you do not agree, please do not use OPAI. How we handle your data is explained in the <a href="/privacy">Privacy Policy</a>.</p>

          <h2>Your account</h2>
          <p>You must give accurate sign-up details and keep your password safe. You are responsible for what happens under your account. Tell us if you think someone else has access to it.</p>

          <h2>Your content</h2>
          <p>Everything you add to OPAI (exams, syllabi, chats, documents, drafts, files) stays yours. You give us permission to store and process it only as needed to run OPAI for you, as described in the Privacy Policy. Only add content you have the right to use.</p>

          <h2>Using OPAI properly</h2>
          <ul>
            <li>Do not break the law, attack or overload the service, or try to reach other people&rsquo;s data.</li>
            <li>Do not use OPAI to send spam, bulk unsolicited mail, scams, harassment or misleading messages.</li>
            <li>IIT Mail is for genuine, personal enquiries to professors. You are responsible for every email sent from your account, including its content and the people you write to. Sending is limited each day, and we may lower or pause the limit to protect the service.</li>
            <li>If you connect Gmail, you must also follow Google&rsquo;s own terms and policies.</li>
            <li>Do not use OPAI for exam cheating or to submit AI-written work as your own where your college does not allow it.</li>
          </ul>

          <h2>AI answers</h2>
          <p>KARNA and the study tools use AI, which can be wrong or out of date. Treat answers, study packs, dates and eligibility details as help, not as official information. Check deadlines and rules with the organisation concerned before you act on them.</p>

          <h2>Third-party services</h2>
          <p>OPAI depends on other services (such as Supabase, Google, Groq, Render and Vercel). Their availability and terms are outside our control.</p>

          <h2>Availability</h2>
          <p>OPAI is an early product, so features may change, break or be removed, and the service may be down at times. Keep your own copy of anything important, such as your CV.</p>

          <h2>Limits on our responsibility</h2>
          <p>To the extent the law allows, OPAI and its makers are not liable for indirect or consequential losses, such as a missed opportunity, an email that was not delivered, or data lost because of a fault. Nothing here limits rights you have under law that cannot be limited.</p>

          <h2>Ending your use</h2>
          <p>You can stop using OPAI at any time and ask us to delete your account (see the Privacy Policy). We may suspend or close an account that breaks these terms or puts the service or other people at risk.</p>

          <h2>Changes and law</h2>
          <p>We may update these terms and will change the date above when we do. Using OPAI after a change means you accept it. These terms are governed by the laws of India.</p>

          <h2>Contact</h2>
          <p>Questions: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
        </article>
      </div>
    </div>
  );
}