import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";

interface Props {
  onLoggedIn: (token: string, baseUrl: string) => void;
}

export function LoginView({ onLoggedIn }: Props) {
  const [token, setToken] = useState("");
  const [baseUrl, setBaseUrl] = useState("https://app.tidybuild.com");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) return;

    try {
      setLoading(true);
      setError(null);
      await invoke("auth_login", {
        args: { token: token.trim(), base_url: baseUrl.trim() || null },
      });
      onLoggedIn(token.trim(), baseUrl.trim());
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-view">
      <h2>Connect to Tidy</h2>
      <p>Enter your API token to get started.</p>
      <form onSubmit={handleSubmit}>
        <input
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="API Token"
          autoFocus
        />
        <input
          type="url"
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          placeholder="Base URL"
        />
        <button
          type="submit"
          className="btn btn-primary"
          disabled={!token.trim() || loading}
        >
          {loading ? "Connecting..." : "Connect"}
        </button>
        {error && <div className="error">{error}</div>}
      </form>
    </div>
  );
}
