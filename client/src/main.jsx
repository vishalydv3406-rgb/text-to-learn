import { loadLibrary, mergeProgress, lessonQueue } from "./library";
const Lab = React.lazy(() => import("./Lab"));
import Twin from "./Twin";
import { Quality } from "./Quality";
const Studio = React.lazy(() => import("./Studio"));
import Import from "./Import";
import { roadmap } from "../../shared/adaptive";
import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  HashRouter,
  BrowserRouter,
  Link,
  NavLink,
  Routes,
  Route,
  useNavigate,
  useParams,
  useLocation,
} from "react-router-dom";
import { Auth0Provider, useAuth0 } from "@auth0/auth0-react";
import {
  BookOpen,
  Bookmark,
  Layers,
  Library,
  House,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  Signal,
  Search,
  Check,
  Trash2,
  Compass,
  LoaderCircle,
  Shuffle,
  UserRound,
  LogOut,
} from "lucide-react";
import { createCourse, samples } from "../../shared/course";
import { Roadmap } from "./Adaptive";
import Scene from "./Scene";
const Lesson = React.lazy(() => import("./Lesson"));
import { Study, Trail } from "./Study";
import { Moon, Sun } from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
import "./black.css";
const env = import.meta.env,
  demo = !!env.VITE_DEMO,
  domain = env.VITE_AUTH0_DOMAIN,
  Router = demo ? HashRouter : BrowserRouter;
