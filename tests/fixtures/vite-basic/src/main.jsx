import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

function Dashboard() {
  const [query, setQuery] = useState("");

  return (
    <main>
      <nav>
        <a href="/">Home</a>
        <a href="/dashboard">Dashboard</a>
        <a href="/settings">Settings</a>
      </nav>
      <section>
        <h1>Dashboard</h1>
        <form role="search">
          <label>
            Search projects
            <input placeholder="Search projects" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
        </form>
        <div className="grid">
          <article>Project Alpha analytics chart</article>
          <article>Project Beta editor canvas</article>
        </div>
      </section>
    </main>
  );
}

function Settings() {
  return (
    <main>
      <nav>
        <a href="/">Home</a>
        <a href="/dashboard">Dashboard</a>
      </nav>
      <h1>Settings</h1>
      <button type="button">Open preferences</button>
      <button type="button">Delete Project</button>
    </main>
  );
}

function Home() {
  return (
    <main>
      <nav>
        <a href="/dashboard">Dashboard</a>
        <a href="/settings">Settings</a>
      </nav>
      <h1>CodeToVideo Fixture</h1>
      <p>Feature demo with dashboard, search, settings, analytics, and editor canvas signals.</p>
      <form>
        <label>
          Email
          <input type="email" placeholder="Email" />
        </label>
        <label>
          Password
          <input type="password" placeholder="Password" />
        </label>
      </form>
      <button type="button">Open details</button>
    </main>
  );
}

function App() {
  const path = window.location.pathname;
  if (path === "/dashboard") return <Dashboard />;
  if (path === "/settings") return <Settings />;
  return <Home />;
}

createRoot(document.getElementById("root")).render(<App />);
