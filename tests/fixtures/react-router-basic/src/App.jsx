import { Link, Route, Routes } from "react-router-dom";

export function LoginForm() {
  return <input placeholder="Email" />;
}

export function App() {
  return (
    <>
      <nav>
        <Link to="/login">Login</Link>
        <Link to="/profile">Profile</Link>
      </nav>
      <Routes>
        <Route path="/login" element={<LoginForm />} />
        <Route path="/profile" element={<div>Profile settings</div>} />
      </Routes>
    </>
  );
}
