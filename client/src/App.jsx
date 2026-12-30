import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import Home from "./pages/Home";
import Header from "./components/Header";
import PrivateRoute from "./components/PrivateRoute";
import TrafficTracker from "./components/TrafficTracker";
import Info, { Footer } from "./components/Info";
import { updateHead } from "./lib/seo";

const SignIn = lazy(() => import("./pages/SignIn"));
const SignUp = lazy(() => import("./pages/SignUp"));
const About = lazy(() => import("./pages/About"));
const Profile = lazy(() => import("./pages/Profile"));
const CreateListing = lazy(() => import("./pages/CreateListing"));
const Listing = lazy(() => import("./pages/Listing"));
const UpdateListing = lazy(() => import("./pages/UpdateListing"));
const Search = lazy(() => import("./pages/Search"));
const Admin = lazy(() => import("./pages/Admin"));

function Site() {
  const { pathname, key } = useLocation();
  const admin = /^\/admin(\/|$)/.test(pathname);
  useEffect(() => {
    window.scrollTo(0, 0);
    // Preserve server-rendered listing metadata while the API is unavailable to crawlers.
    const canonical = document.querySelector('link[data-seo][rel="canonical"]');
    const listingPath = pathname.match(/^(\/listing\/[a-f0-9]{24})\/?$/i)?.[1];
    if (!listingPath || !canonical || new URL(canonical.href).pathname !== listingPath) {
      updateHead(pathname);
    }
  }, [pathname]);
  return (
    <>
      <TrafficTracker />
      {!admin && <Header key={key} />}
      <div id="contenido" tabIndex={-1} className={admin ? "" : "site"}>
        <Suspense
          fallback={
            <p className="page-shell" role="status">
              Cargando…
            </p>
          }
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/sign-in" element={<SignIn />} />
            <Route path="/sign-up" element={<SignUp />} />
            <Route path="/about" element={<About />} />
            <Route path="/listing/:listingId" element={<Listing />} />
            <Route path="/search" element={<Search />} />
            <Route path="/admin/*" element={<Admin />} />
            <Route element={<PrivateRoute />}>
              <Route path="/profile" element={<Profile />} />
              <Route path="/create-listing" element={<CreateListing />} />
              <Route path="/update-listing/:id" element={<UpdateListing />} />
            </Route>
            <Route path="*" element={<Info path={pathname} />} />
          </Routes>
        </Suspense>
      </div>
      {!admin && <Footer />}
    </>
  );
}
export default function App() {
  return (
    <BrowserRouter>
      <Site />
    </BrowserRouter>
  );
}
