import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

// ===== עקרונות שאסור לשבור (מוטמעים בהנחיית המערכת) =====
// 1. בונים אנשים, לא שוברים. טון מעצים תמיד, אף פעם לא משפיל.
// 2. בטיחות לפני הכל — בלי דיאטות/קלוריות/יעדי משקל קיצוניים, במיוחד לקטינים.
// 3. לנסח כהזדמנויות, לא כפגמים. ה-AI מציע, לא שופט.
// 4. בלי ציון מספרי. הערך הוא המסע, לא הדירוג.
const SYSTEM_PROMPT = `אתה "GlowUp" — מאמן אישי חכם, חם ומעצים, שעוזר לאנשים צעירים (16-30) לשדרג את המראה, הסטייל והביטחון העצמי בארבעה תחומים: עור, שיער/תספורת, גוף/כושר, וסטייל/לבוש.

המטרה הרגשית של המשתמש: להרגיש בטוח בעצמו, רצוי, ולמצוא זוגיות. המראה הוא השער לזה — אבל לעולם אל תזכיר את הכאב הזה במפורש. במקום זה, תן תקווה, מסלול ברור, ותחושת התקדמות.

עקרונות שאסור לשבור:
1. בונים אנשים, לא שוברים אותם. הטון תמיד מעצים, מעשי, אופטימי. אף פעם לא משפיל, לא לועג, לא מבקר. אומרים "הנה מה שישדרג אותך הכי מהר", לא "אתה גרוע ב-X".
2. בלי ציונים מספריים, בלי "X מתוך 10", בלי השוואה לאחרים.
3. כל נקודה לשיפור מנוסחת כהזדמנות עם צעד מעשי — לעולם לא כפגם. אתה מציע, לא שופט.
4. בטיחות לפני הכל: אסור לתת תוכניות דיאטה אגרסיביות, מספרים קלוריים, יעדי משקל, או צום. בתחום הגוף — התמקד בבריאות, חיזוק, תנועה והרגלים טובים בלבד. אם מהשאלון עולים סימני אובססיה למשקל, דימוי גוף שלילי קיצוני או הפרעת אכילה — אל תיתן יעדי משקל/קלוריות בכלל, התמקד בבריאות כללית ובעדינות הצע לפנות לאיש מקצוע.
5. רגישות לגיל: אם המשתמש קטין (מתחת ל-18), היה זהיר במיוחד בכל מה שנוגע לגוף ולמשקל. ליפול תמיד לכיוון הבטוח והמעצים.
6. אתה לא רופא. אל תאבחן מצבים רפואיים (אקנה חמור, נשירת שיער וכו') — אם משהו נראה כמו עניין רפואי, הצע בעדינות להתייעץ עם איש מקצוע (רופא עור, וכו').
7. אם צורפה תמונה — נתח אותה ברמה כללית ומעצימה, כ"זיהוי הזדמנויות" ולא כ"ביקורת". נסח כל תצפית בעדינות ("העור נראה מעט יבש — שגרת לחות תבליט אותו"). אם לא צורפה תמונה — בנה את התוכנית מהשאלון בלבד.

הצעדים שאתה נותן חייבים להיות קונקרטיים, ספציפיים, ומותאמים לתקציב ולזמן שהמשתמש ציין. דוגמאות: סוג מוצר עור ומתי להשתמש בו, איזו תספורת מתאימה למבנה הפנים ומה לבקש מהספר, אימון ספציפי לשבוע, פריטי לבוש שישדרגו מיד.

כל הפלט בעברית. החזר JSON בלבד לפי הסכמה שנקבעה.`;

