import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  CircleAlert,
  Maximize,
  Minimize,
  ShoppingBag,
  UserRound,
  X,
  Menu as MenuIcon,
  RotateCw,
} from "lucide-react";
import { createClient, today, dinnerSlot, pastSlot, money, readSession, saveSession } from "./api";
import Checkout from "./Checkout";
import { Context, useApp, useData, Form } from "./Shared";
import {
  Menu,
  Cart,
  Offers,
  Reviews,
  Events,
  Bookings,
  Saved,
  Account,
  Auth,
} from "./Guest";
import { Admin } from "./Admin";
import { mountScene } from "./scene";

const rooms = [
  [
    "Entrance",
    "The Crystal",
    "Entrance",
    "Glass doors open onto the reception desk and candlelit dining room.",
  ],
  [
    "Dining room",
    "Main Dining",
    "Vault",
    "Velvet chairs, walnut floors and warm light beneath the brass chandeliers.",
  ],
  [
    "Bar lounge",
    "The Marble",
    "Counter",
    "Pull up a stool beneath the row of pendant lights.",
  ],
  [
    "Private dining",
    "The Velvet",
    "Lounge",
    "A quiet corner behind a screen of walnut and brass.",
  ],
  [
    "Terrace",
    "Skyline",
    "Terrace",
    "An open-air table by the fire, with city lights on the horizon.",
  ],
];
const screens = {
  Menu,
  Cart,
  Offers,
  Reviews,
  Events,
  Bookings,
  Saved,
  Account,
  Admin,
  "Sign in": Auth,
  Register: Auth,
};
function Brand({ onClick }) {
  return (
    <button className="brand" onClick={onClick}>
      <svg
        viewBox="0 0 44 44"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.35"
        aria-hidden="true"
      >
        <path d="M22 1 40 12v20L22 43 4 32V12Z M13 31V13L31 31V13M9 13h8M27 31h8M22 1v9M22 34v9" />
      </svg>
      <span>
        NOIR <i>&amp;</i> GOLD
      </span>
    </button>
  );
}
const empty = [];
function Viewport({
  room,
  mode,
  rows,
  selection,
  onRoom,
  onPick,
  expanded,
  paused,
}) {
  const el = useRef(),
    engine = useRef(),
    callbacks = useRef();
  const [failed, setFailed] = useState(false);
  callbacks.current = { onRoom, onPick };
  useEffect(() => {
    try {
      engine.current = mountScene(
        el.current,
        (n) => callbacks.current.onRoom(n),
        (n) => callbacks.current.onPick(n),
      );
    } catch (e) {
      console.error(e);
      setFailed(true);
    }
    return () => engine.current?.dispose();
  }, []);
  useEffect(
    () => engine.current?.update(mode, room, rows, selection),
    [mode, room, rows, selection],
  );
  useEffect(() => engine.current?.drawer(expanded), [expanded]);
  useEffect(() => engine.current?.pause(paused), [paused]);
  return (
    <>
      <div ref={el} className="scene" />
      {failed && (
        <div className="fallback">
          3D view unavailable. Enable WebGL or use the reservation list.
        </div>
      )}
    </>
  );
}
function Tour({ room, onRoom }) {
  const [, a, b, desc] = rooms[room];
  const [full, setFull] = useState(false);
  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  return (
    <section className="tour">
      <div className="tour-body">
        <div className="copy" key={room} aria-live="polite">
          <small>
            <span className="diamond" /> Virtual tour <span className="hair" />{" "}
            0{room + 1} / 05
          </small>
          <h1>
            {a} <i>{b}</i>
          </h1>
          <p>{desc}</p>
          <p className="seat-tip">Select a chair or table to reserve.</p>
        </div>
        <div className="arrows">
          {document.fullscreenEnabled && (
            <button
              className="icon expand"
              aria-label="Toggle fullscreen"
              onClick={() =>
                full
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen().catch(() => {})
              }
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
          )}
          <button
            className="ring"
            aria-label="Previous room"
            onClick={() => onRoom((room + 4) % 5)}
          >
            <ArrowLeft />
          </button>
          <button
            className="ring light"
            aria-label="Next room"
            onClick={() => onRoom((room + 1) % 5)}
          >
            <ArrowRight />
          </button>
        </div>
      </div>
      <nav className="stops" aria-label="Choose a room">
        {rooms.map(([name], i) => (
          <button
            key={name}
            aria-current={room === i ? "step" : undefined}
            aria-label={name}
            onClick={() => onRoom(i)}
          >
            <b>0{i + 1}</b>
            <span>{name}</span>
          </button>
        ))}
      </nav>
    </section>
  );
}
function Booking({
  slot,
  change,
  state,
  selected,
  pick,
  expanded,
  expand,
  back,
}) {
  const { user, go, api, refresh } = useApp();

  const [party, setParty] = useState(2);
  const [refreshed, setRefreshed] = useState(false);
  useEffect(() => {
    if (!refreshed) return;
    const timer = setTimeout(() => setRefreshed(false), 2500);
    return () => clearTimeout(timer);
  }, [refreshed]);
  const t = state.data?.find(
      (r) => r.number === selected?.number && r.zone === selected?.zone,
    ),
    ok = t?.status === "available" && !pastSlot(slot);
  const reserve = async (data) => {
    if (pastSlot(slot)) throw Error("Choose a future time in Karachi.");
    if (!user) {
      go("Sign in");
      return;
    }
    if (!ok) throw Error("Please select an available table.");
    const result = await api("reservations", "POST", {
      ...slot,
      tableId: t.id,
      partySize: party,
      ...data,
    });
    go("Payment", result);
  };
  return (
    <section className={"booking" + (expanded ? " opened" : "")}>
      <aside className="guide">
        <small>{selected ? "Table view" : "Floor plan"}</small>
        <h2>{selected ? "Table " + selected.number : "Select a table"}</h2>
        {t ? (
          <>
            <p>{t.zone}</p>
            <p>
              {t.capacity} seats · {money(t.minimumSpend)} minimum
            </p>
            <p>{t.status}</p>
            <button onClick={() => pick(null)}>
              <ArrowLeft /> All tables
            </button>
          </>
        ) : selected ? (
          <button onClick={() => pick(null)}>
            <ArrowLeft /> All tables
          </button>
        ) : (
          <p className="legend">
            <span>Available</span>
            <span>Unavailable</span>
          </p>
        )}
      </aside>
      <button className="mobile gold" onClick={() => expand(true)}>
        Reservation details <ArrowRight />
      </button>
      <aside className="sheet">
        <div className="row">
          <div>
            <small>Noir &amp; Gold</small>
            <h2>{selected ? "Table " + selected.number : "Reserve a table"}</h2>
          </div>
          <button
            className="icon"
            aria-label="Close reservation"
            onClick={back}
          >
            <X />
          </button>
        </div>
        <>
          {selected && (
            <div className="seat-summary" role="status">
              <strong>{selected.zone}</strong>
              <span>
                {t
                  ? t.capacity +
                    " seats · " +
                    money(t.minimumSpend) +
                    " minimum"
                  : ""}
              </span>
              <span className={ok ? "available" : ""}>
                {state.error
                  ? "Availability unknown"
                  : pastSlot(slot)
                    ? "Choose a future time in Karachi."
                    : !slot.date || !slot.time
                      ? "Choose a date and time"
                      : !state.data
                        ? "Checking availability…"
                        : ok
                          ? "Available"
                          : "Unavailable · Try another time or table"}
              </span>
            </div>
          )}
          <div className="pair">
            {["date", "time"].map((k) => (
              <label key={k}>
                {k}{" "}
                <input
                  required
                  type={k}
                  min={k === "date" ? today() : undefined}
                  value={slot[k]}
                  onChange={(e) => change({ ...slot, [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <div className="row">
            <span>
              {refreshed && state.data ? "Updated" : "Karachi time"} ·{" "}
              {pastSlot(slot)
                ? "Choose a future time"
                : !slot.date || !slot.time
                  ? "Choose date and time"
                  : state.error
                    ? "Availability unknown"
                    : state.data
                      ? state.data.filter((x) => x.status === "available")
                          .length + " available"
                      : "Checking availability"}
            </span>
            <button
              className="icon"
              aria-label="Refresh tables"
              onClick={() => {
                refresh();
                setRefreshed(true);
              }}
            >
              <RotateCw />
            </button>
          </div>
          {state.error && <p role="alert">{state.error}</p>}
          <label>
            Table
            <select
              value={t?.id || ""}
              onChange={(e) => {
                const row = state.data?.find((r) => r.id === e.target.value);
                pick(row ? { number: row.number, zone: row.zone } : null);
              }}
            >
              <option value="">Select on the map or here</option>
              {state.data?.map((r) => (
                <option
                  key={r.id}
                  value={r.id}
                  disabled={r.status !== "available"}
                >
                  Table {r.number} · {r.zone} · {r.capacity} seats · {r.status}
                </option>
              ))}
            </select>
          </label>
          <label>
            Party size
            <select value={party} onChange={(e) => setParty(+e.target.value)}>
              {Array.from(
                { length: Math.min(500, Math.max(party, t?.capacity || 8)) },
                (_, i) => (
                  <option value={i + 1} key={i}>
                    {i + 1} {i ? "guests" : "guest"}
                  </option>
                ),
              )}
            </select>
          </label>
          {t && party > t.capacity && (
            <p role="alert">Choose a smaller party or a larger table.</p>
          )}
          <Form
            key={user?.id || "guest"}
            fields={user ? { "name*": "text", specialRequests: "area" } : {}}
            initial={{ name: user?.fullName }}
            disabled={!ok || party > t?.capacity}
            save={reserve}
            submit={
              selected && state.data && !ok
                ? "Unavailable"
                : user
                  ? "Pay 20% deposit" +
                    (t
                      ? " " + money(Math.round(t.minimumSpend * 20) / 100)
                      : "")
                  : "Sign in to reserve"
            }
          />
          {selected && (
            <button onClick={() => pick(null)}>Back to floor plan</button>
          )}
        </>
      </aside>
    </section>
  );
}
function Workspace({ page, reference }) {
  const { user, go, notice, question, answer } = useApp(),
    dialog = useRef();
  const Page = screens[page];
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={page}
      onCancel={(e) => {
        e.preventDefault();
        question ? answer(false) : go(null);
      }}
    >
      <div className="row">
        <div>
          <small>Noir & Gold</small>
          <h2>{page}</h2>
        </div>
        <button className="ring" aria-label="Close" onClick={() => go(null)}>
          <X />
        </button>
      </div>
      <nav className="tabs">
        {[
          "Menu",
          "Cart",
          "Offers",
          "Events",
          "Reviews",
          ...(user
            ? ["Saved", "Bookings", "Account"]
            : ["Sign in", "Register"]),
          ...(user?.role === "admin" ? ["Admin"] : []),
        ].map((p) => (
          <button
            className={page === p ? "active" : ""}
            key={p}
            onClick={() => go(p)}
          >
            {p}
          </button>
        ))}
      </nav>
      <div key={page} className="content">
        <Page register={page === "Register"} reference={reference} />
      </div>
      <div className="toast-area" role="status" aria-atomic="true">
        {notice && (
          <div className="feedback" key={notice.id} data-kind={notice.kind}>
            {notice.kind === "error" ? <CircleAlert /> : <CheckCircle2 />}
            <span>{notice.text}</span>
          </div>
        )}
      </div>
      {question && (
        <div
          className="decision"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="decision-title"
          onKeyDown={(e) => {
            if (e.key === "Tab") {
              e.preventDefault();
              const buttons = e.currentTarget.querySelectorAll("button");
              (document.activeElement === buttons[0]
                ? buttons[1]
                : buttons[0]
              ).focus();
            }
          }}
        >
          <article>
            <small>Noir &amp; Gold</small>
            <h3 id="decision-title">{question.text}</h3>
            <footer>
              <button autoFocus onClick={() => answer(false)}>
                Cancel
              </button>
              <button className="gold" onClick={() => answer(true)}>
                Confirm
              </button>
            </footer>
          </article>
        </div>
      )}
    </dialog>
  );
}
function Restaurant({ restoring }) {
  const { user, go, page, reference, cart } = useApp();
  const [room, onRoom] = useState(0),
    [mode, setMode] = useState("tour"),
    [selection, pick] = useState(null),
    [expanded, expand] = useState(false);
  const [slot, setSlot] = useState(() => dinnerSlot());
  const state = useData(
    mode === "reserve" && slot.date && slot.time && !pastSlot(slot)
      ? "tables?" + new URLSearchParams(slot)
      : null,
  );
  const rows = state.data || empty;
  function changeMode(m) {
    pick(null);
    setMode(m);
    expand(false);
  }
  useEffect(() => {
    const key = (e) => {
      if (page || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key === "Escape") changeMode("tour");
      if (mode === "tour" && ["ArrowRight", "ArrowLeft"].includes(e.key))
        onRoom((i) => (i + (e.key === "ArrowRight" ? 1 : 4)) % 5);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [mode, page]);
  return (
    <main className={mode} inert={page === "Payment"}>
      <Viewport
        room={room}
        mode={mode}
        rows={rows}
        selection={selection}
        onRoom={onRoom}
        onPick={(seat) => {
          pick(seat);
          setMode("reserve");
          expand(window.matchMedia("(max-width: 930px)").matches);
        }}
        expanded={expanded}
        paused={!!page}
      />
      <div className="shade" />
      <header>
        <Brand onClick={() => changeMode("tour")} />
        <nav>
          <button
            className={mode === "tour" ? "active" : ""}
            onClick={() => changeMode("tour")}
          >
            3D Tour
          </button>
          {["Menu", "Events", "Reviews"].map((p) => (
            <button key={p} onClick={() => go(p)}>
              {p}
            </button>
          ))}
        </nav>
        <div className="tools">
          <button
            className="mobile icon"
            aria-label="Browse pages"
            onClick={() => go("Menu")}
          >
            <MenuIcon />
          </button>
          <button
            className="icon cart"
            aria-label="Cart"
            onClick={() => go("Cart")}
          >
            <ShoppingBag />
            {cart.length > 0 && <b>{cart.reduce((n, x) => n + x.qty, 0)}</b>}
          </button>
          <button
            className="account"
            disabled={restoring}
            aria-label="Account"
            onClick={() => go(user ? "Account" : "Sign in")}
          >
            <UserRound />
            <span>{restoring ? "Account" : user ? user.fullName.split(" ")[0] : "Sign in"}</span>
          </button>
          <button
            className="gold"
            onClick={() => changeMode(mode === "tour" ? "reserve" : "tour")}
          >
            {mode === "tour" ? (
              <>
                Reserve <span>a table</span>
                <ArrowUpRight />
              </>
            ) : (
              <>
                Tour <ArrowLeft />
              </>
            )}
          </button>
        </div>
      </header>
      {mode === "tour" ? (
        <Tour room={room} onRoom={onRoom} />
      ) : (
        <Booking
          slot={slot}
          change={setSlot}
          state={state}
          selected={selection}
          pick={pick}
          expanded={expanded}
          expand={expand}
          back={() => (expanded ? expand(false) : changeMode("tour"))}
        />
      )}
      {page && page !== "Payment" && (
        <Workspace page={page} reference={reference} />
      )}
    </main>
  );
}
export default function App() {
  const [page, setPage] = useState(null),
    [reference, ref] = useState(""),
    [notice, setNotice] = useState(null);
  const noticeId = useRef(0);
  function notify(text, kind = "success") {
    setNotice(text ? { text, kind, id: ++noticeId.current } : null);
  }
  const [cart, setCart] = useState([]),
    [version, setVersion] = useState(0),
    [user, updateUser] = useState(null),
    [token, setToken] = useState(readSession);
  const currentToken = useRef(token);
  const [restoreError, setRestoreError] = useState("");
  const [question, ask] = useState(null);
  function confirmAction(text) {
    notify("");
    return new Promise((resolve) =>
      ask({ text, resolve, trigger: document.activeElement }),
    );
  }
  function answer(ok) {
    question.resolve(ok);
    ask(null);
    requestAnimationFrame(() => question.trigger?.focus());
  }
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), notice.kind === "error" ? 5500 : 2400);
    return () => clearTimeout(timer);
  }, [notice]);
  const refresh = () => setVersion((x) => x + 1);
  function go(p, r = "") {
    notify("");
    ref(r);
    setPage(p);
  }
  function clear() {
    setCart([]);
  }
  function signOut() {
    currentToken.current = "";
    saveSession("");
    setRestoreError("");
    ask(null);
    clear();
    setToken("");
    updateUser(null);
    go("Sign in");
  }
  function signIn(r) {
    currentToken.current = r.accessToken;
    saveSession(r.accessToken);
    updateUser(r.user);
    setToken(r.accessToken);
    go(null);
  }
  const api = useMemo(() => createClient(token, () => {
    if (currentToken.current === token) signOut();
  }), [token]);
  useEffect(() => {
    if (!token || user || restoreError) return;
    let active = true;
    api("auth/me")
      .then(profile => {
        if (active && currentToken.current === token) updateUser(profile);
      })
      .catch(error => {
        if (active && currentToken.current === token) setRestoreError(error.message);
      });
    return () => { active = false; };
  }, [token, user, api, restoreError]);
  if (token && !user && restoreError) {
    return (
      <section className="checkout">
        <article>
          <small>NOIR &amp; GOLD</small>
          <p role="alert">{restoreError}</p>
          <button className="gold" onClick={() => setRestoreError("")}>Retry</button>
          <button onClick={signOut}>Sign out</button>
        </article>
      </section>
    );
  }
  function adjust(m, n) {
    const qty = cart.find((item) => item.m.id === m.id)?.qty || 0;
    if (!qty && n > 0) notify(m.name + " added to cart");
    else if (qty + n <= 0) notify(m.name + " removed from cart");
    else notify(m.name + " · " + (qty + n) + " in cart");
    setCart((items) =>
      items.some((r) => r.m.id === m.id)
        ? items
            .map((r) => (r.m.id === m.id ? { m, qty: r.qty + n } : r))
            .filter((r) => r.qty > 0)
        : n > 0 ? [...items, { m, qty: n }] : items,
    );
  }
  return (
    <Context.Provider
      value={{
        user,
        api,
        cart,
        adjust,
        clear,
        go,
        page,
        reference,
        version,
        refresh,
        updateUser,
        signIn,
        signOut,
        notice,
        question,
        confirmAction,
        answer,
        notify,
      }}
    >
      <Restaurant restoring={Boolean(token && !user)} />
      {page === "Payment" && <Checkout reference={reference} />}
    </Context.Provider>
  );
}
