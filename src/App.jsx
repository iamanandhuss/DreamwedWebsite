import React, { useEffect, useRef, Suspense, lazy } from 'react';
import { trackPageView } from './utils/metaPixel';
import { BrowserRouter, HashRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import Home from './pages/Home';
import About from './pages/About';
import Blog from './pages/Blog';
import Contact from './pages/Contact';
import Policies from './pages/Policies';
import Admin from './pages/Admin';
import ClientPortal from './pages/ClientPortal';
import EditorPortal from './pages/EditorPortal';
import DesignerPortal from './pages/DesignerPortal';
import MyBooking from './pages/MyBooking';
import AiSearch from './pages/AiSearch';
import GroomBrideSignup from './pages/GroomBrideSignup';
import NotFound from './pages/NotFound';
import CustomCursor from './components/ui/CustomCursor';
import TrivandrumOffer from './pages/TrivandrumOffer';
import CustomPackage from './pages/CustomPackage';
import Packages from './pages/Packages';

// Code-split heavy portals to keep initial mobile payload ultra-lightweight
const DigitalProposal = lazy(() => import('./pages/DigitalProposal'));
const ClientGallery = lazy(() => import('./pages/ClientGallery'));
const DigitalAlbum = lazy(() => import('./pages/DigitalAlbum'));

const PageLoader = () => (
  <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center text-white font-light p-6">
    <div className="w-10 h-10 border-2 border-amber-500/20 border-t-amber-400 rounded-full animate-spin mb-4" />
    <p className="text-zinc-400 text-xs tracking-widest uppercase font-mono">Dreamwed Stories</p>
  </div>
);

// Scroll to top on route change
const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

// Global Error Boundary with detailed message
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Dreamwed ErrorBoundary:", error, errorInfo);
    this.setState({ errorInfo });
  }

  render() {
    if (this.state.hasError) {
      const errText = this.state.error?.message || String(this.state.error) || "An unexpected error occurred.";
      return (
        <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center justify-center p-6 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-red-950/50 border border-red-800/40 flex items-center justify-center text-red-400 mx-auto">
            <span className="text-2xl font-bold">⚠️</span>
          </div>
          <h1 className="text-2xl font-light">Something went wrong</h1>
          <div className="text-left bg-zinc-900 border border-zinc-800 p-4 rounded-2xl max-w-lg w-full space-y-2">
            <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-wider block">Error Details</span>
            <p className="text-red-400 text-xs font-mono break-all leading-relaxed">
              {errText}
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null, errorInfo: null });
                window.location.reload();
              }}
              className="px-6 py-2.5 bg-[#b4975a] text-zinc-950 font-bold uppercase tracking-wider rounded-xl text-xs hover:brightness-110 transition-all cursor-pointer shadow-lg"
            >
              Reload Page
            </button>
            <a
              href="/"
              onClick={() => this.setState({ hasError: false, error: null, errorInfo: null })}
              className="px-6 py-2.5 bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white font-bold uppercase tracking-wider rounded-xl text-xs hover:bg-zinc-800 transition-all cursor-pointer"
            >
              Return Home
            </a>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const AnimatedRoutes = () => {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/about" element={<About />} />
      <Route path="/services" element={<Navigate to="/packages" replace />} />
      <Route path="/blog" element={<Blog />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/policies" element={<Policies />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="/my-booking" element={<ClientPortal />} />
      <Route path="/booking" element={<MyBooking />} />
      <Route path="/groom/bride" element={<GroomBrideSignup />} />
      <Route path="/grrom/bride" element={<GroomBrideSignup />} />
      <Route path="/groom-bride" element={<GroomBrideSignup />} />
      <Route path="/editor" element={<EditorPortal />} />
      <Route path="/designer" element={<DesignerPortal />} />
      <Route path="/ai-search" element={<AiSearch />} />
      <Route path="/trivandrum-offer" element={<TrivandrumOffer />} />
      <Route path="/custom-package" element={<CustomPackage />} />
      <Route path="/packages" element={<Packages />} />
      <Route path="/proposal" element={<DigitalProposal />} />
      <Route path="/proposal/:id" element={<DigitalProposal />} />
      <Route path="/gallery" element={<DigitalAlbum />} />
      <Route path="/gallery/:id" element={<ClientGallery />} />
      <Route path="/album" element={<DigitalAlbum />} />
      <Route path="/album/sandeep-sandra" element={<DigitalAlbum />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

const AppContent = () => {
  const location = useLocation();
  const isFirstRender = useRef(true);
  const isPortalPath = ["/my-booking", "/admin", "/editor", "/designer", "/ai-search", "/groom/bride", "/grrom/bride", "/groom-bride", "/proposal", "/gallery", "/album"].some(path => 
    location.pathname.startsWith(path)
  );

  // Fire Meta Pixel PageView on React Router route transitions (skip initial mount already fired by index.html)
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (!isPortalPath) {
      trackPageView();
    }
  }, [location.pathname, location.search]);

  return (
    <div className="flex flex-col min-h-screen">
      {!isPortalPath && <Header />}
      <main className="flex-grow">
        <Suspense fallback={<PageLoader />}>
          <AnimatedRoutes />
        </Suspense>
      </main>
      {!isPortalPath && <Footer />}
    </div>
  );
};

function App() {
  const RouterComponent = window.location.protocol === 'file:' ? HashRouter : BrowserRouter;
  return (
    <ErrorBoundary>
      <RouterComponent>
        <ScrollToTop />
        <CustomCursor />
        <AppContent />
      </RouterComponent>
    </ErrorBoundary>
  );
}

export default App;
