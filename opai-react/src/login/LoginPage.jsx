import './login.css';
import Brand from '../components/Brand.jsx';
import ShaderBackground from '../components/ShaderBackground.jsx';
import Showcase from './Showcase.jsx';
import AuthCard from './AuthCard.jsx';

export default function LoginPage() {
  return (
    <>
      <ShaderBackground style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }} />
      <div className="glow" aria-hidden="true"><i /><i /><i /></div>
      <header>
        <Brand />
        <a href="/" className="back">&larr; Back to home</a>
      </header>
      <main>
        <Showcase />
        <AuthCard />
      </main>
    </>
  );
}