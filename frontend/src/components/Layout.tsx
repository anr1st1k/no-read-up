import type { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import LevelBadge from "./LevelBadge";

export default function Layout({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="shell">
      <header className="topbar">
        <NavLink to="/" className="brand">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="7" fill="currentColor" />
            <rect x="8" y="14" width="16" height="11" rx="2" fill="var(--amber)" />
            <path d="M11 14v-3a5 5 0 0 1 10 0v3" fill="none" stroke="var(--amber)" strokeWidth="2.5" />
          </svg>
          <span>No Read Up</span>
        </NavLink>
        <nav className="nav" aria-label="Основная навигация">
          {!user && <NavLink to="/register">Регистрация</NavLink>}
          {!user && <NavLink to="/login">Вход</NavLink>}
          {user && <NavLink to="/resources">Ресурсы</NavLink>}
        </nav>
        {user && (
          <div className="who">
            <span className="who-login">{user.login}</span>
            <LevelBadge level={user.clearance} />
            <button
              className="btn btn-ghost"
              onClick={() => {
                signOut();
                navigate("/login");
              }}
            >
              Выйти
            </button>
          </div>
        )}
      </header>
      <main className="main">{children}</main>
      <footer className="footer">
        Лабораторная работа 4 · вариант 1 · мандатная модель доступа. Решение о доступе принимает сервер.
      </footer>
    </div>
  );
}
