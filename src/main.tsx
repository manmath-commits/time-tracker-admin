import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, NavLink, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { CalendarCheck, Camera, ClipboardList, Clock3, FolderKanban, PencilLine, Settings2, Waypoints } from "lucide-react";
import { StoreProvider, canApprove, managesSettings, managesTasks, useStore } from "./lib/store";
import { ROLE_LABEL, users } from "./lib/data";
import { Toasts } from "./components/ui";
import { Requests } from "./pages/Requests";
import { Hours } from "./pages/Hours";
import { Timeline } from "./pages/Timeline";
import { TimeEditor } from "./pages/TimeEditor";
import { Attendance } from "./pages/Attendance";
import { Screenshots } from "./pages/Screenshots";
import { Projects } from "./pages/Projects";
import { Settings, mayLeave } from "./pages/Settings";
import "./styles.css";
import "./admin.css";

function Login() {
  const { signIn } = useStore();
  const nav = useNavigate();
  return (
    <div className="login">
      <div className="login__art" aria-hidden>
        <svg viewBox="0 0 548 552"><circle cx="274" cy="276" r="274" fill="#ef3c39" /><path d="M3 288 L273 93 L382 172 L382 261 L273 182 L18 366 Z" fill="#141414" /><path d="M42 416 L272 251 L501 416 L457 471 L273 340 L88 471 Z" fill="#141414" /></svg>
        <blockquote>Every hour, <em>accounted</em> for.</blockquote>
      </div>
      <main className="login__form">
        <div className="login__box">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Tech Exactly" />
          <h1 className="title" style={{ fontSize: 28, marginTop: 0 }}>Sign in</h1>
          <p className="login__fine">In the product you sign in with your company platform account. This prototype has no real sign-in: pick a sample account to see what that role can access.</p>
          {users.slice(0, 4).map((u) => (
            <button key={u.id} className="btn btn--block" style={{ justifyContent: "space-between", height: 46 }} onClick={() => { signIn(u.id); nav("/requests"); }}>
              <span>{u.name}</span><span>{ROLE_LABEL[u.role]}</span>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}

function Shell() {
  const { me, signIn, signOut, requests, projects } = useStore();
  const nav = useNavigate();
  if (!me) return <Login />;
  const waiting = requests.filter((r) => canApprove(me, r, projects)).length;
  const link = ({ isActive }: { isActive: boolean }) => `nav-item${isActive ? " active" : ""}`;
  return (
    <div className="app">
      <aside className="rail">
        <div className="rail__logo"><img src={`${import.meta.env.BASE_URL}logo.png`} alt="Tech Exactly" /></div>
        <nav className="rail__nav" aria-label="Main" onClickCapture={(e) => { const a = (e.target as HTMLElement).closest("a"); if (a && !a.classList.contains("active") && !mayLeave()) e.preventDefault(); }}>
          <div className="rail__group">
            <NavLink to="/requests" className={link}><ClipboardList />Time requests{waiting > 0 && <span className="count">{waiting}</span>}</NavLink>
            <NavLink to="/hours" className={link}><Clock3 />Tracked hours</NavLink>
            <NavLink to="/timeline" className={link}><Waypoints />Timeline</NavLink>
            <NavLink to="/time-editor" className={link}><PencilLine />Time editor</NavLink>
            <NavLink to="/attendance" className={link}><CalendarCheck />Attendance</NavLink>
            <NavLink to="/screenshots" className={link}><Camera />Screenshots</NavLink>
            {managesTasks(me) && <NavLink to="/projects" className={link}><FolderKanban />Projects &amp; Tasks</NavLink>}
            {managesSettings(me) && <NavLink to="/settings" className={link}><Settings2 />Settings</NavLink>}
          </div>
        </nav>
        <div className="rail__foot">
          <div className="me"><span className="avatar">{me.initials}</span><div><b>{me.name}</b><span>{ROLE_LABEL[me.role]}</span></div></div>
          <select className="select" aria-label="Preview as" value={me.id} onChange={(e) => { if (!mayLeave()) return; signIn(e.target.value); nav("/requests"); }}>
            {users.slice(0, 4).map((u) => <option key={u.id} value={u.id}>Preview: {ROLE_LABEL[u.role]}</option>)}
          </select>
          <button className="signout" onClick={() => { if (!mayLeave()) return; signOut(); nav("/"); }}>Sign out</button>
        </div>
      </aside>
      <div className="main">
        <Routes key={me.id}>
          <Route path="/requests" element={<Requests />} />
          <Route path="/hours" element={<Hours />} />
          <Route path="/timeline" element={<Timeline />} />
          <Route path="/time-editor" element={<TimeEditor />} />
          <Route path="/attendance" element={<Attendance />} />
          <Route path="/screenshots" element={<Screenshots />} />
          <Route path="/projects" element={managesTasks(me) ? <Projects /> : <Navigate to="/requests" replace />} />
          <Route path="/settings" element={managesSettings(me) ? <Settings /> : <Navigate to="/requests" replace />} />
          <Route path="*" element={<Navigate to="/requests" replace />} />
        </Routes>
      </div>
      <Toasts />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode><StoreProvider><BrowserRouter basename={import.meta.env.BASE_URL}><Shell /></BrowserRouter></StoreProvider></StrictMode>,
);
