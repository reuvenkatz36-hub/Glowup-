// ===== GlowUp — לוגיקת לקוח =====
// זרימה: פתיחה → שאלון → תמונה → תוכנית, ואז אפליקציה עם טאבים:
// תוכנית / משימות (עם streak) / התקדמות (לפני-אחרי) / פרופיל.
// הכל נשמר ב-localStorage — התמונות לא עוזבות את המכשיר חוץ מניתוח חד-פעמי.

const STORAGE_KEY = "glowup_v1";

const QUESTIONS = [
  {
    id: "age",
    kicker: "קצת עליך",
    title: "בן/בת כמה את/ה?",
    type: "choice",
    options: ["16-19", "20-24", "25-30", "30+"],
  },
  {
    id: "gender",
    kicker: "קצת עליך",
    title: "מה המגדר שלך?",
    type: "choice",
    options: ["זכר", "נקבה", "אחר / מעדיף/ה לא לציין"],
  },
  {
    id: "mainGoal",
    kicker: "המטרה",
    title: "מה הכי חשוב לך לשפר?",
    type: "choice",
    options: ["העור שלי", "השיער / התספורת", "הגוף / הכושר", "הסטייל / הלבוש", "הכל — תעשו לי שדרוג מלא"],
  },
  {
    id: "timePerDay",
    kicker: "המצב היום",
    title: "כמה זמן ביום את/ה מקדיש/ה לטיפוח?",
    type: "choice",
    options: ["כמעט כלום", "כמה דקות", "רבע שעה ומעלה"],
  },
  {
    id: "skinRoutine",
    kicker: "המצב היום",
    title: "יש לך שגרת טיפוח לעור?",
    type: "choice",
    options: ["אין לי בכלל", "רק שוטף/ת פנים", "יש לי שגרה בסיסית"],
  },
  {
    id: "trains",
    kicker: "המצב היום",
    title: "את/ה מתאמן/ת?",
    type: "choice",
    options: ["לא מתאמן/ת", "לפעמים", "באופן קבוע"],
  },
  {
    id: "budget",
    kicker: "סגנון חיים",
    title: "מה התקציב שלך למוצרים ולשדרוגים?",
    type: "choice",
    options: ["נמוך — הכי משתלם שיש", "בינוני", "גבוה — אני מוכן/ה להשקיע"],
  },
  {
    id: "timeWilling",
    kicker: "סגנון חיים",
    title: "כמה זמן ביום את/ה מוכן/ה להשקיע?",
    type: "choice",
    options: ["5-10 דקות", "רבע שעה", "חצי שעה ומעלה"],
  },
  {
    id: "threeMonths",
    kicker: "החזון",
    title: "מה היית רוצה שיגידו עליך בעוד שלושה חודשים?",
    type: "text",
    placeholder: "למשל: 'וואו, נראה אש', 'יש לו סטייל', 'נראה הרבה יותר בטוח בעצמו'…",
  },
];

const QUESTION_LABELS = {
  age: "גיל",
  gender: "מגדר",
  mainGoal: "מטרה עיקרית",
  timePerDay: "זמן טיפוח היום",
  skinRoutine: "שגרת עור",
  trains: "אימונים",
  budget: "תקציב",
  timeWilling: "זמן שמוכן/ה להשקיע",
  threeMonths: "החזון לעוד 3 חודשים",
};

const DOMAIN_META = {
  skin: { emoji: "✨", fallback: "עור" },
  hair: { emoji: "💇", fallback: "שיער" },
  body: { emoji: "💪", fallback: "גוף" },
  style: { emoji: "👕", fallback: "סטייל" },
};

const MAX_PROGRESS_PHOTOS = 24;

