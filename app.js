"use strict";

// Local storage keys
const STORAGE_KEY = "daystracker.trackers";

// DOM elements
const trackerForm = document.getElementById("tracker-form");
const inputId = document.getElementById("tracker-id");
const inputTitle = document.getElementById("title");
const inputStartDate = document.getElementById("start-date");
const inputEndDate = document.getElementById("end-date");
const inputToToday = document.getElementById("to-today");
const saveBtn = document.getElementById("save-btn");
const resetBtn = document.getElementById("reset-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");
const addNewBtn = document.getElementById("add-new-btn");

const trackerList = document.getElementById("tracker-list");
const emptyState = document.getElementById("empty-state");

const overviewCount = document.getElementById("overview-count");
const overviewToToday = document.getElementById("overview-to-today");

// Utility: parse YYYY-MM-DD as local date
function parseLocalDate(yyyyMmDd) {
  const [yearStr, monthStr, dayStr] = yyyyMmDd.split("-");
  return new Date(Number(yearStr), Number(monthStr) - 1, Number(dayStr));
}

// Utility: format date as YYYY-MM-DD
function formatDateInputValue(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Add months/years safely by clamping to last valid day of target month
function addMonthsSafe(date, monthsToAdd) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();
  const targetMonthIndex = month + monthsToAdd;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;

  const lastDay = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const clampedDay = Math.min(day, lastDay);
  return new Date(targetYear, normalizedMonth, clampedDay);
}

function addYearsSafe(date, yearsToAdd) {
  return addMonthsSafe(date, yearsToAdd * 12);
}

// Compute calendar-accurate difference (years, months, days) between start and end
function diffCalendarYMD(startDate, endDate) {
  let isNegative = false;
  let start = startDate;
  let end = endDate;
  if (start > end) {
    isNegative = true;
    start = endDate;
    end = startDate;
  }

  let years = end.getFullYear() - start.getFullYear();
  const endMonth = end.getMonth();
  const startMonth = start.getMonth();
  const endDay = end.getDate();
  const startDay = start.getDate();

  if (endMonth < startMonth || (endMonth === startMonth && endDay < startDay)) {
    years -= 1;
  }

  const startPlusYears = addYearsSafe(start, years);
  let months = end.getMonth() - startPlusYears.getMonth();
  if (months < 0) months += 12;

  if (end.getDate() < startPlusYears.getDate()) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const startPlusYearsMonths = addMonthsSafe(startPlusYears, months);

  // Days difference as absolute day count between end and interim start
  const msPerDay = 24 * 60 * 60 * 1000;
  const startUTC = Date.UTC(
    startPlusYearsMonths.getFullYear(),
    startPlusYearsMonths.getMonth(),
    startPlusYearsMonths.getDate()
  );
  const endUTC = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  let days = Math.round((endUTC - startUTC) / msPerDay);
  if (days < 0) {
    // Adjust if negative due to month clamp
    months -= 1;
    const adjusted = addMonthsSafe(startPlusYearsMonths, -1);
    const adjustedUTC = Date.UTC(
      adjusted.getFullYear(),
      adjusted.getMonth(),
      adjusted.getDate()
    );
    days = Math.round((endUTC - adjustedUTC) / msPerDay);
  }

  return { years: isNegative ? -years : years, months: isNegative ? -months : months, days: isNegative ? -days : days };
}

function diffTotalDays(startDate, endDate) {
  const msPerDay = 24 * 60 * 60 * 1000;
  const startUTC = Date.UTC(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  const endUTC = Date.UTC(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  return Math.round((endUTC - startUTC) / msPerDay);
}

// Persistence
function loadTrackers() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch (e) {
    console.error("Failed to load trackers", e);
    return [];
  }
}

function saveTrackers(trackers) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(trackers));
}