const key = "ttl.courses.v1";
const lessons = (c) => c.modules.flatMap((m) => m.lessons);
const percent = (c) => Math.round((100 * c.done.length) / lessons(c).length);
const Theme = React.createContext(null);
const themes = { day: "Day", night: "Night landscape", black: "Black" };
function App() {
  const [theme, setTheme] = state(() => {
    try {
      const saved = localStorage.getItem("ttl.sky");
      if (Object.hasOwn(themes, saved)) return saved;
    } catch {}
    return "day";
  });
  React.useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("ttl.sky", theme);
    } catch {}
  }, [theme]);
  const auth = useAuth0(),
    nav = useNavigate(),
    { pathname } = useLocation();
  const [courses, set] = state(null),
    [error, fail] = state(""),
    [profile, toggle] = state(false);
  const [loading, status] = state("Loading courses…");
  const [queue] = state(lessonQueue);
  async function api(path, method = "GET", data, stream, signal) {
    const headers = { "Content-Type": "application/json" };
    if (stream) headers.Accept = "application/x-ndjson";
    if (domain)
      headers.Authorization = "Bearer " + (await auth.getAccessTokenSilently());
    const res = await fetch((env.VITE_API_URL || "") + "/api/" + path, {
      method,
      headers,
      body: JSON.stringify(data),
      signal,
    });
    if (!res.ok) {
      const error = Error(
        (await res.json().catch(() => ({}))).error ||
          {
            401: "Please sign in again.",
            413: "This upload is too large. Try a smaller file.",
            429: "Too many requests. Wait a minute and try again.",
            502: "The server did not respond. Try again shortly.",
            503: "Service temporarily unavailable. Try again shortly.",
            504: "The request timed out. Refresh to check for saved work before retrying.",
          }[res.status] ||
          "Request failed (" + res.status + "). Please try again.",
      );
      error.status = res.status;
      throw error;
    }
    if (stream && res.headers.get("content-type")?.includes("x-ndjson")) {
      let buf = "",
        result;
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      while (true) {
        const { value: chunk, done } = await reader.read();
        if (done) break;
        buf += chunk;
        const lines = buf.split("\n");
        buf = lines.pop();
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (event.error) throw Error(event.error);
          if (event.result) result = event.result;
          else stream(event);
        }
      }
      if (path.endsWith("/tutor") && !result) throw Error("Stream interrupted");
      return result;
    }
    return path.endsWith("/audio") ? res.blob() : res.json();
  }
  function store(next) {
    if (demo) localStorage.setItem(key, JSON.stringify(next));
    set(next);
  }
  useEffect(() => {
    if (domain && !auth.isAuthenticated) return;
    const ctrl = new AbortController();
    async function open() {
      const data = demo
        ? JSON.parse(localStorage.getItem(key)) || samples()
        : await loadLibrary(
            (signal) => api("courses", "GET", undefined, undefined, signal),
            ctrl.signal,
            status,
          );
      if (!ctrl.signal.aborted) store(data);
    }
    open().catch((e) => {
      if (!ctrl.signal.aborted) fail(e.message);
    });
    return () => ctrl.abort();
  }, [auth.isAuthenticated, auth.user?.sub]);
  useEffect(() => {
    window.scrollTo(0, 0);
    toggle(false);
  }, [pathname]);
  function learn(c, event) {
    const write = () => saveLearning(c, event);
    return ["quiz", "submit"].includes(event.type)
      ? queue(c.id, write)
      : write();
  }
  async function saveLearning(c, event) {
    const patch = await api("courses/" + c.id + "/learning", "POST", event);
    set((old) =>
      old.map((x) =>
        x.id === c.id
          ? { ...x, learning: mergeProgress(x.learning, patch) }
          : x,
      ),
    );
    return patch;
  }
  async function change(c, patch, local = false) {
    try {
      if (!demo && !local)
        await api(
          "courses/" + c.id,
          patch ? "PATCH" : "DELETE",
          patch || undefined,
        );
      const apply = (old) =>
        patch
          ? old.map((x) =>
              x.id === c.id
                ? {
                    ...x,
                    ...patch,
                    ...(patch.learning
                      ? { learning: mergeProgress(x.learning, patch.learning) }
                      : {}),
                  }
                : x,
            )
          : old.filter((x) => x.id !== c.id);
      if (demo) store(apply(courses));
      else set(apply);
      if (!patch) nav("/courses");
    } catch (e) {
      fail(e.message);
    }
  }
  async function generate(data) {
    const c = demo
      ? {
          ...createCourse(data.topic, data.level, data.size),
          id: crypto.randomUUID(),
        }
      : await api("courses", "POST", data);
    store([c, ...courses]);
    nav("/course/" + c.id);
  }
  const props = { courses, change, api, generate, learn: demo ? null : learn };
  const name = auth.user?.name || "Guest learner";
  return (
    <Theme.Provider value={{ theme, setTheme }}>
      <header>
        <div className="wrap bar">
          <Link className="brand" to="/">
            <BookOpen size={32} strokeWidth={2.6} />
            Text to Learn
          </Link>
          <nav>
            {[
              [House, "Home", "/"],
              [Library, "My courses", "/courses"],
              [Bookmark, "Saved", "/saved"],
              ...(!demo && courses ? [[Sparkles, "Lab", "/lab"]] : []),
            ].map(([Icon, label, to]) => (
              <NavLink key={to} to={to}>
                <Icon />
                {label}
              </NavLink>
            ))}
          </nav>
          <button
            className="profile"
            aria-label="Learner profile"
            onClick={() => toggle(!profile)}
          >
            <span>{auth.user ? name[0] : <UserRound />}</span>
            <ChevronDown />
          </button>
          {profile && (
            <div className="popup">
              <b>{name}</b>
              <label className="appearance">
                Theme
                <select
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                >
                  {Object.entries(themes).map(([id, label]) => (
                    <option value={id} key={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              {!demo && courses && (
                <Link
                  className="twinLink"
                  to="/twin"
                  onClick={() => toggle(false)}
                >
                  Learning twin ↗
                </Link>
              )}
              {!demo && courses && (
                <Link to="/quality" onClick={() => toggle(false)}>
                  AI evaluation dashboard →
                </Link>
              )}
              <p>
                {demo
                  ? "Template demo · Saved in this browser"
                  : domain
                    ? "Personal workspace"
                    : "Local workspace · MongoDB"}
              </p>
              {domain && (
                <button
                  onClick={() =>
                    auth.logout({ logoutParams: { returnTo: location.origin } })
                  }
                >
                  <LogOut />
                  Log out
                </button>
              )}
            </div>
          )}
        </div>
      </header>
      {error && (
        <div role="alert">
          {error} <button onClick={() => location.reload()}>Retry</button>
        </div>
      )}
      {domain && !auth.isLoading && !auth.isAuthenticated ? (
        <main className="wrap">
          <h1>Welcome to Text to Learn</h1>
          <p>{auth.error?.message}</p>
          <button
            className="primary"
            onClick={() =>
              auth.loginWithRedirect({
                appState: { returnTo: pathname === "/signup" ? "/" : pathname },
                authorizationParams: {
                  screen_hint: pathname === "/signup" ? "signup" : "login",
                },
              })
            }
          >
            Continue with Auth0
          </button>{" "}
          <Link to="/signup">Sign up</Link>
        </main>
      ) : courses ? (
        <React.Suspense
          fallback={
            <p className="wrap" role="status">
              Opening workspace…
            </p>
          }
        >
          <Routes>
            {!demo && (
              <Route
                path="/lab/:id?/:lesson?"
                element={<Lab {...{ api, courses, change }} />}
              />
            )}
            {!demo && (
              <Route
                path="/twin/:id?"
                element={<Twin courses={courses} learn={learn} />}
              />
            )}

            {!demo && (
              <Route
                path="/quality"
                element={<Quality api={api} courses={courses} />}
              />
            )}
            {["/", "/courses", "/saved"].map((x) => (
              <Route
                key={x}
                path={x}
                element={<Dashboard key={x} path={x} {...props} />}
              />
            ))}
            {["/course/:id", "/courses/:id/module/:m/lesson/:l"].map((path) => (
              <Route
                key={path}
                path={path}
                element={<Reader key={pathname} {...props} />}
              />
            ))}
            <Route
              path="*"
              element={
                <Link className="wrap" to="/">
                  Return home
                </Link>
              }
            />
          </Routes>
        </React.Suspense>
      ) : (
        !error && (
          <p role="status" className="wrap">
            {loading}
          </p>
        )
      )}
    </Theme.Provider>
  );
}
function Composer({ generate, api }) {
  const [sources, setSources] = state([]),
    [video, setVideo] = state(""),
    [reading, setReading] = state(false);
  const { theme, setTheme } = React.useContext(Theme);
  const night = theme === "night",
    nextTheme = { day: "night", night: "black", black: "day" }[theme];
  const [topic, input] = state(""),
    [level, setLevel] = state("Beginner"),
    [size, setSize] = state(0),
    [busy, wait] = state(false),
    [err, fail] = state("");
  async function submit(e) {
    e.preventDefault();
    if (busy || reading) return;
    fail("");
    if (!sources.length && !video && topic.trim().length < 2)
      return fail("Enter at least two characters.");
    wait(true);
    try {
      await generate({
        topic: topic.trim() || "Teach the key ideas in my sources",
        level,
        size,
        sources,
        video,
      });
    } catch (e) {
      fail(e.message);
      wait(false);
    }
  }
  const ideas = [
    "Photography basics",
    "Python for beginners",
    "React Hooks",
    "UI/UX design",
  ];
  return (
    <section className={"hero " + (night ? "night" : "")}>
      {theme !== "black" && <Scene uid="hero" />}
      <button
        className="sky"
        aria-label={"Switch to " + themes[nextTheme]}
        title={"Switch to " + themes[nextTheme]}
        onClick={() => setTheme(nextTheme)}
      >
        {theme === "black" ? (
          <Sun />
        ) : (
          <Moon fill={night ? "currentColor" : "none"} />
        )}
      </button>
      <div className="intro">
        <h1>
          What will you <em>learn</em> today?
        </h1>
        <p>
          Turn any topic into a personalized course with lessons, quizzes, and
          resources.
        </p>
        <form onSubmit={submit}>
          <textarea
            maxLength={200}
            aria-label="Course topic"
            placeholder="What would you like to learn? Try “Digital photography for beginners”"
            value={topic}
            onChange={(e) => {
              input(e.target.value);
              fail("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) submit(e);
            }}
          />
          {!demo && (
            <Import
              api={api}
              {...{ sources, setSources, video, setVideo, reading, setReading }}
            />
          )}
          <div className="row controls">
            <label>
              <Signal />
              <select
                aria-label="Skill level"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
              >
                {["Beginner", "Intermediate", "Advanced"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <ChevronDown />
            </label>
            <label>
              <Layers />
              <select
                aria-label="Course length"
                onChange={(e) => setSize(+e.target.value)}
              >
                <option value="0">Auto length</option>
                <option value="3">3 modules</option>
              </select>
              <ChevronDown />
            </label>
            <button disabled={busy || reading} className="primary">
              {busy ? <LoaderCircle className="spin" /> : <Sparkles />}
              {busy ? "Generating…" : "Generate course"}
            </button>
          </div>
        </form>
        {err ? (
          <div role="alert">{err}</div>
        ) : (
          <div className="row ideas">
            <button
              onClick={() =>
                input(ideas[(ideas.indexOf(topic) + 1) % ideas.length])
              }
            >
              <Shuffle />
              Surprise me
            </button>
            {ideas.slice(1).map((x, i) => (
              <button key={x} onClick={() => input(x)}>
                {["Python", "React Hooks", "UI/UX design"][i]}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
function Dashboard({ courses, change, generate, path, api }) {
  const home = path === "/",
    saved = path === "/saved";
  const [q, search] = state(""),
    [filter, choose] = state("All");
  const list = courses.filter(
    (c) =>
      (!saved || c.saved) &&
      c.title.toLowerCase().includes(q.toLowerCase()) &&
      (filter === "All" ||
        (filter === "Completed"
          ? percent(c) === 100
          : percent(c) < 100 && percent(c) > 0)),
  );
  return (
    <>
      {home && <Composer generate={generate} api={api} />}
      <main className="wrap">
        <div className="row heading">
          <h2>
            {home ? "Recent courses" : saved ? "Saved courses" : "My courses"}
          </h2>
          {home ? (
            <Link to="/courses">
              View all <ArrowRight />
            </Link>
          ) : (
            <Link to="/">
              New course <Sparkles />
            </Link>
          )}
        </div>
        {!home && (
          <div className="row filters">
            <label>
              <Search />
              <input
                type="search"
                placeholder="Search courses"
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <select
              aria-label="Progress"
              onChange={(e) => choose(e.target.value)}
            >
              {["All", "In progress", "Completed"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
        )}
        <div className="grid">
          {list.slice(0, home ? 3 : undefined).map((c, i) => (
            <article className="card" key={c.id}>
              <Link to={"/course/" + c.id}>
                <div className="cover">
                  <Scene
                    kind={
                      c.id.startsWith("sample")
                        ? 1 + Number(c.id.at(-1))
                        : 1 + (i % 3)
                    }
                    uid={"a" + i}
                  />
                  <span className="tag">{c.level}</span>
                </div>
                <div className="body">
                  <h3>{c.title}</h3>
                  <div className="row meta">
                    <Layers />
                    {c.modules.length} modules <span>·</span>
                    <BookOpen />
                    {lessons(c).length} lessons
                  </div>
                  <div className="row progress">
                    <div>
                      <i style={{ width: percent(c) + "%" }} />
                    </div>
                    {percent(c)}%
                  </div>
                </div>
              </Link>
              <Save {...{ c, change }} />
            </article>
          ))}
        </div>
        {!list.length && (
          <section className="empty">
            <Compass size={36} />
            <h3>
              {saved && !q
                ? "Bookmark a course to find it here."
                : "No matching courses"}
            </h3>
            <Link to="/">Explore courses</Link>
          </section>
        )}
      </main>
    </>
  );
}
function Save({ c, change }) {
  return (
    <button
      className="save"
      aria-label={c.saved ? "Remove bookmark" : "Bookmark course"}
      aria-pressed={c.saved}
      onClick={() => change(c, { saved: !c.saved })}
    >
      <Bookmark fill={c.saved ? "currentColor" : "none"} />
    </button>
  );
}
function Reader({ courses, change, api, learn }) {
  const { id, m, l } = useParams(),
    c = courses.find((x) => x.id === id);
  if (!c || (m !== undefined && !c.modules[m]?.lessons?.[l]))
    return (
      <main className="wrap">
        <Link to="/">Page unavailable · Return home</Link>
      </main>
    );
  const flat = lessons(c),
    url = (n) =>
      "/courses/" + id + "/module/" + Math.floor(n / 3) + "/lesson/" + (n % 3);
  const index = 3 * Number(m) + Number(l);
  const personal =
    learn &&
    Object.keys(c.learning || {}).some((k) => /^(base|q|review)\d/.test(k));
  const next = personal
    ? roadmap(c)[0].index
    : flat.findIndex((_, n) => !c.done.includes(n));
  return (
    <main className="wrap reader">
      <Link className="row back" to={m ? "/course/" + id : "/courses"}>
        <ArrowLeft />
        {m ? c.title : "My courses"}
      </Link>
      {!demo && (
        <Link className="lab-entry" to={"/lab/" + id + "/" + (m ? index : 0)}>
          <Sparkles /> Learning Lab
        </Link>
      )}
      <Study
        {...{ c, flat, url, api, learn }}
        current={m === undefined ? undefined : index}
      />
      {m ? (
        <>
          <Studio
            key={c.id + ":" + index}
            {...{ c, courses, api, change, flat, url }}
            current={index}
          />
          <Lesson {...{ c, change, api, index, url, flat, learn }} />
        </>
      ) : (
        <>
          <div className="row heading">
            <small>
              {c.level} · {c.mode} · {percent(c)}% complete
            </small>
            <Save {...{ c, change }} />
            <button
              aria-label="Delete course"
              onClick={() =>
                confirm("Permanently delete this course?") && change(c, null)
              }
            >
              <Trash2 />
            </button>
          </div>
          <h1>{c.title}</h1>
          <p>{c.description}</p>
          <Link className="primary" to={url(Math.max(0, next))}>
            {personal
              ? "Continue my path"
              : (next < 0 ? "Review" : next ? "Continue" : "Start") +
                " course"}{" "}
            <ArrowRight />
          </Link>
          <Studio key={c.id} {...{ c, courses, api, change, flat, url }} />
          {learn && <Roadmap {...{ c, url, learn }} />}
          <Trail key={next} {...{ c, flat, url, next }} />
          {c.modules.map((mod, i) => (
            <section className="module" key={i}>
              <small>Module {i + 1}</small>
              <h3>{mod.title}</h3>
              {mod.lessons.map((item, j) => (
                <Link className="row line" key={j} to={url(i * 3 + j)}>
                  {c.done.includes(i * 3 + j) ? <Check /> : j + 1} {item.title}
                  <ArrowRight />
                </Link>
              ))}
            </section>
          ))}
        </>
      )}
    </main>
  );
}
import { verificationId } from "./verification";
const Verify = React.lazy(() => import("./Proof"));
function Session() {
  const id = verificationId(location.pathname);
  if (id === null)
    return (
      <main className="credential">
        <h2>Invalid certificate link</h2>
        <p>Open the complete verification link from the certificate.</p>
        <a href="/">Return to Text to Learn</a>
      </main>
    );
  if (id)
    return (
      <React.Suspense fallback="Checking certificate…">
        <Verify id={id} />
      </React.Suspense>
    );
  return <Account />;
}
function Account() {
  const navigate = useNavigate();
  if (!domain) return <App />;
  return (
    <Auth0Provider
      domain={domain}
      clientId={env.VITE_AUTH0_CLIENT_ID}
      authorizationParams={{
        redirect_uri: location.origin,
        audience: env.VITE_AUTH0_AUDIENCE,
      }}
      onRedirectCallback={(appState) => {
        const to = appState?.returnTo;
        navigate(typeof to === "string" && /^\/(?![\\/])/.test(to) ? to : "/", {
          replace: true,
        });
      }}
    >
      <App />
    </Auth0Provider>
  );
}
createRoot(document.getElementById("root")).render(
  <Router>
    <Session />
  </Router>,
);
