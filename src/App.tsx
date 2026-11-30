import { useEffect, useState } from "react";

type Theme = "light" | "dark";

function readTheme(): Theme {
  try {
    const saved = localStorage.getItem("theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* NOTE: storage may be blocked */
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function App() {
  const [theme, setTheme] = useState<Theme>(readTheme);

  useEffect(() => {
    document.documentElement.className = theme;
    try {
      localStorage.setItem("theme", theme);
    } catch {
      /* NOTE: storage may be blocked */
    }
  }, [theme]);

  return (
    <div className="flex h-screen flex-col items-center justify-center gap-4 bg-ovr font-jetbrains text-text">
      <h1 className="text-2xl font-bold">Geometry Editor</h1>
      <button
        className="rounded border border-border bg-block px-3 py-1 hover:bg-tab-hover"
        onClick={() => setTheme(theme === "light" ? "dark" : "light")}
      >
        {theme === "light" ? "Dark" : "Light"} theme
      </button>
    </div>
  );
}

export default App;
