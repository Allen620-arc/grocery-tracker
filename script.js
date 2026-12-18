"use strict";

const STORAGE_KEY = "grocery-tracker-v1";
const money = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
});

const $ = (id) => document.getElementById(id);

let cart = [];
let goal = 250;

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");

    if (Array.isArray(saved.cart)) {
      cart = saved.cart
        .filter(
          (x) =>
            x &&
            typeof x.id === "string" &&
            typeof x.name === "string" &&
            Number.isSafeInteger(x.cents) &&
            x.cents >= 0 &&
            Number.isInteger(x.quantity) &&
            x.quantity >= 1 &&
            x.quantity <= 999,
        )
        .slice(0, 2000);
    }

    if (
      Number.isInteger(saved.goal) &&
      saved.goal >= 1 &&
      saved.goal <= 99999
    ) {
      goal = saved.goal;
    }
  } catch (error) {
    console.warn("Could not read saved cart.", error);
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ cart, goal }));
  } catch (error) {
    console.warn("Could not save cart.", error);

    $("form-error").textContent =
      "Unable to save on this device. Export your cart as a backup.";

    $("form-error").hidden = false;
  }
}

function render() {
  const sumCents = cart.reduce(
    (sum, item) => sum + item.cents * item.quantity,
    0,
  );

  $("total").textContent = money.format(sumCents / 100);

  $("progress").max = goal * 100;
  $("progress").value = Math.min(sumCents, goal * 100);

  $("remaining").textContent =
    sumCents >= goal * 100
      ? `Target reached! ${money.format(
          (sumCents - goal * 100) / 100,
        )} above target.`
      : `${money.format((goal * 100 - sumCents) / 100)} to go`;

  $("count").textContent = `${cart.reduce(
    (n, item) => n + item.quantity,
    0,
  )} items`;

  const list = $("items");

  list.replaceChildren();
  $("empty").hidden = cart.length > 0;

  for (const item of cart) {
    const li = document.createElement("li");
    li.className = "item";

    const details = document.createElement("div");
    details.className = "item-details";

    const name = document.createElement("div");
    name.className = "item-name";
    name.textContent = item.name;

    const meta = document.createElement("div");
    meta.className = "item-meta";

    meta.textContent = `${money.format(item.cents / 100)} × ${item.quantity}`;

    details.append(name, meta);

    const right = document.createElement("div");
    right.className = "item-right";

    const total = document.createElement("div");
    total.className = "item-total";

    total.textContent = money.format((item.cents * item.quantity) / 100);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove";
    remove.textContent = "Remove";

    remove.setAttribute("aria-label", `Remove ${item.name}`);

    remove.addEventListener("click", () => {
      cart = cart.filter((x) => x.id !== item.id);
      save();
      render();
    });

    right.append(total, remove);
    li.append(details, right);
    list.append(li);
  }
}

$("item-form").addEventListener("submit", (event) => {
  event.preventDefault();

  const name = $("name").value.trim();
  const priceText = $("price").value.trim();
  const price = Number(priceText);
  const quantity = Number($("quantity").value);
  const cents = Math.round(price * 100);

  const validPrice =
    /^(?:\d+)(?:\.\d{1,2})?$/.test(priceText) &&
    Number.isSafeInteger(cents) &&
    cents >= 0 &&
    cents <= 9999999;

  if (
    !name ||
    !validPrice ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 999
  ) {
    $("form-error").textContent =
      "Enter a name, a nonnegative price (up to 2 decimals), and a whole-number quantity from 1 to 999.";

    $("form-error").hidden = false;
    return;
  }

  if (cart.length >= 2000) {
    $("form-error").textContent =
      "Cart is full. Remove an item before adding more.";

    $("form-error").hidden = false;
    return;
  }

  $("form-error").hidden = true;

  cart.push({
    id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`,
    name,
    cents,
    quantity,
  });

  save();
  render();

  $("name").value = "";
  $("price").value = "";
  $("quantity").value = "1";

  $("name").focus();
});

$("goal").addEventListener("change", () => {
  const isCustom = $("goal").value === "custom";

  $("custom-goal-container").hidden = !isCustom;

  if (isCustom) {
    $("custom-goal").value = goal;
    $("custom-goal").focus();
  } else {
    goal = Number($("goal").value);
    save();
    render();
  }
});

$("custom-goal").addEventListener("input", () => {
  const value = Number($("custom-goal").value);

  if (Number.isInteger(value) && value >= 1 && value <= 99999) {
    goal = value;
    save();
    render();
  }
});

$("clear").addEventListener("click", () => {
  if (!cart.length || !confirm("Remove every item from this cart?")) {
    return;
  }

  cart = [];
  save();
  render();
});

$("export").addEventListener("click", () => {
  const quote = (value) => `"${String(value).replaceAll('"', '""')}"`;

  const csv = [
    ["Item", "Unit price (CAD)", "Quantity", "Line total (CAD)"]
      .map(quote)
      .join(","),

    ...cart.map((x) =>
      [
        x.name,
        (x.cents / 100).toFixed(2),
        x.quantity,
        ((x.cents * x.quantity) / 100).toFixed(2),
      ]
        .map(quote)
        .join(","),
    ),
  ].join("\r\n");

  const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });

  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "grocery-cart.csv";

  document.body.append(a);
  a.click();
  a.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

load();

const isPreset = [200, 250, 300].includes(goal);

$('goal').value = isPreset
  ? String(goal)
  : 'custom';

$('custom-goal-container').hidden = isPreset;
$('custom-goal').value = goal;

render();