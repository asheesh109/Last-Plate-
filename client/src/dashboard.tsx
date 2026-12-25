import { lazy, Suspense, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Plus, Clock3 } from "lucide-react";
import {
  categories,
  diets,
  type User,
  type Item,
  type List,
  type Metrics,
  type EventRow,
  type Profile,
} from "../../shared/contracts";
import { date, params, toast, useData, useWrite } from "./api";
import { Load, Pager, Empty, Modal } from "./ui";
const DiscoveryMap = lazy(async () => ({
  default: (await import("./map")).DiscoveryMap,
}));
export const human = (v: string) => v.replaceAll("_", " ").toLowerCase();
export function Status({ value }: { value: string }) {
  return <span className={"status " + value}>{human(value)}</span>;
}
function Numbers({ impact = false }: { impact?: boolean }) {
  const q = useData<Metrics>("/analytics");
  return (
    <Load q={q}>
      {(m) => (
        <dl className="stats">
          {Object.entries(
            impact
              ? {
                  "Completed rescues": m.rescues,
                  "Estimated servings": m.servings,
                  "Active donors": m.donors,
                  "Verified NGOs · network": m.organizations,
                  "Reservation attempts": m.attempts,
                  "Distribution rate": m.rate + "%",
                  Expired: m.expired,
                  Cancelled: m.cancelled,
                }
              : {
                  "Active donations": m.active,
                  Reserved: m.reserved,
                  Completed: m.rescues,
                  "Needs attention": m.attention,
                },
          ).map(([label, v]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </Load>
  );
}
export function Impact() {
  return (
    <>
      <div className="kicker">Confirmed distributions</div>
      <h1>Rescue impact</h1>
      <Numbers impact />
      <section className="paper">
        <h2>How to read these numbers</h2>
        <p>
          Servings are donor estimates from distributed donations. The
          distribution rate compares confirmed distributions with all
          reservation attempts, including releases. Active donors have a listing
          awaiting pickup or distribution.
        </p>
        <p>
          Your figures cover your own work, except for the network count.
          Administrators see all records.
        </p>
      </section>
    </>
  );
}
function Row({ d, index }: { d: Item; index?: number }) {
  const urgent =
    ["AVAILABLE", "RESERVED"].includes(d.status) &&
    Date.parse(d.deadline) - Date.now() < 3600000;
  return (
    <Link className="listing" to={"/donations/" + d._id}>
      <div>
        {index !== undefined && <span className="number">{index + 1}</span>}
        <span>
          {d.category} · {d.diet}
        </span>
        <Status value={d.status} />
      </div>
      <h3>{d.title}</h3>
      <p>
        {d.servings} est. servings · {d.area}
        {d.distance != null ? " · " + d.distance + " km" : ""}
      </p>
      <div>
        <span className={urgent ? "urgent" : ""}>
          <Clock3 />
          {urgent ? "Closing soon · " : ""}
          {date(d.deadline)}
        </span>
        {d.agency && <small>{d.agency}</small>}
        {d.reported && <strong>Reported</strong>}
        <ArrowUpRight />
      </div>
    </Link>
  );
}
export function Dashboard({
  user: u,
  mine = false,
}: {
  user: User;
  mine?: boolean;
}) {
  const discovery = u.role === "ngo" && !mine;
  const [page, set] = useState(1),
    [term, change] = useState(""),
    [filters, update] = useState<Record<string, string>>({});
  useEffect(() => {
    const t = setTimeout(() => {
      set(1);
      update((f) => ({ ...f, q: term.trim() }));
    }, 300);
    return () => clearTimeout(t);
  }, [term]);
  const modify = (k: string, v: string) => {
    set(1);
    update({ ...filters, [k]: v });
  };
  const q = useData<List<Item>>(
    (discovery ? "/donations/nearby" : "/donations") +
      params({ ...filters, page, limit: 8 }),
  );
  return (
    <>
      <div className="heading">
        <div>
          <div className="kicker">
            {u.profile?.name || "Network administration"}
          </div>
          <h1>
            {discovery
              ? "Nearby donations"
              : mine
                ? "My rescues"
                : u.role === "admin"
                  ? "Network activity"
                  : "Your donations"}
          </h1>
        </div>
        {u.role === "donor" && (
          <Link className="primary" to="/new">
            <Plus />
            List surplus food
          </Link>
        )}
        {u.role === "admin" && (
          <Link className="primary" to="/review">
            Review organizations
          </Link>
        )}
      </div>
      {!discovery && <Numbers />}
      {discovery ? (
        <p>
          Ranked by distance, urgency and capacity fit within{" "}
          {u.profile?.radius} km of {u.profile?.area}.
        </p>
      ) : (
        <div className="tabs">
          {[
            "all",
            "active",
            "reserved",
            "completed",
            "attention",
            "failed",
            ...(u.role === "admin" ? ["reported"] : []),
          ].map((v) => (
            <button
              key={v}
              aria-pressed={(filters.view || "all") === v}
              onClick={() => modify("view", v)}
            >
              {v}
            </button>
          ))}
        </div>
      )}
      <div className="filters">
        <input
          aria-label="Search donations"
          type="search"
          maxLength={80}
          placeholder="Search donations"
          value={term}
          onChange={(e) => change(e.target.value)}
        />
        {(
          [
            ["category", "All categories", categories],
            ["diet", "All food types", diets],
            ["min", "Any quantity", ["25", "50", "100", "200"]],
            ["hours", "Any deadline", ["1", "3", "6", "12", "24"]],
            ["radius", "Within reach", ["1", "3", "5", "10", "20", "40"]],
          ] as const
        )
          .filter(([k]) => discovery || k !== "radius")
          .map(([key, label, options]) => (
            <select
              key={key}
              aria-label={label}
              onChange={(e) => modify(key, e.target.value)}
            >
              <option value="">{label}</option>
              {options.map((v) => (
                <option value={v} key={v}>
                  {key === "min"
                    ? v + "+ servings"
                    : key === "hours"
                      ? "Next " + v + " h"
                      : key === "radius"
                        ? v + " km"
                        : v}
                </option>
              ))}
            </select>
          ))}
      </div>
      <Load q={q}>
        {(data) => (
          <>
            <small>
              {data.total} {data.total === 1 ? "listing" : "listings"} ·{" "}
              {discovery ? "Best match first" : "Recently updated first"}
            </small>
            <div className={discovery ? "discovery" : ""}>
              <div className={discovery ? "" : "gridlist"}>
                {data.items.map((d, i) => (
                  <Row d={d} key={d._id} index={discovery ? i : undefined} />
                ))}
                {!data.items.length && (
                  <Empty>No donations here yet. Try different filters.</Empty>
                )}
              </div>
              {discovery && (
                <Suspense fallback={<p>Loading map…</p>}>
                  <DiscoveryMap items={data.items} profile={u.profile!} />
                </Suspense>
              )}
            </div>
            <Pager data={data} set={set} />
          </>
        )}
      </Load>
      {u.role !== "ngo" && <Recent />}
    </>
  );
}
type Org = Profile & {
  _id: string;
  verified: boolean;
  location: { coordinates: number[] };
};
function Applicant({ org }: { org: Org }) {
  const [open, set] = useState(false);
  const approve = useWrite("/organizations/" + org._id + "/verify", () => {
    set(false);
    toast("Profile approved");
  });
  return (
    <article className="paper">
      <h2>{org.name}</h2>
      <p>
        {org.area} · {org.radius} km · {org.capacity} servings
      </p>
      <p>{org.preferences.join(", ")}</p>
      <small>
        Base (longitude, latitude) · {org.location.coordinates.join(", ")}
      </small>
      {org.verified ? (
        <Status value="VERIFIED" />
      ) : (
        <button className="primary" onClick={() => set(true)}>
          Review profile
        </button>
      )}
      {open && (
        <Modal title={"Approve " + org.name + "?"} close={() => set(false)}>
          <p>
            Confirm that you have reviewed this organization’s information.
            Approval enables reservations.
          </p>
          <button
            className="primary"
            disabled={approve.isPending}
            onClick={() => approve.mutate({})}
          >
            Approve organization
          </button>
          <em>{approve.error?.message}</em>
        </Modal>
      )}
    </article>
  );
}
export function Review() {
  const [page, set] = useState(1);
  const q = useData<List<Org>>("/organizations?page=" + page);
  return (
    <>
      <h1>Organizations</h1>
      <p>Pending applications appear first.</p>
      <Load q={q}>
        {(data) => (
          <>
            <div className="gridlist">
              {data.items.map((o) => (
                <Applicant key={o._id} org={o} />
              ))}
              {!data.items.length && <Empty>No applications</Empty>}
            </div>
            <Pager data={data} set={set} />
          </>
        )}
      </Load>
    </>
  );
}
export function Bookings() {
  const [page, set] = useState(1);
  const q = useData<
    List<{
      _id: string;
      donation: string;
      state: string;
      createdAt: string;
      reason?: string;
      title: string;
    }>
  >("/reservations?page=" + page);
  return (
    <>
      <div className="kicker">Collection history</div>
      <h1>Reservations</h1>
      <Load q={q}>
        {(data) => (
          <>
            {data.items.map((b) => (
              <article className="booking" key={b._id}>
                <div>
                  <small>{date(b.createdAt)}</small>
                  <h3>{b.title}</h3>
                  <p>{b.reason}</p>
                </div>
                <Status value={b.state} />
                {b.state !== "RELEASED" && (
                  <Link className="textlink" to={"/donations/" + b.donation}>
                    Details <ArrowUpRight />
                  </Link>
                )}
              </article>
            ))}
            {!data.items.length && <Empty>No reservations yet</Empty>}
            <Pager data={data} set={set} />
          </>
        )}
      </Load>
    </>
  );
}
function Recent() {
  const q = useData<EventRow[]>("/activities");
  return (
    <section className="paper mt-8">
      <h2>Recent activity</h2>
      <Load q={q}>
        {(events) => (
          <>
            {events.map((e) => (
              <Link
                className="booking"
                to={"/donations/" + e.donation}
                key={e._id}
              >
                <strong>{e.title}</strong>
                <span>
                  {e.action} · {date(e.at)}
                </span>
              </Link>
            ))}
            {!events.length && <small>No activity yet</small>}
          </>
        )}
      </Load>
    </section>
  );
}
