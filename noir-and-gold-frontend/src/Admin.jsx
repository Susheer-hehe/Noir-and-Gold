import { useState } from "react";
import {
  Form,
  Action,
  Details,
  BookingEditor,
  Picture,
  useApp,
  useData,
  Result,
} from "./Shared";
import { id, label, zones } from "./api";
import { Order } from "./Guest";

const sections = [
  "dashboard",
  "reservations",
  "orders",
  "events",
  "tables",
  "menu",
  "staff",
  "promotions",
  "reviews",
  "users",
];
const schemas = {
  tables: {
    "number*": "number",
    zone: zones,
    "capacity*": "number",
    minimumSpend: "number",
    isAvailable: "checkbox",
    isUnderMaintenance: "checkbox",
  },
  menu: {
    "name*": "text",
    slug: "text",
    course: ["starter", "main", "dessert", "beverage"],
    description: "area",
    "price*": "number",
    memberDiscountPercent: "number",
    dietaryTags: { type: "text", title: "Dietary tags, comma separated" },
    isAvailable: "checkbox",
  },
  staff: {
    "fullName*": "text",
    role: ["server", "chef", "host", "manager", "sommelier"],
    email: "email",
    phone: "tel",
    zones: { type: "text", title: "Zones, comma separated" },
    shifts: {
      type: "area",
      title: "One shift per line · 2027-01-02T09:00 / 2027-01-02T17:00",
    },
    isActive: "checkbox",
    password: { type: "password", title: "Optional staff login password" },
  },
  promotions: {
    "title*": "text",
    description: "area",
    discountPercent: "number",
    "startDate*": "date",
    "endDate*": "date",
    isArchived: "checkbox",
  },
};
const keys = {
  users: "email role dietaryPreference seatingPreference isActive",
  menu: "course price memberDiscountPercent dietaryTags isAvailable isDeleted description",
  tables: "id zone capacity minimumSpend status isAvailable isUnderMaintenance",
  staff: "role phone email isActive zones shifts",
  promotions: "startDate endDate description discountPercent isArchived",
  reviews: "guestName body rating isApproved",
  reservations:
    "bookingRef tableId zone date time guestEmail partySize status specialRequests source",
  events:
    "eventRef contactEmail eventType venue guestCount date time specialRequests status paymentStatus depositAmount",
};
const filters = {
  tables: { date: "date", time: "time" },
  reservations: {
    date: "date",
    zone: [["", "All"], ...zones],
    guestName: "text",
    status: "text",
    sortBy: ["createdAt", "date", "time", "zone", "status", "guestName"],
    order: ["asc", "desc"],
  },
  orders: { date: "date", status: "text" },
  events: { status: "text", venue: [["", "All"], ...zones.slice(3)] },
  reviews: {
    approved: [
      ["", "All"],
      ["true", "Approved"],
      ["false", "Pending"],
    ],
  },
};
function states(kind, r) {
  if (kind === "orders")
    return [
      "confirmed",
      "preparing",
      "served",
      "completed",
      "cancelled",
    ].filter((s) => s !== r.status);
  if (kind === "reservations")
    return (
      {
        confirmed: ["seated", "cancelled", "no_show"],
        seated: ["completed", "no_show"],
      }[r.status] || []
    );
  if (kind === "events")
    return r.status === "pending" ? ["approved", "declined"] : [];
  return [];
}
export function Admin() {
  const { api, refresh, notify, confirmAction } = useApp();
  const [kind, select] = useState("dashboard"),
    [query, filter] = useState(""),
    [editing, edit] = useState(null);
  const base = kind === "users" ? "users" : "admin/" + kind;
  const list = useData(base + query),
    health = useData("health");
  function done() {
    notify("Record saved.");
    edit(null);
    refresh();
  }
  function showDelivery(result, prefix = "") {
    const accepted = result?.emailStatus === "accepted";
    notify(prefix + (accepted ? "Email accepted by EmailJS." :
      "Email unconfirmed. " + (result?.emailStatus || "Restart the backend.")),
      accepted ? "success" : "error");
  }
  function record(r) {
    const path = base + "/" + id(kind === "reservations" ? r.bookingRef : r.id);
    const title =
      r.title ||
      r.name ||
      r.fullName ||
      r.guestName ||
      r.contactName ||
      "Table " + r.number;
    const change = (name, tail, body) => (
      <Action
        key={name}
        run={async () => {
          if (await confirmAction(name + " for " + title + "?")) {
            const result = await api(path + tail, "PATCH", body);
            if (kind === "events") showDelivery(result, title + " — " + label(body.status) + ". ");
            else notify(
              title +
                " - " +
                (body.status ? label(body.status) : name + " successful") +
                ".",
            );
            refresh();
          }
        }}
      >
        {name}
      </Action>
    );
    return (
      <article key={path}>
        <h3>{title}</h3>
        <Picture
          url={r.imageUrl || r.bannerImageUrl}
          menuId={kind === "menu" ? r.id : null}
          alt={title}
        />
        {kind === "orders" ? (
          <Order row={r} />
        ) : (
          <Details row={r} keys={keys[kind]} />
        )}
        <footer>
          {(schemas[kind] ||
            (kind === "reservations" && r.status === "confirmed")) && (
            <button onClick={() => edit(r)}>Edit</button>
          )}
          {kind === "promotions" &&
            !r.isArchived &&
            change("Archive", "/archive", {})}
          {kind === "reviews" &&
            change(r.isApproved ? "Hide" : "Approve", "", {
              isApproved: !r.isApproved,
            })}
          {kind === "events" && r.status === "approved" && r.contactEmail && (
            <Action run={async () => {
              if (await confirmAction("Resend approval to " + r.contactEmail + "?")) {
                showDelivery(await api(path + "/resend-approval", "POST"));
              }
            }}>
              Resend approval email
            </Action>
          )}
          {states(kind, r).map((status) =>
            change(
              status === "approved"
                ? "Approve"
                : status === "declined"
                  ? "Decline"
                  : label(status),
              "/status",
              { status },
            ),
          )}
          {(schemas[kind] || kind === "reviews") && (
            <Action
              className="danger"
              run={async () => {
                if (await confirmAction("Remove " + title + "?")) {
                  await api(path, "DELETE");
                  notify(title + " removed.");
                  refresh();
                }
              }}
            >
              Remove
            </Action>
          )}
        </footer>
        {["menu", "promotions"].includes(kind) && (
          <details>
            <summary>Upload image</summary>
            <Form
              fields={{ "image*": "file" }}
              submit="Upload"
              save={async (d) => {
                const body = new FormData();
                body.append("image", d.image);
                await api(
                  path + (kind === "menu" ? "/image" : "/banner"),
                  "POST",
                  body,
                );
                notify("Image uploaded.");
                refresh();
              }}
            />
          </details>
        )}
      </article>
    );
  }
  return (
    <>
      <div className="tabs">
        {sections.map((k) => (
          <button
            className={kind === k ? "active" : ""}
            key={k}
            onClick={() => {
              edit(null);
              filter("");
              notify("");
              select(k);
            }}
          >
            {label(k)}
          </button>
        ))}
      </div>
      {editing ? (
        <article>
          <button onClick={() => edit(null)}>Back</button>
          {kind === "reservations" ? (
            <BookingEditor admin row={editing} done={done} />
          ) : (
            <Form
              fields={schemas[kind]}
              initial={{
                isAvailable: true,
                isActive: true,
                ...editing,
                shifts: editing.shifts
                  ?.map((s) => s.start + " / " + s.end)
                  .join("\n"),
              }}
              submit="Save record"
              save={async (d) => {
                for (const k of ["zones", "dietaryTags"])
                  if (k in schemas[kind])
                    d[k] = (d[k] || "")
                      .split(",")
                      .map((x) => x.trim())
                      .filter(Boolean);
                if (kind === "staff")
                  d.shifts = d.shifts
                    .split("\n")
                    .filter(Boolean)
                    .map((l) => {
                      const [start, end] = l.split("/").map((x) => x.trim());
                      return { start, end };
                    });
                await api(
                  base + (editing.id ? "/" + id(editing.id) : ""),
                  editing.id ? "PATCH" : "POST",
                  d,
                );
                done();
              }}
            />
          )}
        </article>
      ) : (
        <>
          {(schemas[kind] || kind === "reservations") && (
            <button className="gold" onClick={() => edit({})}>
              Add record
            </button>
          )}
          {filters[kind] && (
            <Form
              className="inline"
              key={kind}
              fields={filters[kind]}
              submit="Filter"
              save={(d) => {
                if (kind === "tables" && !!d.date !== !!d.time)
                  throw Error("Select both date and time.");
                filter("?" + new URLSearchParams(d));
                notify("Filters applied.");
              }}
            />
          )}
          <Result state={list}>
            {(rows) => (
              <div className="grid">
                {kind === "dashboard" ? (
                  <>
                    <article>
                      <h3>Today</h3>
                      <Details
                        row={rows.today}
                        keys={Object.keys(rows.today).join(" ")}
                      />
                    </article>
                    <article>
                      <h3>All time</h3>
                      <Details
                        row={rows.totals}
                        keys={Object.keys(rows.totals).join(" ")}
                      />
                    </article>
                    <article>
                      <h3>API connection</h3>
                      <p>
                        {health.data?.status === "ok"
                          ? "Online"
                          : health.error || "Checking…"}
                      </p>
                    </article>
                  </>
                ) : (
                  rows.map(record)
                )}
              </div>
            )}
          </Result>
        </>
      )}
    </>
  );
}
