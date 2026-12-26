import { useEffect, useState, useContext, createContext } from "react";
import { Search } from "lucide-react";
import { label } from "./api";
export const Context = createContext(null);
export const useApp = () => useContext(Context);
export function useData(path) {
  const { api, version } = useApp(),
    [state, set] = useState({});
  useEffect(() => {
    let live = true;
    if (path)
      api(path)
        .then((data) => {
          if (live) set({ path, api, data, version });
        })
        .catch((e) => {
          if (live) set({ path, api, error: e.message, version });
        });
    return () => {
      live = false;
    };
  }, [path, api, version]);
  // Preserve the list and scroll position while refreshing the same request.
  if (state.path !== path || state.api !== api) return {};
  if (state.error && state.version !== version) return {};
  function updateData(change) {
    set((current) =>
      current.path === path && current.api === api && current.data
        ? { ...current, data: change(current.data) }
        : current,
    );
  }
  return { ...state, updateData };
}
export function Empty({ title, hint, action, onClick, icon: Icon = Search }) {
  return (
    <section className="empty-state">
      <span>
        <Icon size={26} strokeWidth={1.5} />
      </span>
      <h3>{title}</h3>
      <p>{hint}</p>
      {action && (
        <button className="gold" onClick={onClick}>
          {action}
        </button>
      )}
    </section>
  );
}
export function Result({ state, children, empty }) {
  const { refresh } = useApp();
  if (state.error)
    return (
      <p role="alert">
        {state.error} <button onClick={refresh}>Retry</button>
      </p>
    );
  if (!state.data) return <p role="status">Loading…</p>;
  if (Array.isArray(state.data) && !state.data.length)
    return (
      empty || (
        <Empty
          title="No results"
          hint="There are no entries to display here yet."
        />
      )
    );
  return children(state.data);
}
export function Action({ run, children, pending = "Working…", ...props }) {
  const [busy, set] = useState(false),
    { notify } = useApp();
  return (
    <button
      type="button"
      {...props}
      disabled={busy || props.disabled}
      aria-busy={busy}
      onClick={async () => {
        notify("");
        set(true);
        try {
          await run();
        } catch (e) {
          notify(e.message, "error");
        } finally {
          set(false);
        }
      }}
    >
      {busy ? pending : children}
    </button>
  );
}
export function Form({
  fields = {},
  initial = {},
  submit,
  save,
  children,
  disabled = false,
  className = "",
}) {
  const [busy, set] = useState(false),
    [error, fail] = useState("");
  return (
    <form
      className={className}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const body = {};
        for (const f of e.currentTarget.elements) {
          if (!f.name || f.disabled) continue;
          if (f.type === "checkbox") body[f.name] = f.checked;
          else if (f.type === "file") {
            if (f.files[0]) body[f.name] = f.files[0];
          } else if (f.value !== "" || f.type === "textarea")
            body[f.name] =
              f.type === "number" || f.name === "rating"
                ? Number(f.value)
                : f.value;
        }
        set(true);
        fail("");
        try {
          await save(body);
        } catch (e) {
          fail(e.message);
        } finally {
          set(false);
        }
      }}
    >
      {Object.entries(fields).map(([name, spec]) => {
        const required = name.endsWith("*"),
          key = name.replace("*", "");
        const { type = spec, title = label(key) } =
          typeof spec === "object" && !Array.isArray(spec) ? spec : {};
        const value = initial[key] ?? "",
          props = { required, name: key };
        return (
          <label key={key}>
            {title}
            {Array.isArray(type) ? (
              <select {...props} defaultValue={value || undefined}>
                {type.map((x) => {
                  const [v, t] = Array.isArray(x) ? x : [x, label(x)];
                  return (
                    <option key={v} value={v}>
                      {t}
                    </option>
                  );
                })}
              </select>
            ) : type === "checkbox" ? (
              <input
                {...props}
                type="checkbox"
                defaultChecked={Boolean(value)}
              />
            ) : type === "area" ? (
              <textarea {...props} defaultValue={value} />
            ) : (
              <input
                {...props}
                type={type}
                min={type === "number" ? 0 : undefined}
                step={type === "number" ? "any" : undefined}
                accept={
                  type === "file"
                    ? "image/png,image/jpeg,image/webp"
                    : undefined
                }
                defaultValue={
                  type === "file"
                    ? undefined
                    : type === "date"
                      ? String(value).slice(0, 10)
                      : value
                }
              />
            )}
          </label>
        );
      })}
      {children}
      {error && <p role="alert">{error}</p>}
      <button className="gold" disabled={disabled || busy}>
        {busy ? "Working…" : submit}
      </button>
    </form>
  );
}
export function Details({ row, keys }) {
  return (
    <dl>
      {keys
        .split(" ")
        .filter((k) => row[k] != null && row[k] !== "")
        .map((k) => (
          <div key={k}>
            <dt>{label(k)}</dt>
            <dd>
              {typeof row[k] === "object"
                ? JSON.stringify(row[k])
                : String(row[k])}
            </dd>
          </div>
        ))}
    </dl>
  );
}
export function Picture({ url, menuId, alt = "" }) {
  const fallback =
    /^menu-(bev-[458]|dessert-[1-5]|main-[1-7]|starter-[1-5])$/.test(menuId)
      ? "/menu-images/" + menuId + ".jpg"
      : null;
  const src = /^\/api\/images\/[0-9a-f-]+$/i.test(url) ? url : fallback;
  if (!src) return null;
  return (
    <img
      loading="lazy"
      alt={alt}
      src={src}
      onError={(e) => {
        const image = e.currentTarget;
        if (fallback && image.getAttribute("src") !== fallback)
          image.src = fallback;
        else image.hidden = true;
      }}
    />
  );
}
export const guest = { "guestName*": "text", "guestEmail*": "email" };
export const when = { "date*": "date", "time*": "time" };
export function BookingEditor({ row = {}, admin = false, done }) {
  const { api, refresh, notify } = useApp();
  const [slot, set] = useState({
    date:
      row.date || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    time: row.time || "19:30",
  });
  const tables = useData("tables?" + new URLSearchParams(slot));
  const available = (tables.data || []).filter(
    (t) => t.status === "available" || t.id === row.tableId,
  );
  return (
    <Form
      fields={
        row.bookingRef
          ? {}
          : {
              "guestName*": "text",
              guestEmail: "email",
              source: ["walk-in", "phone"],
            }
      }
      submit="Save reservation"
      disabled={!available.length}
      save={async (d) => {
        await api(
          (admin ? "admin/" : "") +
            "reservations" +
            (row.bookingRef ? "/" + encodeURIComponent(row.bookingRef) : ""),
          row.bookingRef ? "PATCH" : "POST",
          { ...d, ...slot },
        );
        notify("Reservation saved.");
        done();
        refresh();
      }}
    >
      {Object.keys(slot).map((k) => (
        <label key={k}>
          {label(k)}
          <input
            required
            type={k}
            value={slot[k]}
            onChange={(e) => set({ ...slot, [k]: e.target.value })}
          />
        </label>
      ))}
      {tables.error && <p role="alert">{tables.error}</p>}
      <label>
        Table
        <select
          key={slot.date + slot.time}
          name="tableId"
          required
          defaultValue={row.tableId}
        >
          {available.map((t) => (
            <option key={t.id} value={t.id}>
              Table {t.number} · {t.zone} · Seats {t.capacity}
            </option>
          ))}
        </select>
      </label>
      <label>
        Party size
        <input
          type="number"
          name="partySize"
          min="1"
          required
          defaultValue={row.partySize || 2}
        />
      </label>
      <label>
        Requests
        <textarea name="specialRequests" defaultValue={row.specialRequests} />
      </label>
    </Form>
  );
}