// ===== מצב =====
const state = {
  step: 0,
  answers: {},
  image: null, // לניתוח בלבד: { mediaType, data }
  imageDataUrl: null, // לשמירה כתמונת "לפני"
  data: null, // המצב השמור: { answers, plan, createdAt, tasksDone, streak, photos }
  retryTarget: "screen-photo",
};

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
  } catch (err) {
    // הכי סביר: נגמר המקום בגלל תמונות — מורידים את הישנה ביותר (חוץ מה"לפני") ומנסים שוב
    if (state.data?.photos?.length > 2) {
      state.data.photos.splice(1, 1);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
        return;
      } catch {}
    }
    console.error("save failed:", err);
  }
}

// ===== עזרי ניווט =====
const screens = {};
document.querySelectorAll(".screen").forEach((s) => (screens[s.id] = s));
const bottomNav = document.getElementById("bottom-nav");

function show(id) {
  Object.values(screens).forEach((s) => s.classList.remove("is-active"));
  screens[id].classList.add("is-active");
  window.scrollTo(0, 0);
}

function showTab(tab) {
  bottomNav.hidden = false;
  bottomNav.querySelectorAll(".nav-item").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.tab === tab);
  });
  const renderers = { plan: renderPlanTab, tasks: renderTasksTab, progress: renderProgressTab, profile: renderProfileTab };
  renderers[tab]();
  show(`screen-${tab}`);
}

bottomNav.querySelectorAll(".nav-item").forEach((b) => {
  b.addEventListener("click", () => showTab(b.dataset.tab));
});

function hideNav() {
  bottomNav.hidden = true;
}

// ===== טוסט =====
let toastTimer = null;
function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2200);
}

// ===== עזרים =====
function esc(str) {
  return String(str || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function dayDiff(a, b) {
  return Math.round((new Date(b) - new Date(a)) / 86400000);
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString("he-IL", { day: "numeric", month: "short" });
}

// ===== מסך פתיחה =====
document.getElementById("start-btn").addEventListener("click", () => {
  state.step = 0;
  renderQuestion();
  show("screen-quiz");
});

// ===== שאלון =====
const quizBody = document.getElementById("quiz-body");
const quizProgress = document.getElementById("quiz-progress");

function renderQuestion() {
  const q = QUESTIONS[state.step];
  quizProgress.style.width = `${((state.step + 1) / (QUESTIONS.length + 1)) * 100}%`;

  let html = `<div class="q-kicker">${q.kicker}</div><h2 class="q-title">${q.title}</h2>`;

  if (q.type === "choice") {
    html += `<div class="options">`;
    q.options.forEach((opt) => {
      const selected = state.answers[q.id] === opt ? "is-selected" : "";
      html += `<button class="option ${selected}" data-value="${esc(opt)}">${esc(opt)}</button>`;
    });
    html += `</div>`;
  } else {
    const val = state.answers[q.id] || "";
    html += `<textarea class="q-input" id="text-input" rows="3" placeholder="${esc(q.placeholder)}">${esc(val)}</textarea>`;
    html += `<div class="quiz-footer"><button class="btn btn--primary" id="text-next">המשך</button></div>`;
  }

  quizBody.innerHTML = html;

  if (q.type === "choice") {
    quizBody.querySelectorAll(".option").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.answers[q.id] = btn.dataset.value;
        quizBody.querySelectorAll(".option").forEach((b) => b.classList.remove("is-selected"));
        btn.classList.add("is-selected");
        setTimeout(nextStep, 220);
      });
    });
  } else {
    document.getElementById("text-next").addEventListener("click", () => {
      const input = document.getElementById("text-input");
      state.answers[q.id] = input.value.trim();
      nextStep();
    });
  }
}

function nextStep() {
  if (state.step < QUESTIONS.length - 1) {
    state.step++;
    renderQuestion();
  } else {
    show("screen-photo");
  }
}

function prevStep() {
  if (state.step > 0) {
    state.step--;
    renderQuestion();
  } else if (state.data?.plan) {
    // משתמש קיים שהגיע מ"מילוי שאלון מחדש" — חוזרים לאפליקציה
    showTab("profile");
  } else {
    show("screen-welcome");
  }
}

