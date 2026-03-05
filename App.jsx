import { useEffect, useState } from "react";
import "./styles.css";

const API = "http://localhost:5000";

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("t"));
  const [officer, setOfficer] = useState(null);
  const [matricule, setMatricule] = useState("");
  const [password, setPassword] = useState("");
  const [onDutyTimer, setOnDutyTimer] = useState(0);

  /* ===== LOGIN ===== */

  const login = async () => {
    const res = await fetch(`${API}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ matricule, password })
    });

    const data = await res.json();
    if (data.token) {
      localStorage.setItem("t", data.token);
      setToken(data.token);
    }
  };

  /* ===== LOAD ME ===== */

  useEffect(() => {
    if (!token) return;
    fetch(`${API}/api/me`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(r => r.json())
      .then(setOfficer);
  }, [token]);

  /* ===== DUTY TIMER ===== */

  useEffect(() => {
    if (!officer || officer.dutyStatus !== "ON") return;

    const i = setInterval(() => {
      setOnDutyTimer(t => t + 1);
    }, 1000);

    return () => clearInterval(i);
  }, [officer]);

  const toggleDuty = async () => {
    const res = await fetch(`${API}/api/duty/toggle`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` }
    });
    setOfficer(await res.json());
    setOnDutyTimer(0);
  };

  /* ===== LOGIN SCREEN ===== */

  if (!token)
    return (
      <div className="login">
        <img src="https://i.imgur.com/6sv298m.png" className="logo" />
        <input placeholder="Matricule" onChange={e => setMatricule(e.target.value)} />
        <input type="password" placeholder="Mot de passe" onChange={e => setPassword(e.target.value)} />
        <button onClick={login}>Connexion MDT</button>
      </div>
    );

  /* ===== DASHBOARD ===== */

  return (
    <div className="app fade-in">
      <aside className="sidebar">
        <h2>LAPD MDT</h2>
        <div className={`duty ${officer?.dutyStatus === "ON" ? "pulse" : ""}`}>
          {officer?.dutyStatus}
        </div>
        <button onClick={toggleDuty}>Toggle Duty</button>
      </aside>

      <main className="content">
        <h1>Dashboard</h1>

        {officer?.grade?.includes("Chief") && (
          <div className="card">
            Heures totales : {Math.round(officer.totalDutyMinutes / 60)} h
          </div>
        )}

        <div className="card">
          Timer service : {onDutyTimer}s
        </div>
      </main>
    </div>
  );
}