// ID generation
function generateId() {
  return `t_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

// State
let state = {
  trackers: loadTrackers(),
};

// Render
function renderOverview() {
  const total = state.trackers.length;
  const toToday = state.trackers.filter((t) => t.toToday === true).length;
  overviewCount.textContent = String(total);
  overviewToToday.textContent = String(toToday);
}

function renderList() {
  const trackers = state.trackers;
  trackerList.innerHTML = "";
  if (trackers.length === 0) {
    emptyState.classList.remove("hidden");
    return;
  }
  emptyState.classList.add("hidden");

  trackers
    .slice()
    .sort((a, b) => a.createdAt - b.createdAt)
    .forEach((t) => {
      const li = document.createElement("li");
      li.className = "tracker-item";

      const main = document.createElement("div");
      main.className = "tracker-main";

      const titleEl = document.createElement("div");
      titleEl.className = "tracker-title";
      titleEl.textContent = t.title || "Untitled";

      const datesEl = document.createElement("div");
      datesEl.className = "tracker-dates";

      const start = parseLocalDate(t.startDate);
      const end = t.toToday || !t.endDate ? new Date() : parseLocalDate(t.endDate);
      const ymd = diffCalendarYMD(start, end);
      const totalDays = diffTotalDays(start, end);

      const endLabel = t.toToday || !t.endDate ? "Today" : t.endDate;
      datesEl.textContent = `${t.startDate} → ${endLabel}`;

      const diffEl = document.createElement("div");
      diffEl.className = "tracker-diff";
      const sign = totalDays < 0 ? "-" : "";
      diffEl.textContent = `${sign}${Math.abs(ymd.years)}y ${Math.abs(ymd.months)}m ${Math.abs(ymd.days)}d  (${sign}${Math.abs(totalDays)} days)`;

      main.appendChild(titleEl);
      main.appendChild(datesEl);
      main.appendChild(diffEl);

      const actions = document.createElement("div");
      actions.className = "tracker-actions";

      if (t.toToday) {
        const pill = document.createElement("span");
        pill.className = "pill";
        pill.textContent = "to today";
        actions.appendChild(pill);
      }

      const editBtn = document.createElement("button");
      editBtn.className = "btn";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => startEdit(t.id));

      const delBtn = document.createElement("button");
      delBtn.className = "btn danger";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => deleteTracker(t.id));

      actions.appendChild(editBtn);
      actions.appendChild(delBtn);

      li.appendChild(main);
      li.appendChild(actions);

      trackerList.appendChild(li);
    });
}

function renderAll() {
  renderOverview();
  renderList();
}

// CRUD
function upsertTracker({ id, title, startDate, endDate, toToday }) {
  const cleanTitle = String(title || "").trim();
  const item = {
    id: id || generateId(),
    title: cleanTitle,
    startDate,
    endDate: toToday ? "" : (endDate || ""),
    toToday: Boolean(toToday),
    createdAt: id ? (state.trackers.find((t) => t.id === id)?.createdAt || Date.now()) : Date.now(),
    updatedAt: Date.now(),
  };

  const idx = state.trackers.findIndex((t) => t.id === item.id);
  if (idx >= 0) {
    state.trackers[idx] = item;
  } else {
    state.trackers.push(item);
  }
  saveTrackers(state.trackers);
  renderAll();
}

function deleteTracker(id) {
  state.trackers = state.trackers.filter((t) => t.id !== id);
  saveTrackers(state.trackers);
  if (inputId.value === id) {
    resetForm();
  }
  renderAll();
}

// Form helpers
function resetForm() {
  inputId.value = "";
  inputTitle.value = "";
  inputStartDate.value = "";
  inputEndDate.value = "";
  inputToToday.checked = false;
  cancelEditBtn.classList.add("hidden");
  saveBtn.textContent = "Save";
}

function startEdit(id) {
  const t = state.trackers.find((x) => x.id === id);
  if (!t) return;
  inputId.value = t.id;
  inputTitle.value = t.title;
  inputStartDate.value = t.startDate;
  inputEndDate.value = t.endDate || "";
  inputToToday.checked = Boolean(t.toToday);
  cancelEditBtn.classList.remove("hidden");
  saveBtn.textContent = "Update";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Event bindings
trackerForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const id = inputId.value || "";
  const title = inputTitle.value;
  const startDate = inputStartDate.value;
  const endDate = inputToToday.checked ? "" : inputEndDate.value;
  const toToday = inputToToday.checked;

  if (!startDate) {
    alert("Please provide a start date");
    return;
  }

  if (!toToday && !endDate) {
    alert("Please provide an end date or choose 'Track until today'");
    return;
  }

  // Validate date order
  const start = parseLocalDate(startDate);
  const end = toToday ? new Date() : parseLocalDate(endDate);

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    alert("Please provide valid dates");
    return;
  }

  upsertTracker({ id, title, startDate, endDate, toToday });
  resetForm();
});

resetBtn.addEventListener("click", () => {
  resetForm();
});

cancelEditBtn.addEventListener("click", () => {
  resetForm();
});

addNewBtn.addEventListener("click", () => {
  resetForm();
  inputTitle.focus();
});

inputToToday.addEventListener("change", () => {
  const disabled = inputToToday.checked;
  inputEndDate.disabled = disabled;
  if (disabled) {
    inputEndDate.value = "";
  }
});

// Auto update at midnight
function scheduleMidnightRefresh() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  const ms = next.getTime() - now.getTime();
  setTimeout(() => {
    renderAll();
    setInterval(() => renderAll(), 24 * 60 * 60 * 1000);
  }, ms);
}

// Initialize
document.addEventListener("DOMContentLoaded", () => {
  // Prefill start date with today for convenience
  const today = new Date();
  inputStartDate.max = formatDateInputValue(today);
  inputEndDate.max = formatDateInputValue(today);

  renderAll();
  scheduleMidnightRefresh();
});