document.getElementById("quiz-back").addEventListener("click", prevStep);
document.getElementById("photo-back").addEventListener("click", () => {
  state.step = QUESTIONS.length - 1;
  renderQuestion();
  show("screen-quiz");
});

// ===== העלאת תמונה + הקטנה בצד הלקוח =====
const photoInput = document.getElementById("photo-input");
const photoPreview = document.getElementById("photo-preview");
const uploaderInner = document.getElementById("uploader-inner");

photoInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const { dataUrl, base64, mediaType } = await downscaleImage(file, 900, 0.82);
    state.image = { mediaType, data: base64 };
    // גרסה קטנה יותר לשמירה מקומית כתמונת "לפני"
    const small = await downscaleImage(file, 520, 0.72);
    state.imageDataUrl = small.dataUrl;
    photoPreview.src = dataUrl;
    photoPreview.hidden = false;
    uploaderInner.hidden = true;
  } catch (err) {
    console.error(err);
    alert("לא הצלחנו לטעון את התמונה. נסה/י תמונה אחרת.");
  }
});

function downscaleImage(file, maxDim, quality) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        const scale = Math.min(1, maxDim / Math.max(width, height));
        width = Math.round(width * scale);
        height = Math.round(height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve({
          dataUrl,
          base64: dataUrl.split(",")[1],
          mediaType: "image/jpeg",
        });
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ===== הרצת הניתוח =====
document.getElementById("analyze-btn").addEventListener("click", () => runAnalysis(false));
document.getElementById("skip-photo").addEventListener("click", () => {
  state.image = null;
  state.imageDataUrl = null;
  runAnalysis(false);
});

const loadingMessages = [
  "מנתחים את התשובות ומתאימים צעדים אישיים",
  "בונים שגרת עור שמתאימה בדיוק לך",
  "מתאימים תספורת, סטייל ותוכנית גוף",
  "כמעט שם — מסדרים את התוכנית השבועית",
];

async function runAnalysis(isRefresh) {
  state.retryTarget = isRefresh ? "app" : "screen-photo";
  hideNav();
  show("screen-loading");
  document.getElementById("loading-text").textContent = isRefresh
    ? "מעדכנים את התוכנית שלך…"
    : "בונים את תוכנית ה-GlowUp שלך…";

  let msgIdx = 0;
  const loadingSub = document.getElementById("loading-sub");
  loadingSub.textContent = loadingMessages[0];
  const interval = setInterval(() => {
    msgIdx = (msgIdx + 1) % loadingMessages.length;
    loadingSub.textContent = loadingMessages[msgIdx];
  }, 2600);

  const answers = isRefresh ? state.data.answers : state.answers;
  const image = isRefresh ? null : state.image;

  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers, image }),
    });
    clearInterval(interval);

    if (!res.ok) {
      const { error } = await res.json().catch(() => ({}));
      return showError(error || "לא הצלחנו לבנות את התוכנית.");
    }

    const plan = await res.json();

    if (isRefresh) {
      state.data.plan = plan;
      state.data.tasksDone = {};
      state.data.planUpdatedAt = new Date().toISOString();
    } else {
      // אם זה מילוי-מחדש של משתמש קיים — שומרים את התמונות וה-streak שלו
      const prev = state.data;
      const photos = prev?.photos ? [...prev.photos] : [];
      if (state.imageDataUrl) {
        photos.push({ date: new Date().toISOString(), dataUrl: state.imageDataUrl });
      }
      state.data = {
        answers: { ...state.answers },
        plan,
        createdAt: prev?.createdAt || new Date().toISOString(),
        planUpdatedAt: new Date().toISOString(),
        tasksDone: {},
        streak: prev?.streak || { count: 0, lastDate: null },
        photos,
      };
      state.imageDataUrl = null;
      // את התמונה בגודל מלא לא שומרים — שימוש חד-פעמי לניתוח בלבד
      state.image = null;
    }
    saveData();
    showTab("plan");
    if (!isRefresh) toast("✨ התוכנית שלך מוכנה!");
  } catch (err) {
    clearInterval(interval);
    console.error(err);
    showError("בעיית חיבור. בדוק/בדקי את האינטרנט ונסה/י שוב.");
  }
}

