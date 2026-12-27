import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { useApp } from "./Shared";
import { money, id } from "./api";

let loading;
function loadStripe() {
  if (window.Stripe) return Promise.resolve(window.Stripe);
  if (!loading)
    loading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://js.stripe.com/v3/";
      script.onload = () => resolve(window.Stripe);
      script.onerror = () => {
        loading = null;
        script.remove();
        reject(
          Error("Stripe could not load. Check your connection and try again."),
        );
      };
      document.head.append(script);
    });
  return loading;
}

export default function Checkout({ reference }) {
  const { api, go, clear, refresh } = useApp();
  const { checkoutId, kind } = reference;
  const order = kind === "orders";
  const table = kind === "reservations";
  const eventId = checkoutId ? null : reference;
  const [receipt, setReceipt] = useState("");
  function finish(result) {
    if (order) clear();
    setReceipt(result.reference || result.eventRef);
    setPhase("paid");
    refresh();
  }
  const mount = useRef(null);
  const [payment, setPayment] = useState(null);
  const hosted = payment?.provider === "safepay";
  const [phase, setPhase] = useState("loading");
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const [simulation, setSimulation] = useState(null);
  async function simulate() {
    setError("");
    setPhase("testing");
    try {
      const result = await api(
        "payments/test-checkout",
        "POST",
        checkoutId ? { checkoutId } : { eventId },
      );
      setSimulation(result);
      setPhase("simulated");
    } catch (err) {
      setError(err.message);
      setPhase("choice");
    }
  }

  useEffect(() => {
    let active = true,
      element;
    async function setup() {
      const intent = await api(
        "payments/create-intent",
        "POST",
        { ...(checkoutId ? { checkoutId } : { eventId }), offerTest: attempt === 0 },
      );
      if (!active) return;
      if (intent.mode === "admin-choice") return setPhase("choice");
      if (intent.status === "paid") return finish(intent);
      if (intent.status === "processing") return setPhase("checking");
      if (intent.status?.startsWith("refund")) return setPhase(intent.status);
      if (intent.provider === "safepay") {
        setPayment(intent);
        setPhase("hosted");
        return;
      }
      if (intent.mode === "mock")
        throw Error("Stripe is not configured. No payment has been taken.");
      const Stripe = await loadStripe();
      if (!active) return;
      const stripe = Stripe(intent.publishableKey);
      const elements = stripe.elements({
        clientSecret: intent.clientSecret,
        appearance: {
          theme: "night",
          variables: {
            colorPrimary: "#efd09b",
            colorBackground: "#161713",
            colorText: "#fff9ef",
            borderRadius: "10px",
          },
        },
      });
      element = elements.create("payment");
      element.on("ready", () => {
        if (active) setPhase("ready");
      });
      element.on("loaderror", () => {
        if (active) {
          setError("Unable to load the card form.");
          setPhase("failed");
        }
      });
      setPayment({ ...intent, stripe, elements });
      element.mount(mount.current);
    }
    setup().catch((e) => {
      if (active) {
        setError(e.message);
        setPhase("failed");
      }
    });
    return () => {
      active = false;
      element?.destroy();
    };
  }, [api, eventId, checkoutId, attempt]);

  useEffect(() => {
    if (phase !== "checking") return;
    let active = true,
      timer,
      tries = 0;
    async function check() {
      try {
        if (hosted) {
          await api(
            "payments/safepay/check",
            "POST",
            checkoutId ? { checkoutId } : { eventId },
          );
          if (!active) return;
        }
        const event = checkoutId
          ? await api("payments/create-intent", "POST", {
              checkoutId,
              statusOnly: true,
            })
          : await api("events/" + id(eventId));
        if (!active) return;
        if (checkoutId) {
          if (event.status === "paid") return finish(event);
          if (event.status.startsWith("refund")) return setPhase(event.status);
        } else if (event.depositPaid && event.status === "confirmed")
          return finish(event);
        else if (event.status !== "approved") return setPhase("review");
      } catch {
        if (!active) return;
      }
      if (++tries >= (hosted ? 24 : 10)) setPhase("review");
      else timer = setTimeout(check, hosted ? 5000 : 1800);
    }
    check();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [api, eventId, checkoutId, phase, hosted]);

  async function pay(e) {
    e.preventDefault();
    if (hosted || phase !== "ready") return;
    setPhase("submitting");
    setError("");
    try {
      const result = await payment.stripe.confirmPayment({
        elements: payment.elements,
        redirect: "if_required",
      });
      if (
        result.error &&
        ["card_error", "validation_error"].includes(result.error.type)
      ) {
        setError(result.error.message);
        setPhase("ready");
      } else setPhase("checking");
    } catch {
      setPhase("checking");
    }
  }

  return (
    <section className="checkout" aria-label="Secure checkout">
      <article>
        <small>
          NOIR &amp; GOLD /{" "}
          {order ? "FOOD ORDER" : table ? "TABLE DEPOSIT" : "EVENT DEPOSIT"}
        </small>
        <h2>
          {simulation ? "Test checkout complete" : phase === "paid"
            ? order
              ? "Order confirmed"
              : table
                ? "Table reserved"
                : "Event confirmed"
            : hosted
              ? "Pay with Safepay"
              : payment
                ? "Pay with Stripe"
                : "Secure checkout"}
        </h2>
        {["choice", "testing"].includes(phase) && (
          <>
            <p>Admin test · We’ll email a test receipt to your admin account. No charge or change to bookings.</p>
            <button className="gold" disabled={phase === "testing"} onClick={simulate}>
              {phase === "testing" ? "Testing checkout…" : "Skip payment (test)"}
            </button>
            <button disabled={phase === "testing"} onClick={() => {
              setError("");
              setPhase("loading");
              retry(n => n + 1);
            }}>Continue to payment</button>
          </>
        )}
        {simulation && (
          <div role="status">
            <p>{simulation.reference} · {money(simulation.amount)} USD simulated</p>
            <p style={{ overflowWrap: "anywhere" }}>
              {simulation.emailStatus === "accepted"
                ? "EmailJS accepted the test receipt for " + simulation.recipient
                : "Test email unconfirmed. " + simulation.emailStatus}
            </p>
            <p>No charge made. {order ? "Your cart is unchanged and no order was placed." : table ? "The table was not reserved." : "The deposit is still pending."}</p>
          </div>
        )}
        {payment && (
          <p>
            {payment.eventRef || (order ? "Order total" : "20% deposit")}{" "}
            &middot; {money(payment.amount)} USD
            {payment.mode === "test" && " (Test mode)"}
          </p>
        )}
        {hosted && ["hosted", "review", "checking"].includes(phase) && (
          <>
            <p>
              Complete your sandbox payment in the Safepay tab, then return here
              for confirmation.
            </p>
            <a
              href={payment.checkoutUrl}
              className="gold"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setPhase("checking")}
            >
              {phase === "hosted" ? "Open Safepay" : "Reopen Safepay"}
              <ArrowUpRight size={18} aria-hidden="true" />
            </a>
            {phase === "checking" && (
              <button onClick={() => setPhase("review")}>Stop checking</button>
            )}
          </>
        )}
        <form onSubmit={pay}>
          <div
            ref={mount}
            hidden={!["loading", "ready", "submitting"].includes(phase)}
          />
          {error && <p role="alert">{error}</p>}
          <div role="status">
            {phase === "loading" && "Loading secure checkout..."}
            {phase === "checking" && "Waiting for payment confirmation..."}
            {phase === "paid" && "Payment received."}
            {phase === "review" &&
              "Payment status is unconfirmed. Check your payment status before trying again."}
          </div>
          {["ready", "submitting"].includes(phase) && (
            <button className="gold" disabled={phase !== "ready"}>
              {phase === "submitting"
                ? "Processing..."
                : "Pay " + money(payment.amount)}
            </button>
          )}
        </form>
        {receipt && (
          <p style={{ overflowWrap: "anywhere" }}>Reference: {receipt}</p>
        )}
        {phase === "review" && (
          <button onClick={() => setPhase("checking")}>
            Check payment status
          </button>
        )}
        {phase.startsWith("refund") && (
          <p role="alert">
            {phase === "refunded"
              ? "Payment refunded."
              : phase === "refunding"
                ? "We could not complete your request. Refund in progress."
                : "Refund needs attention. Contact the restaurant."}
          </p>
        )}
        {phase === "failed" && (
          <button
            onClick={() => {
              setPayment(null);
              setError("");
              setPhase("loading");
              retry((n) => n + 1);
            }}
          >
            Try again
          </button>
        )}
        <button
          disabled={phase === "submitting" || phase === "testing"}
          onClick={() =>
            go(
              phase === "paid" && checkoutId
                ? null
                : order
                  ? "Cart"
                  : table
                    ? null
                    : "Events",
            )
          }
        >
          {phase === "paid"
            ? "Done"
            : order
              ? "Back to cart"
              : table
                ? "Back to table"
                : "Back to events"}
        </button>
      </article>
    </section>
  );
}
