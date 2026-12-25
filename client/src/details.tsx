import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import type {
  Command,
  Item,
  User,
  List,
  EventRow,
} from "../../shared/contracts";
import { useData, useWrite, toast, date } from "./api";
import { Modal, Load, Pager } from "./ui";
import { Status } from "./dashboard";
const labels = {
  reserve: "Reserve donation",
  release: "Release reservation",
  cancel: "Cancel donation",
  verify: "Review collection",
  handover: "Confirm handover",
  pickup: "Confirm pickup",
  distribute: "Confirm distribution",
  reject: "Reject food",
  fail: "Record failed pickup",
  report: "Report listing",
  suspend: "Suspend listing",
  dismiss: "Dismiss report",
};
const checks = {
  handling: "I reviewed preparation, storage and handling history.",
  packaging: "I inspected packaging and the food’s condition in person.",
  allergens: "I reviewed declared allergens and any missing information.",
  procedure: "The collection meets our organization’s procedures.",
};
export function Action({
  id,
  action,
  close,
}: {
  id: string;
  action: Command;
  close: () => void;
}) {
  const nav = useNavigate();
  const save = useWrite("/donations/" + id + "/" + action, () => {
    close();
    toast("Donation updated");
    if (action === "release") nav("/dashboard");
  });
  const reason = [
    "report",
    "suspend",
    "release",
    "cancel",
    "fail",
    "reject",
    "dismiss",
  ].includes(action);
  return (
    <Modal title={labels[action]} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          save.mutate(
            reason
              ? { reason: form.get("reason") }
              : action === "verify"
                ? Object.fromEntries(
                    Object.keys(checks).map((k) => [k, form.has(k)]),
                  )
                : {},
          );
        }}
      >
        {action === "verify" ? (
          <>
            {Object.entries(checks).map(([k, v]) => (
              <label className="option" key={k}>
                <input type="checkbox" required name={k} />
                {v}
              </label>
            ))}
            <p>
              If requirements are not met, close this form and reject the food.
            </p>
          </>
        ) : reason ? (
          <label>
            Reason
            <textarea required name="reason" maxLength={500} />
          </label>
        ) : (
          <p>
            {action === "reserve"
              ? "Reserve only if you can collect the full quantity before the pickup deadline."
              : action === "distribute"
                ? "Confirm that distribution is complete. This updates rescue statistics."
                : "Confirm this step only once the physical exchange has taken place."}
          </p>
        )}
        <em role="alert">{save.error?.message}</em>
        <button disabled={save.isPending} className="primary">
          {save.isPending ? "Saving…" : "Confirm"}
        </button>
      </form>
    </Modal>
  );
}
function Controls({ u, d }: { u: User; d: Item }) {
  const [action, set] = useState<Command>();
  const choices: Command[] = [];
  const [now, tick] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const mins = Math.ceil((Date.parse(d.deadline) - now) / 60000);
  const pending = ["AVAILABLE", "RESERVED"].includes(d.status) && mins > 0;
  if (u.role === "donor" && pending && !d.handoverAt) {
    if (d.verifiedAt) choices.push("handover");
    choices.push("cancel");
  }
  if (u.role === "ngo") {
    if (pending && d.status === "AVAILABLE") choices.push("reserve");
    if (pending && d.status === "RESERVED") {
      if (!d.verifiedAt) choices.push("verify");
      if (d.handoverAt) choices.push("pickup");
      else choices.push("release");
      choices.push("reject", "fail");
    }
    if (d.status === "PICKED_UP") choices.push("distribute");
    if (pending && !d.reported) choices.push("report");
  }
  if (u.role === "admin") {
    if (pending && !d.handoverAt) choices.push("suspend");
    if (d.reported) choices.push("dismiss");
  }
  return (
    <section className="paper">
      <Status value={d.status} />
      <h2>
        {pending
          ? Math.floor(mins / 60) + "h " + (mins % 60) + "m left"
          : "Pickup window"}
      </h2>
      <p>Donor deadline · {date(d.deadline)}</p>
      <small>
        This is a collection deadline, not a food safety assessment. Follow your
        organization’s procedures.
      </small>
      {d.status === "RESERVED" && (
        <p>
          {d.handoverAt
            ? "Waiting for the collecting team to confirm pickup."
            : d.verifiedAt
              ? "Checklist complete. Waiting for donor handover."
              : "The collecting team must review the food in person."}
        </p>
      )}
      {d.reportReason && <p>Report · {d.reportReason}</p>}
      {choices.map((v, i) => (
        <button
          className={
            i === 0 && !["cancel", "suspend", "release", "report"].includes(v)
              ? "primary"
              : "outline"
          }
          key={v}
          onClick={() => set(v)}
        >
          {labels[v]}
        </button>
      ))}
      {action && (
        <Action action={action} id={d._id} close={() => set(undefined)} />
      )}
    </section>
  );
}
function Timeline({ id }: { id: string }) {
  const [page, set] = useState(1),
    q = useData<List<EventRow>>(
      "/donations/" + id + "/activities?page=" + page,
    );
  return (
    <section className="paper">
      <h2>Rescue timeline</h2>
      <Load q={q}>
        {(data) => (
          <>
            {data.items.map((a) => (
              <article className="event" key={a._id}>
                <span>{a.action}</span>
                <small>
                  {date(a.at)} {a.reason}
                </small>
              </article>
            ))}
            <Pager data={data} set={set} />
          </>
        )}
      </Load>
    </section>
  );
}
export function Details({ user }: { user: User }) {
  const { id } = useParams(),
    q = useData<Item>("/donations/" + id);
  return (
    <>
      <Link to="/dashboard" className="textlink">
        <ArrowLeft />
        Dashboard
      </Link>
      <Load q={q}>
        {(d) => (
          <>
            <div className="heading">
              <div>
                <div className="kicker">{d.donorName}</div>
                <h1>{d.title}</h1>
                <p>
                  {d.servings} estimated servings · {d.category} · {d.diet}
                </p>
              </div>
            </div>
            <div className="detail">
              <div className="paper">
                <h2>Donation details</h2>
                <p>{d.description}</p>
                {d.score != null && (
                  <p>
                    Match score {d.score} / 100 · {d.distance} km straight-line
                  </p>
                )}
                <dl>
                  {Object.entries({
                    "Prepared at": date(d.prepared),
                    "Handling history": d.handling,
                    Storage: d.storage,
                    Packaging: d.packaging,
                    Allergens: d.allergens,
                    Locality: d.area,
                    "Rescue team": d.agency || "Unassigned",
                    "Pickup instructions":
                      d.instructions ||
                      "Exact details shared after reservation",
                    ...(d.instructions && {
                      "Latitude, longitude": [...d.location.coordinates]
                        .reverse()
                        .join(", "),
                    }),
                  }).map(([key, v]) => (
                    <div key={key}>
                      <dt>{key}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div>
                <Controls u={user} d={d} />
                <Timeline id={d._id} />
              </div>
            </div>
          </>
        )}
      </Load>
    </>
  );
}