// ===== טאב: תוכנית =====
function renderPlanTab() {
  const { plan } = state.data;
  const body = document.getElementById("plan-body");
  let html = "";

  html += `<div class="result-hero">
    <span class="badge">✨ תוכנית ה-GlowUp שלך</span>
    <h1>${esc(plan.headline)}</h1>
    <p>${esc(plan.intro)}</p>
  </div>`;

  if (plan.oneThingThisWeek) {
    html += `<div class="one-thing">
      <div class="label">⚡ אם תעשה/י רק דבר אחד השבוע</div>
      <div class="text">${esc(plan.oneThingThisWeek)}</div>
      <div class="share-row">
        <button class="btn btn--ghost btn--small" id="share-btn">📤 שתפ/י</button>
      </div>
    </div>`;
  }

  html += `<h2 class="section-title">ארבעת התחומים שלך</h2><div class="domains">`;
  (plan.domains || []).forEach((d) => {
    const meta = DOMAIN_META[d.key] || { emoji: "•", fallback: "" };
    const opps = (d.opportunities || []).map((o) => `<li>${esc(o)}</li>`).join("");
    html += `<div class="domain-card">
      <div class="domain-card__head">
        <span class="domain-card__emoji">${meta.emoji}</span>
        <span class="domain-card__title">${esc(d.title || meta.fallback)}</span>
      </div>
      <p class="domain-card__state">${esc(d.currentState)}</p>
      <ul class="opps">${opps}</ul>
      ${d.topPriority ? `<div class="priority"><b>הצעד החשוב ביותר:</b> ${esc(d.topPriority)}</div>` : ""}
    </div>`;
  });
  html += `</div>`;

  if (plan.safetyNote && plan.safetyNote.trim()) {
    html += `<div class="safety-note">💙 ${esc(plan.safetyNote)}</div>`;
  }

  body.innerHTML = html;

  const shareBtn = document.getElementById("share-btn");
  if (shareBtn) {
    shareBtn.addEventListener("click", async () => {
      const text = `התחלתי GlowUp 🚀 הצעד שלי לשבוע: ${plan.oneThingThisWeek}`;
      if (navigator.share) {
        try {
          await navigator.share({ text });
        } catch {}
      } else {
        try {
          await navigator.clipboard.writeText(text);
          toast("הועתק! 📋");
        } catch {}
      }
    });
  }
}

// ===== טאב: משימות + streak =====
function registerActivityToday() {
  const s = state.data.streak;
  const today = todayKey();
  if (s.lastDate === today) return false;
  if (s.lastDate && dayDiff(s.lastDate, today) === 1) {
    s.count += 1;
  } else {
    s.count = 1;
  }
  s.lastDate = today;
  return true;
}

function effectiveStreak() {
  const s = state.data.streak;
  if (!s.lastDate) return 0;
  // הרצף נשבר אם עבר יותר מיום מאז הפעילות האחרונה
  return dayDiff(s.lastDate, todayKey()) > 1 ? 0 : s.count;
}

