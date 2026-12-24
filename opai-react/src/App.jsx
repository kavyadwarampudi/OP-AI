import Header from './components/Header.jsx';
import Hero from './components/Hero.jsx';
import Workspaces from './components/Workspaces.jsx';
import HowItWorks from './components/HowItWorks.jsx';
import Demo from './components/Demo.jsx';
import Gallery from './components/Gallery.jsx';
import CTA from './components/CTA.jsx';
import Footer from './components/Footer.jsx';

export default function App() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Workspaces />
        <HowItWorks />
        <Demo />
        <Gallery />
        <CTA />
      </main>
      <Footer />
    </>
  );
}
