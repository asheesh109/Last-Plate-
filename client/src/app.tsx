import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import { LogOut } from "lucide-react";
import { type User } from "../../shared/contracts";
import { useData, useWrite } from "./api";
import { Brand, Load, Notice } from "./ui";
import { Landing } from "./landing";
import { Auth } from "./auth";
import { Onboard, NewDonation } from "./forms";
import { Dashboard, Impact, Review, Bookings } from "./dashboard";
import { Details } from "./details";
export function App() {
  return (
    <>
      <Notice />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="*" element={<Session />} />
      </Routes>
    </>
  );
}
function Session() {
  const q = useData<User | null>("/auth/me");
  return (
    <Load q={q}>
      {(user) =>
        user ? (
          <Workspace key={user.owner} user={user} />
        ) : (
          <Routes>
            <Route path="/login" element={<Auth key="login" />} />
            <Route path="/register" element={<Auth key="register" signup />} />
            <Route path="*" element={<Navigate replace to="/login" />} />
          </Routes>
        )
      }
    </Load>
  );
}
function Workspace({ user: u }: { user: User }) {
  const nav = useNavigate(),
    logout = useWrite("/auth/logout", () => nav("/login"));
  const onboard = u.role !== "admin" && !u.profile,
    pending = u.role === "ngo" && !u.profile?.verified,
    admin = u.role === "admin";
  return (
    <>
      <header className="workspace">
        <div className="wrap">
          <Brand />
          {!onboard && !pending && (
            <nav>
              <NavLink to="/dashboard">
                {u.role === "ngo" ? "Discover" : "Dashboard"}
              </NavLink>
              {u.role === "ngo" && <NavLink to="/mine">My rescues</NavLink>}
              <NavLink to="/reservations">Reservations</NavLink>
              {admin && <NavLink to="/review">Organizations</NavLink>}
              <NavLink to="/impact">Impact</NavLink>
            </nav>
          )}
          <button
            className="outline"
            disabled={logout.isPending}
            onClick={() => logout.mutate({})}
          >
            Log out <LogOut />
          </button>
        </div>
      </header>
      <main className="work wrap">
        {onboard ? (
          <Routes>
            <Route path="/onboarding" element={<Onboard user={u} />} />
            <Route path="*" element={<Navigate replace to="/onboarding" />} />
          </Routes>
        ) : (
          <Routes>
            <Route
              path="/dashboard"
              element={
                pending ? (
                  <section className="formpage">
                    <h1>Review pending</h1>
                    <p>
                      {u.profile?.name} is awaiting administrator review. This
                      page updates automatically.
                    </p>
                    <Link className="textlink" to="/">
                      Back to home
                    </Link>
                  </section>
                ) : (
                  <Dashboard user={u} />
                )
              }
            />
            {!pending && (
              <>
                {u.role === "ngo" && (
                  <Route
                    path="/mine"
                    element={<Dashboard key="mine" user={u} mine />}
                  />
                )}
                {u.role === "donor" && (
                  <Route path="/new" element={<NewDonation user={u} />} />
                )}
                {admin && <Route path="/review" element={<Review />} />}
                <Route path="/donations/:id" element={<Details user={u} />} />
                <Route path="/impact" element={<Impact />} />
                <Route path="/reservations" element={<Bookings />} />
              </>
            )}
            <Route path="*" element={<Navigate replace to="/dashboard" />} />
          </Routes>
        )}
      </main>
    </>
  );
}