function renderTasksTab() {
  const { plan, tasksDone } = state.data;
  const body = document.getElementById("tasks-body");
  const tasks = plan.weeklyPlan || [];
  const doneCount = tasks.filter((_, i) => tasksDone[i]).length;
  const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;
  const streak = effectiveStreak();

  let html = `<div class="tab-header"><div><h1>המשימות שלך</h1>
    <div class="sub">כל משימה שאת/ה מסמן/ת בונה את ה-glow-up שלך</div></div></div>`;

  html += `<div class="streak-card">
    <span class="flame">🔥</span>
    <div>
      <div class="count">${streak} ימים</div>
      <div class="label">${streak === 0 ? "סמנ/י משימה היום כדי להתחיל רצף" : "רצף פעילות — אל תשבר/י אותו!"}</div>
    </div>
  </div>`;

  html += `<div class="tasks-progress">
    <div class="progress"><div class="progress__bar" style="width:${pct}%"></div></div>
    <div class="caption"><span>${doneCount} מתוך ${tasks.length} הושלמו</span><span>${pct}%</span></div>
  </div>`;

  html += `<div class="task-list">`;
  tasks.forEach((t, i) => {
    const meta = DOMAIN_META[t.domain] || { emoji: "•", fallback: "" };
    const done = tasksDone[i] ? "is-done" : "";
    html += `<button class="task-item ${done}" data-idx="${i}">
      <span class="check">✓</span>
      <span>
        <span class="task-text">${esc(t.task)}</span>
        <span class="task-meta">${meta.emoji} ${esc(meta.fallback)}</span>
      </span>
    </button>`;
  });
  html += `</div>`;

  if (tasks.length && doneCount === tasks.length) {
    html += `<div class="all-done">
      <div class="big">🎉</div>
      <b>סיימת את כל המשימות לשבוע!</b>
      <p class="muted" style="margin:8px 0 14px">זה הזמן לעדכן את התוכנית ולקבל אתגרים חדשים.</p>
      <button class="btn btn--primary" id="refresh-plan-btn">עדכנ/י את התוכנית שלי</button>
    </div>`;
  }

  body.innerHTML = html;

  body.querySelectorAll(".task-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      const i = btn.dataset.idx;
      const wasDone = !!state.data.tasksDone[i];
      state.data.tasksDone[i] = !wasDone;
      if (!wasDone) {
        const extended = registerActivityToday();
        saveData();
        renderTasksTab();
        if (extended) {
          toast(`🔥 רצף של ${effectiveStreak()} ימים!`);
        } else {
          toast("עוד צעד קדימה! 💪");
        }
      } else {
        saveData();
        renderTasksTab();
      }
    });
  });

  const refreshBtn = document.getElementById("refresh-plan-btn");
  if (refreshBtn) refreshBtn.addEventListener("click", () => runAnalysis(true));
}

// ===== טאב: התקדמות =====
const progressPhotoInput = document.getElementById("progress-photo-input");

progressPhotoInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const { dataUrl } = await downscaleImage(file, 520, 0.72);
    state.data.photos.push({ date: new Date().toISOString(), dataUrl });
    if (state.data.photos.length > MAX_PROGRESS_PHOTOS) {
      // שומרים תמיד את ה"לפני" הראשונה, מוחקים את הבאה הישנה ביותר
      state.data.photos.splice(1, 1);
    }
    saveData();
    progressPhotoInput.value = "";
    renderProgressTab();
    toast("📈 התמונה נוספה!");
  } catch (err) {
    console.error(err);
    alert("לא הצלחנו לטעון את התמונה. נסה/י שוב.");
  }
});

