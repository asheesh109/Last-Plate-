import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Menu, X, ArrowLeft } from "lucide-react";
import { Brand } from "./ui";
const links = [
  ["How it works", "how"],
  ["For donors", "donors"],
  ["For organizations", "organizations"],
];
const donor = "/register?role=donor",
  ngo = "/register?role=ngo";
const pictures = [
  [6995221, "A volunteer passes a packed food box to another person"],
  [6591151, "Volunteers pack fresh produce and bread"],
  [6591148, "A donation team sorts fresh produce together"],
] as const;
const steps = [
  [
    "List surplus food",
    "Share what’s available, how it was handled and when it needs collecting.",
  ],
  [
    "Match nearby",
    "Organizations see listings that fit their reach, preferences and capacity.",
  ],
  [
    "Reserve & collect",
    "One team reserves the food, checks it in person and confirms handover with the donor.",
  ],
  [
    "Confirm distribution",
    "The receiving team records distribution. Both sides can follow the rescue timeline.",
  ],
];
const previews = [
  [
    "Discovery",
    "map",
    "Find available food on a map or compare nearby listings.",
  ],
  [
    "Reservations",
    "reservations",
    "Track your collections, deadlines and handovers.",
  ],
  [
    "Timeline",
    "timeline",
    "See who needs to act next, from listing to distribution.",
  ],
  ["Impact", "impact", "Review completed rescues and estimated servings."],
];
export function Landing() {
  const [open, toggle] = useState(false),
    [slide, set] = useState(0),
    [preview, select] = useState(0);
  const nav = links.map(([text, id]) => (
    <a key={id} href={"#" + id} onClick={() => toggle(false)}>
      {text}
    </a>
  ));
  return (
    <div className="public">
      <header className="top wrap">
        <Brand />
        <button
          className="hamburger"
          aria-expanded={open}
          aria-label="Menu"
          onClick={() => toggle(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav className={open ? "expanded" : ""}>
          {nav}
          <Link to="/login">Login</Link>
          <Link className="primary" to="/register">
            Get started <ArrowUpRight />
          </Link>
        </nav>
      </header>
      <main>
        <section className="hero wrap">
          <div>
            <div className="kicker">Surplus food rescue network</div>
            <h1>
              Good food
              <br />
              deserves a<br />
              <i>
                second
                <br />
                destination.
              </i>
            </h1>
            <p>
              The Last Plate connects surplus food from weddings, restaurants,
              and events with nearby organizations that can put it to meaningful
              use.
            </p>
            <div className="actions">
              <Link className="primary" to={donor}>
                Donate Surplus Food <ArrowUpRight />
              </Link>
              <Link className="outline" to={ngo}>
                Find Available Food <ArrowRight />
              </Link>
            </div>
          </div>
          <figure>
            <img
              key={slide}
              src={"/photos/" + pictures[slide][0] + ".jpg"}
              alt={pictures[slide][1]}
            />
            <figcaption>
              <span>
                0{slide + 1} <span className="rule" /> 03
              </span>
              <div>
                <button
                  aria-label="Previous photo"
                  onClick={() => set((slide + 2) % 3)}
                >
                  <ArrowLeft />
                </button>
                <button
                  aria-label="Next photo"
                  onClick={() => set((slide + 1) % 3)}
                >
                  <ArrowRight />
                </button>
              </div>
            </figcaption>
          </figure>
        </section>
        <section className="problem">
          <div className="wrap duo">
            <img
              loading="lazy"
              src="/photos/6590933.jpg"
              alt="Hands packing vegetables for a food collection"
            />
            <div>
              <div className="kicker">The gap</div>
              <h2>
                A full kitchen.
                <br />
                An empty table.
              </h2>
              <p>
                When an event ends, a kitchen may have food to share but no one
                to call. A community kitchen a few streets away may have room to
                collect it, but no way to know it’s there.
              </p>
            </div>
          </div>
        </section>
        <section className="wrap blockspace" id="how">
          <div className="kicker">How it works</div>
          <h2>From one table to another.</h2>
          <ol className="journey">
            {steps.map(([title, copy], i) => (
              <li key={title}>
                <span>0{i + 1}</span>
                <h3>{title}</h3>
                <p>{copy}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="wrap paths">
          <h2>
            Two paths, <i>one purpose.</i>
          </h2>
          <div className="duo">
            {[
              [
                958545,
                "Food donors",
                "List surplus meals, connect with nearby organizations and follow each collection through distribution.",
                "Donate Surplus Food",
                donor,
                "donors",
                "A spread of prepared dishes",
              ],
              [
                6591148,
                "Rescue organizations",
                "Discover nearby donations, reserve what fits your capacity and coordinate a checked handover.",
                "Find Available Food",
                ngo,
                "organizations",
                "A team organizing food donations",
              ],
            ].map(([photo, title, copy, cta, path, id, alt]) => (
              <article id={String(id)} key={title}>
                <img
                  loading="lazy"
                  src={"/photos/" + photo + ".jpg"}
                  alt={String(alt)}
                />
                <h3>{title}</h3>
                <p>{copy}</p>
                <Link className="textlink" to={String(path)}>
                  {cta}
                  <ArrowUpRight />
                </Link>
              </article>
            ))}
          </div>
        </section>
        <section className="showcase blockspace">
          <div className="wrap">
            <div className="kicker">Inside the platform</div>
            <h2>See the rescue in progress.</h2>
            <div className="tabs">
              {previews.map(([name], i) => (
                <button
                  key={name}
                  aria-pressed={i === preview}
                  onClick={() => select(i)}
                >
                  {name}
                </button>
              ))}
            </div>
            <p>{previews[preview][2]}</p>
            <a
              href={"/preview/" + previews[preview][1] + ".png"}
              target="_blank"
              rel="noreferrer"
            >
              <img
                loading="lazy"
                alt={
                  previews[preview][0] +
                  " screen with fictional demo data. Open full image"
                }
                src={"/preview/" + previews[preview][1] + ".png"}
              />
            </a>
            <small>Actual workspace · Fictional demonstration data</small>
          </div>
        </section>
        <section className="wrap blockspace duo trust">
          <h2>
            Trust starts with
            <br />
            <i>clear information.</i>
          </h2>
          <div>
            {[
              [
                "Who can collect?",
                "An administrator reviews each rescue profile before it can reserve food. Profile approval is not an external certification.",
              ],
              [
                "How is a pickup checked?",
                "Donors describe handling, packaging and allergens. Collectors follow their own procedures and can reject a donation. A deadline does not establish food safety.",
              ],
              [
                "Who can see the pickup point?",
                "Matching uses straight-line distance. Nearby teams see an approximate location. Exact details are shared with the assigned team after reservation.",
              ],
              [
                "How is a rescue tracked?",
                "A dated timeline records successful changes. Only confirmed distributions count toward estimated servings.",
              ],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="closing">
          <div className="wrap">
            <h2>Make the next plate count.</h2>
            <Link className="primary" to="/register">
              Get Started <ArrowUpRight />
            </Link>
          </div>
        </section>
      </main>
      <footer className="wrap">
        <Brand />
        {nav}
        <small>Surplus food rescue · Demonstration project</small>
      </footer>
    </div>
  );
}
