import { useState } from "react";
import {
  Empty,
  Form,
  Action,
  Result,
  Picture,
  Details,
  useApp,
  useData,
  guest,
  when,
  BookingEditor,
} from "./Shared";
import { zones, id, money } from "./api";
import {
  Heart,
  LoaderCircle,
  Plus,
  Minus,
  Trash2,
  CalendarDays,
  ShoppingBag,
} from "lucide-react";

const courses = ["starter", "main", "dessert", "beverage"];
const cost = (m, user) =>
  user?.role === "member" ? (m.memberPrice ?? m.price) : m.price;
export function Menu() {
  const { api, user, go, cart, adjust, refresh, notify } = useApp();
  const [course, setCourse] = useState(""),
    [tag, setTag] = useState("");
  const menu = useData(
    "menu?" +
      new URLSearchParams({ ...(course && { course }), ...(tag && { tag }) }),
  );
  const saved = useData(user ? "menu/favourites" : null);
  return (
    <>
      <div className="tabs">
        {["", ...courses].map((c) => (
          <button
            className={course === c ? "active" : ""}
            key={c}
            onClick={() => setCourse(c)}
          >
            {c || "All dishes"}
          </button>
        ))}
        <select
          aria-label="Diet"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
        >
          <option value="">All diets</option>
          {["vegetarian", "vegan", "gluten-free", "halal"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <button className="gold" onClick={() => go("Cart")}>
          Cart · {cart.reduce((a, b) => a + b.qty, 0)}
        </button>
      </div>
      <Result state={menu}>
        {({ items }) => (
          <div className="grid">
            {!items.length && (
              <Empty
                title="No matching dishes"
                hint="Try another course or dietary preference."
                action="Reset filters"
                onClick={() => {
                  setCourse("");
                  setTag("");
                }}
              />
            )}
            {items.map((m) => {
              const qty = cart.find((item) => item.m.id === m.id)?.qty || 0;
              const fav = saved.data?.some((f) => f.menuItemId === m.id);
              return (
                <article key={m.id} className="dish">
                  <Picture url={m.imageUrl} menuId={m.id} alt={m.name} />
                  <small>{m.course}</small>
                  <h3>{m.name}</h3>
                  <p>{m.description}</p>
                  <p>{m.dietaryTags?.join(" · ")}</p>
                  <strong>
                    {money(m.price)}{" "}
                    {m.memberDiscountPercent > 0 &&
                      " · Members " + money(m.memberPrice)}
                  </strong>
                  <footer>
                    {qty ? (
                      <>
                        <div
                          className="dish-quantity"
                          role="group"
                          aria-label={m.name + " quantity"}
                        >
                          <button
                            aria-label={"Subtract one " + m.name}
                            onClick={() => adjust(m, -1)}
                          >
                            <Minus />
                          </button>
                          <output aria-label="Quantity in cart">{qty}</output>
                          <button
                            aria-label={"Add one " + m.name}
                            onClick={() => adjust(m, 1)}
                          >
                            <Plus />
                          </button>
                        </div>
                        <button
                          title="Remove from cart"
                          aria-label={"Remove " + m.name + " from cart"}
                          onClick={() => adjust(m, -qty)}
                        >
                          <Trash2 />
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => adjust(m, 1)}
                        aria-label={"Add " + m.name + " to cart"}
                      >
                        <Plus /> Add to cart
                      </button>
                    )}
                    <Action
                      aria-label={fav ? "Unsave" : "Save"}
                      aria-pressed={Boolean(fav)}
                      disabled={Boolean(user && !saved.data && !saved.error)}
                      pending={<LoaderCircle className="saving-dish" />}
                      run={async () => {
                        if (!user) return go("Sign in");
                        if (saved.error) {
                          refresh();
                          return notify("Reloading saved dishes. Please try again.", "error");
                        }
                        const entry = await api(
                          "menu/favourites" + (fav ? "/" + id(m.id) : ""),
                          fav ? "DELETE" : "POST",
                          fav ? undefined : { menuItemId: m.id },
                        );
                        saved.updateData((list) =>
                          fav
                            ? list.filter((item) => item.menuItemId !== m.id)
                            : [...list, entry],
                        );
                        notify(fav ? m.name + " removed from Saved" : m.name + " saved");
                      }}
                    >
                      <Heart fill={fav ? "currentColor" : "none"} />
                    </Action>
                  </footer>
                </article>
              );
            })}
          </div>
        )}
      </Result>
    </>
  );
}
export function Cart() {
  const { cart, adjust, api, user, go } = useApp();
  if (!cart.length)
    return (
      <Empty
        icon={ShoppingBag}
        title="Your cart is empty"
        hint="Choose a dish and it will appear here."
        action="Browse menu"
        onClick={() => go("Menu")}
      />
    );
  return (
    <article>
      {cart.map(({ m, qty }) => (
        <div key={m.id} className="row">
          <span>
            {m.name} · {money(cost(m, user) * qty)}
          </span>
          <footer>
            <button aria-label="Subtract one" onClick={() => adjust(m, -1)}>
              <Minus />
            </button>
            {qty}
            <button aria-label="Add one" onClick={() => adjust(m, 1)}>
              <Plus />
            </button>
          </footer>
        </div>
      ))}
      <h3>
        Total {money(cart.reduce((a, r) => a + r.qty * cost(r.m, user), 0))}
      </h3>
      <Form
        fields={user ? {} : guest}
        submit="Continue to payment"
        save={async (d) => {
          const r = await api("orders", "POST", {
            ...d,
            items: cart.map(({ m, qty }) => ({
              menuItemId: m.id,
              quantity: qty,
            })),
          });
          go("Payment", r);
        }}
      />
    </article>
  );
}
export function Order({ row }) {
  return (
    <>
      <Details row={row} keys="guestName createdAt status" />
      <p>{row.items?.map((i) => i.quantity + " × " + i.name).join(", ")}</p>
      <strong>
        {money(row.finalTotal)} · Saved{" "}
        {money(row.memberDiscountSaved ?? row.discountApplied)}
      </strong>
    </>
  );
}
export function Saved() {
  const state = useData("menu/favourites"),
    { api, notify, go } = useApp();
  return (
    <Result
      state={state}
      empty={
        <Empty
          icon={Heart}
          title="Save your favourites"
          hint="Tap the heart on any dish to keep it here for your next visit."
          action="Explore the menu"
          onClick={() => go("Menu")}
        />
      }
    >
      {(list) => (
        <div className="grid">
          {list.map((f) => {
            const path = "menu/favourites/" + id(f.menuItemId);
            return (
              <article key={f.menuItemId}>
                <Picture
                  url={f.menuItem?.imageUrl}
                  menuId={f.menuItemId}
                  alt={f.menuItem?.name}
                />
                <h3>{f.menuItem?.name || "Unavailable dish"}</h3>
                <p>{f.menuItem?.description}</p>
                <Form
                  fields={{ note: "area" }}
                  initial={f}
                  submit="Save note"
                  save={async (d) => {
                    const updated = await api(path, "PATCH", d);
                    state.updateData((items) => items.map((item) =>
                      item.menuItemId === f.menuItemId ? updated : item,
                    ));
                    notify("Note saved.");
                  }}
                />
                <Action
                  run={async () => {
                    await api(path, "DELETE");
                    state.updateData((items) =>
                      items.filter((item) => item.menuItemId !== f.menuItemId),
                    );
                    notify((f.menuItem?.name || "Dish") + " removed from Saved");
                  }}
                >
                  Remove
                </Action>
              </article>
            );
          })}
        </div>
      )}
    </Result>
  );
}
export function Offers() {
  const data = useData("promotions");
  return (
    <Result state={data}>
      {({ promotions }) => (
        <div className="grid">
          {!promotions.length && (
            <Empty
              title="No current offers"
              hint="Seasonal menus and special offers will appear here."
            />
          )}
          {promotions.map((p) => (
            <article key={p.id}>
              <Picture url={p.bannerImageUrl} />
              <h3>{p.title}</h3>
              <p>{p.description}</p>
              <strong>{p.discountPercent}% off</strong>
              <p>
                {p.startDate.slice(0, 10)} – {p.endDate.slice(0, 10)}
              </p>
            </article>
          ))}
        </div>
      )}
    </Result>
  );
}
export function Auth({ register = false }) {
  const { api, signIn, go } = useApp();
  return (
    <article>
      <h3>{register ? "Join Noir & Gold" : "Welcome back"}</h3>
      <Form
        fields={{
          ...(register && { "fullName*": "text" }),
          "email*": "email",
          "password*": "password",
        }}
        submit={register ? "Create account" : "Sign in"}
        save={async (d) =>
          signIn(
            await api("auth/" + (register ? "register" : "login"), "POST", d),
          )
        }
      />
      <button onClick={() => go(register ? "Sign in" : "Register")}>
        {register ? "Already registered? Sign in" : "Create account"}
      </button>
    </article>
  );
}
export function Account() {
  const profile = useData("users/profile"),
    { api, signOut, notify, confirmAction, refresh, updateUser } = useApp();
  return (
    <Result state={profile}>
      {(p) => (
        <div className="grid">
          <article>
            <h3>{p.fullName}</h3>
            <p>{p.email}</p>
            <Form
              fields={{
                "fullName*": "text",
                dietaryPreference: "text",
                seatingPreference: "text",
              }}
              submit="Save profile"
              initial={p}
              save={async (d) => {
                await api("users/profile", "PATCH", d);
                updateUser(await api("auth/me"));
                refresh();
                notify("Profile saved.");
              }}
            />
            <footer>
              <button onClick={signOut}>Sign out</button>
              <Action
                className="danger"
                run={async () => {
                  if (await confirmAction("Permanently delete your account?")) {
                    await api("users/profile", "DELETE");
                    signOut();
                  }
                }}
              >
                Delete account
              </Action>
            </footer>
          </article>
          <article>
            <h3>Change password</h3>
            <Form
              fields={{
                "currentPassword*": "password",
                "newPassword*": "password",
              }}
              submit="Update password"
              save={async (d) => {
                await api("auth/change-password", "POST", d);
                refresh();
                notify("Password updated.");
              }}
            />
          </article>
        </div>
      )}
    </Result>
  );
}
export function Bookings() {
  const data = useData("users/bookings"),
    { api, refresh, go, notify, confirmAction } = useApp();
  const [edit, set] = useState(),
    [found, find] = useState();
  if (edit)
    return (
      <article>
        <button onClick={() => set(null)}>Back</button>
        <BookingEditor
          row={edit}
          done={() => {
            set(null);
            find(null);
          }}
        />
      </article>
    );
  return (
    <Result state={data}>
      {({ reservations, orders }) => (
        <>
          <Form
            className="inline"
            fields={{ "bookingRef*": "text" }}
            submit="Find booking"
            save={async (d) =>
              find(await api("reservations/" + id(d.bookingRef)))
            }
          />
          {found && <button onClick={() => find(null)}>Show all</button>}
          <div className="grid">
            {!reservations.length && !found && (
              <Empty
                icon={CalendarDays}
                title="No reservations yet"
                hint="Choose a seat on the 3D tour to reserve a table."
              />
            )}
            {(found ? [found] : reservations).map((r) => (
              <article key={r.bookingRef}>
                <h3>{r.zone}</h3>
                <Details
                  row={r}
                  keys="date time tableId partySize status specialRequests bookingRef"
                />
                {r.status === "confirmed" && (
                  <footer>
                    <button onClick={() => set(r)}>Edit</button>
                    <Action
                      run={async () => {
                        if (
                          await confirmAction(
                            "Cancel this reservation? Contact the restaurant about any paid deposit.",
                          )
                        ) {
                          await api(
                            "reservations/" + id(r.bookingRef),
                            "DELETE",
                          );
                          notify("Reservation cancelled.");
                          find(null);
                          refresh();
                        }
                      }}
                    >
                      Cancel
                    </Action>
                  </footer>
                )}
                {r.status === "completed" && (
                  <button onClick={() => go("Reviews", r.bookingRef)}>
                    Write review
                  </button>
                )}
              </article>
            ))}
          </div>
          <h3>Order history</h3>
          <div className="grid">
            {!orders.length && (
              <Empty
                icon={ShoppingBag}
                title="No orders yet"
                hint="Your paid orders will appear here."
                action="Browse menu"
                onClick={() => go("Menu")}
              />
            )}
            {orders.map((o) => (
              <article key={o.id}>
                <Order row={o} />
              </article>
            ))}
          </div>
        </>
      )}
    </Result>
  );
}
export function Events() {
  const { api, user, refresh, go, notify, confirmAction } = useApp(),
    [edit, set] = useState(),
    [detail, show] = useState();
  const data = useData(user ? "events" : null);
  if (!user)
    return (
      <div className="grid">
        {zones.slice(3).map((z) => (
          <article key={z}>
            <h3>{z}</h3>
            <button onClick={() => go("Sign in")}>
              Sign in to request an event
            </button>
          </article>
        ))}
      </div>
    );
  if (edit)
    return (
      <article>
        <button onClick={() => set(null)}>Back</button>
        <Form
          fields={{
            venue: zones.slice(3),
            ...when,
            "guestCount*": "number",
            eventType: "text",
            specialRequests: "area",
          }}
          initial={edit}
          submit={edit.id ? "Save changes" : "Send request"}
          save={async (d) => {
            await api(
              "events" + (edit.id ? "/" + id(edit.id) : ""),
              edit.id ? "PATCH" : "POST",
              d,
            );
            notify(edit.id ? "Event updated." : "Event sent for approval.");
            set(null);
            refresh();
          }}
        />
      </article>
    );
  return (
    <>
      {!!data.data?.length && (
        <button className="gold" onClick={() => set({ guestCount: 10 })}>
          Request event
        </button>
      )}
      <Result
        state={data}
        empty={
          <Empty
            icon={CalendarDays}
            title="Plan a private gathering"
            hint="Choose the private dining room or skyline terrace. Track your request and pay the deposit here after approval."
            action="Request event"
            onClick={() => set({ guestCount: 10 })}
          />
        }
      >
        {(list) => (
          <div className="grid">
            {list.map((r) => {
              const path = "events/" + id(r.id);
              return (
                <article key={r.id}>
                  <h3>{r.venue}</h3>
                  <Details
                    row={r}
                    keys="date time guestCount status paymentStatus depositAmount"
                  />
                  {detail?.id === r.id && (
                    <Details
                      row={detail}
                      keys="eventRef contactName eventType specialRequests"
                    />
                  )}
                  <footer>
                    <Action
                      run={async () =>
                        show(detail?.id === r.id ? null : await api(path))
                      }
                    >
                      {detail?.id === r.id ? "Hide details" : "Details"}
                    </Action>
                    {r.status === "pending" && (
                      <button onClick={() => set(r)}>Edit</button>
                    )}
                    {r.status === "approved" &&
                      r.paymentStatus === "pending" && (
                        <button
                          className="gold"
                          onClick={() => go("Payment", r.id)}
                        >
                          Pay deposit {money(r.depositAmount)}
                        </button>
                      )}
                    {["pending", "approved", "confirmed"].includes(
                      r.status,
                    ) && (
                      <Action
                        run={async () => {
                          if (await confirmAction("Withdraw request?")) {
                            await api(path, "DELETE");
                            notify("Request withdrawn.");
                            refresh();
                          }
                        }}
                      >
                        Withdraw
                      </Action>
                    )}
                  </footer>
                </article>
              );
            })}
          </div>
        )}
      </Result>
    </>
  );
}
export function Reviews({ reference }) {
  const { api, user, notify, refresh, confirmAction } = useApp(),
    data = useData("reviews"),
    [edit, set] = useState();
  const fields = {
    rating: ["5", "4", "3", "2", "1"],
    title: "text",
    body: { type: "area", title: "Review" },
  };
  return (
    <div className="grid">
      <article>
        <h3>{edit ? "Manage your review" : "Review a completed visit"}</h3>
        <Form
          key={edit?.id || reference || "new"}
          initial={edit || { bookingRef: reference }}
          fields={{
            ...((!user || !edit) && { "bookingRef*": "text" }),
            ...(!edit && !user && guest),
            ...fields,
            ...(edit && { action: ["update", "delete"] }),
          }}
          submit={edit ? "Apply" : "Submit review"}
          save={async ({ action, bookingRef, ...d }) => {
            if (action === "delete" && !(await confirmAction("Remove review?")))
              return;
            if (edit)
              await api(
                "reviews/" + id(edit.id),
                action === "delete" ? "DELETE" : "PATCH",
                action === "delete" ? undefined : d,
                bookingRef ? { "x-booking-ref": bookingRef } : {},
              );
            else await api("reviews", "POST", { bookingRef, ...d });
            notify(
              action === "delete"
                ? "Review removed."
                : edit
                  ? "Review updated."
                  : "Submitted for moderation.",
            );
            set(null);
            refresh();
          }}
        />
        {edit && <button onClick={() => set(null)}>Cancel</button>}
      </article>
      <Result state={data}>
        {(list) =>
          list.map((r) => (
            <article key={r.id}>
              <small>{"★".repeat(r.rating)}</small>
              <h3>{r.title || r.guestName}</h3>
              <p>{r.body}</p>
              <p>{r.guestName}</p>
              <button onClick={() => set(r)}>Manage my review</button>
            </article>
          ))
        }
      </Result>
    </div>
  );
}