function renderProgressTab() {
  const photos = state.data.photos || [];
  const body = document.getElementById("progress-body");

  let html = `<div class="tab-header"><div><h1>ההתקדמות שלך</h1>
    <div class="sub">תמונה בשבוע — וההבדל ידבר בעד עצמו</div></div></div>`;

  if (photos.length === 0) {
    html += `<div class="empty-state">
      <div class="big">📸</div>
      אין עדיין תמונות.<br />
      הוסיפ/י תמונה ראשונה — בעוד חודש תודה לעצמך.
    </div>`;
  } else if (photos.length === 1) {
    html += `<div class="compare">
      <figure><img src="${photos[0].dataUrl}" alt="לפני" /><figcaption><b>לפני</b> · ${formatDate(photos[0].date)}</figcaption></figure>
      <figure><div class="empty-state" style="padding:20px 10px"><div class="big">🔜</div>התמונה הבאה שלך</div><figcaption>עכשיו</figcaption></figure>
    </div>`;
  } else {
    const first = photos[0];
    const last = photos[photos.length - 1];
    html += `<div class="compare">
      <figure><img src="${first.dataUrl}" alt="לפני" /><figcaption><b>לפני</b> · ${formatDate(first.date)}</figcaption></figure>
      <figure><img src="${last.dataUrl}" alt="עכשיו" /><figcaption><b>עכשיו</b> · ${formatDate(last.date)}</figcaption></figure>
    </div>`;
  }

  if (photos.length > 0) {
    html += `<h2 class="section-title">ציר הזמן</h2><div class="photo-grid">`;
    photos.forEach((p) => {
      html += `<div class="cell"><img src="${p.dataUrl}" alt="" /><div class="date">${formatDate(p.date)}</div></div>`;
    });
    html += `</div>`;
  }

  html += `<div class="progress-add"><button class="btn btn--primary" id="add-progress-photo">📸 הוסיפ/י תמונה</button>
    <p class="privacy-note" style="margin-top:12px">🔒 תמונות ההתקדמות נשמרות <b>רק על המכשיר שלך</b>.</p></div>`;

  body.innerHTML = html;
  document.getElementById("add-progress-photo").addEventListener("click", () => progressPhotoInput.click());
}

// ===== טאב: פרופיל =====
function renderProfileTab() {
  const { answers, createdAt } = state.data;
  const body = document.getElementById("profile-body");

  let html = `<div class="tab-header"><div><h1>הפרופיל שלך</h1>
    <div class="sub">חבר/ת GlowUp מאז ${formatDate(createdAt)}</div></div></div>`;

  html += `<div class="profile-list"><div class="profile-card"><h3>התשובות שלך</h3>`;
  Object.entries(QUESTION_LABELS).forEach(([key, label]) => {
    if (answers[key]) {
      html += `<div class="kv"><span class="k">${label}</span><span class="v">${esc(answers[key])}</span></div>`;
    }
  });
  html += `</div>`;

  html += `<div class="result-cta" style="margin:0">
    <h3>GlowUp Premium 🚀</h3>
    <p>תוכנית מתעדכנת כל שבוע, המלצות מוצרים מותאמות, ותזכורות חכמות — בקרוב.</p>
    <div class="locked">🔒 בקרוב</div>
  </div></div>`;

  html += `<div class="profile-actions">
    <button class="btn btn--ghost" id="redo-quiz-btn">🔄 מילוי שאלון מחדש ועדכון התוכנית</button>
    <button class="btn btn--danger" id="reset-btn">🗑️ מחיקת כל הנתונים והתחלה מאפס</button>
    <p class="privacy-note">🔒 כל הנתונים שלך — תשובות, תוכנית ותמונות — נשמרים על המכשיר הזה בלבד. מחיקה מוחקת אותם לתמיד.</p>
  </div>`;

  body.innerHTML = html;

  document.getElementById("redo-quiz-btn").addEventListener("click", () => {
    state.answers = { ...state.data.answers };
    state.step = 0;
    hideNav();
    renderQuestion();
    show("screen-quiz");
  });

  document.getElementById("reset-btn").addEventListener("click", () => {
    if (confirm("בטוח/ה? כל התוכנית, המשימות והתמונות יימחקו לתמיד.")) {
      localStorage.removeItem(STORAGE_KEY);
      location.reload();
    }
  });
}

// ===== שגיאה =====
function showError(msg) {
  document.getElementById("error-text").textContent = msg;
  show("screen-error");
}

document.getElementById("error-retry").addEventListener("click", () => {
  if (state.retryTarget === "app" && state.data) {
    showTab("plan");
  } else {
    show("screen-photo");
  }
});

// ===== אתחול =====
(function init() {
  const saved = loadData();
  if (saved && saved.plan) {
    state.data = saved;
    showTab("plan");
  } else {
    show("screen-welcome");
  }
})();