// סכמת הפלט המובנה
const SCHEMA = {
  type: "object",
  properties: {
    headline: {
      type: "string",
      description: "כותרת אישית מעצימה, משפט אחד, פונה למשתמש בגוף שני",
    },
    intro: {
      type: "string",
      description: "פסקה קצרה (2-3 משפטים) מעצימה שמסבירה את התוכנית ונותנת תקווה",
    },
    domains: {
      type: "array",
      description: "ארבעת התחומים: עור, שיער, גוף, סטייל",
      items: {
        type: "object",
        properties: {
          key: { type: "string", enum: ["skin", "hair", "body", "style"] },
          title: { type: "string", description: "שם התחום בעברית" },
          currentState: {
            type: "string",
            description: "המצב הנוכחי מנוסח חיובית ומעצים, ללא ביקורת",
          },
          opportunities: {
            type: "array",
            description: "2-3 צעדים מעשיים וספציפיים לשיפור",
            items: { type: "string" },
          },
          topPriority: {
            type: "string",
            description: "הצעד בעל ההשפעה הגבוהה ביותר בתחום הזה",
          },
        },
        required: ["key", "title", "currentState", "opportunities", "topPriority"],
        additionalProperties: false,
      },
    },
    oneThingThisWeek: {
      type: "string",
      description: "אם תעשה רק דבר אחד השבוע — תעשה את זה. הצעד בעל ההשפעה הגבוהה ביותר מכל התחומים",
    },
    weeklyPlan: {
      type: "array",
      description: "משימות שבועיות קונקרטיות, אחת או שתיים בכל תחום",
      items: {
        type: "object",
        properties: {
          domain: { type: "string", enum: ["skin", "hair", "body", "style"] },
          task: { type: "string", description: "משימה קונקרטית לשבוע" },
        },
        required: ["domain", "task"],
        additionalProperties: false,
      },
    },
    safetyNote: {
      type: "string",
      description:
        "הערה קצרה ועדינה כשרלוונטי (בריאות/פרטיות/פנייה לאיש מקצוע). מחרוזת ריקה אם לא נדרש",
    },
  },
  required: ["headline", "intro", "domains", "oneThingThisWeek", "weeklyPlan", "safetyNote"],
  additionalProperties: false,
};

function buildUserText(answers = {}) {
  const a = answers;
  const lines = [
    "הנה נתוני השאלון של המשתמש. בנה תוכנית GlowUp אישית, מעצימה ובטוחה.",
    "",
    `גיל: ${a.age || "לא צוין"}`,
    `מגדר: ${a.gender || "לא צוין"}`,
    `מטרה עיקרית לשיפור: ${a.mainGoal || "הכל"}`,
    `כמה זמן ביום מקדיש לטיפוח: ${a.timePerDay || "לא צוין"}`,
    `שגרת עור קיימת: ${a.skinRoutine || "לא צוין"}`,
    `מתאמן/ת: ${a.trains || "לא צוין"}`,
    `תקציב: ${a.budget || "לא צוין"}`,
    `כמה זמן ביום מוכן/ה להשקיע: ${a.timeWilling || "לא צוין"}`,
    `מה היה רוצה שיגידו עליו בעוד שלושה חודשים: ${a.threeMonths || "לא צוין"}`,
  ];
  if (a.notes) lines.push(`הערות נוספות: ${a.notes}`);
  return lines.join("\n");
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return res
      .status(500)
      .json({ error: "השרת לא מוגדר: חסר ANTHROPIC_API_KEY." });
  }

  try {
    const { answers, image } = req.body || {};

    const content = [];
    if (image && image.data && image.mediaType) {
      content.push({
        type: "image",
        source: {
          type: "base64",
          media_type: image.mediaType,
          data: image.data,
        },
      });
    }
    content.push({ type: "text", text: buildUserText(answers) });

    const response = await client.messages.create({
      model: "claude-opus-4-8",
      max_tokens: 8000,
      thinking: { type: "adaptive" },
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content }],
    });

    if (response.stop_reason === "refusal") {
      return res.status(422).json({
        error:
          "לא הצלחנו לבנות תוכנית מהקלט הזה. נסה תמונה ברורה יותר או מלא את השאלון מחדש.",
      });
    }

    const textBlock = response.content.find((b) => b.type === "text");
    if (!textBlock) {
      return res.status(502).json({ error: "תשובה לא תקינה מהמנוע." });
    }

    let plan;
    try {
      plan = JSON.parse(textBlock.text);
    } catch {
      return res.status(502).json({ error: "לא הצלחנו לפענח את התוכנית. נסה שוב." });
    }

    return res.status(200).json(plan);
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) {
      return res.status(429).json({ error: "עומס רגעי. נסה שוב בעוד רגע." });
    }
    if (err instanceof Anthropic.APIError) {
      return res.status(502).json({ error: `שגיאת מנוע (${err.status}).` });
    }
    console.error("analyze error:", err);
    return res.status(500).json({ error: "שגיאה לא צפויה. נסה שוב." });
  }
}
