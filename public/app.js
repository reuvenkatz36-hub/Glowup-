// ===== GlowUp — לוגיקת לקוח (MVP) =====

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

const DOMAIN_META = {
  skin: { emoji: "✨", fallback: "עור" },
  hair: { emoji: "💇", fallback: "שיער" },
  body: { emoji: "💪", fallback: "גוף" },
  style: { emoji: "👕", fallback: "סטייל" },
};

const state = {
  step: 0,
  answers: {},
  image: null, // { mediaType, data }
};

// ===== עזרי ניווט בין מסכים =====
const screens = {};
document.querySelectorAll(".screen").forEach((s) => (screens[s.id] = s));

function show(id) {
  Object.values(screens).forEach((s) => s.classList.remove("is-active"));
  screens[id].classList.add("is-active");
  window.scrollTo(0, 0);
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
      html += `<button class="option ${selected}" data-value="${opt}">${opt}</button>`;
    });
    html += `</div>`;
  } else {
    const val = state.answers[q.id] || "";
    html += `<textarea class="q-input" id="text-input" rows="3" placeholder="${q.placeholder}">${val}</textarea>`;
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
document.getElementById("analyze-btn").addEventListener("click", runAnalysis);
document.getElementById("skip-photo").addEventListener("click", () => {
  state.image = null;
  runAnalysis();
});

const loadingMessages = [
  "מנתחים את התשובות ומתאימים צעדים אישיים",
  "בונים שגרת עור שמתאימה בדיוק לך",
  "מתאימים תספורת, סטייל ותוכנית גוף",
  "כמעט שם — מסדרים את התוכנית השבועית",
];

async function runAnalysis() {
  show("screen-loading");
  let msgIdx = 0;
  const loadingSub = document.getElementById("loading-sub");
  const interval = setInterval(() => {
    msgIdx = (msgIdx + 1) % loadingMessages.length;
    loadingSub.textContent = loadingMessages[msgIdx];
  }, 2600);

  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers: state.answers, image: state.image }),
    });
    clearInterval(interval);

    if (!res.ok) {
      const { error } = await res.json().catch(() => ({}));
      return showError(error || "לא הצלחנו לבנות את התוכנית.");
    }

    const plan = await res.json();
    renderResult(plan);
    show("screen-result");
  } catch (err) {
    clearInterval(interval);
    console.error(err);
    showError("בעיית חיבור. בדוק/בדקי את האינטרנט ונסה/י שוב.");
  }
}

// ===== רינדור תוצאות =====
function esc(str) {
  return String(str || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}

function renderResult(plan) {
  const body = document.getElementById("result-body");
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

  if (plan.weeklyPlan && plan.weeklyPlan.length) {
    html += `<div class="weekly"><h2 class="section-title" style="margin-inline:0">📅 התוכנית השבועית שלך</h2><div class="weekly-list">`;
    plan.weeklyPlan.forEach((w) => {
      const meta = DOMAIN_META[w.domain] || { emoji: "•", fallback: "" };
      html += `<div class="weekly-item">
        <span class="tag">${meta.emoji} ${esc(meta.fallback)}</span>
        <span class="task">${esc(w.task)}</span>
      </div>`;
    });
    html += `</div></div>`;
  }

  if (plan.safetyNote && plan.safetyNote.trim()) {
    html += `<div class="safety-note">💙 ${esc(plan.safetyNote)}</div>`;
  }

  html += `<div class="result-cta">
    <h3>זו רק ההתחלה 🚀</h3>
    <p>ה-glow-up האמיתי הוא במעקב: תמונות לפני/אחרי, רצף יומי, ועדכון התוכנית ככל שאת/ה מתקדם/ת.</p>
    <div class="locked">🔒 מעקב התקדמות — בקרוב</div>
  </div>`;

  html += `<button class="btn btn--ghost result-restart" id="restart-btn">התחל/י מחדש</button>`;

  body.innerHTML = html;
  document.getElementById("restart-btn").addEventListener("click", resetAll);
}

function showError(msg) {
  document.getElementById("error-text").textContent = msg;
  show("screen-error");
}
document.getElementById("error-retry").addEventListener("click", () => show("screen-photo"));

function resetAll() {
  state.step = 0;
  state.answers = {};
  state.image = null;
  photoPreview.hidden = true;
  photoPreview.src = "";
  uploaderInner.hidden = false;
  photoInput.value = "";
  show("screen-welcome");
}
