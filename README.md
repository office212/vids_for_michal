<div dir="rtl">

<div align="center">

# ▶ האזור האישי

**ספריית סרטונים פרטית, בעיצוב של שירות סטרימינג — בלי שרת, בלי התקנות, בלי הסחות דעת.**

### [🎬 &nbsp;צפייה באתר](https://office212.github.io/vids_for_michal/) &nbsp;&nbsp;·&nbsp;&nbsp; [⚙️ &nbsp;דף ניהול](https://office212.github.io/vids_for_michal/admin.html)

![HTML](https://img.shields.io/badge/HTML-111117?style=flat-square&logo=html5&logoColor=e34f26)
![CSS](https://img.shields.io/badge/CSS-111117?style=flat-square&logo=css3&logoColor=1572b6)
![JavaScript](https://img.shields.io/badge/JavaScript-111117?style=flat-square&logo=javascript&logoColor=f7df1e)
![Zero dependencies](https://img.shields.io/badge/dependencies-0-ff5d73?style=flat-square)
![No build step](https://img.shields.io/badge/build-none-ffb45c?style=flat-square)
![GitHub Pages](https://img.shields.io/badge/GitHub_Pages-111117?style=flat-square&logo=github&logoColor=white)

<br>

<img src="docs/home.jpg" alt="דף הבית" width="100%">

</div>

<br>

## מה זה

אתר סטטי אחד שמרכז סרטונים מכל מקור — YouTube, Vimeo, Google Drive או קובץ וידאו — בממשק נקי בעברית.
מוסיפים סרטון בהדבקת קישור בדף הניהול, לוחצים "פרסום", ותוך כדקה הוא באתר.

<br>

## יכולות

<table>
<tr>
<td width="50%" valign="top">

### 🎬 חוויית צפייה
- סרטון מומלץ על כל רוחב המסך
- חיפוש וסינון לפי קטגוריות
- **המשך צפייה** מאותה נקודה
- מעבר אוטומטי לסרטון הבא
- מותאם לנייד, לטאבלט ולמחשב

</td>
<td width="50%" valign="top">

### 🛡️ צפייה נקייה
- בלי עוגיות מעקב של יוטיוב
- בלי המלצות לסרטונים חיצוניים
- בלי קישורים שמוציאים מהאתר
- פרסומות מושתקות ומוסתרות
- חלונות קופצים חסומים בהטמעות

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🎛️ נגן משלנו
- פקדים אחידים לכל המקורות
- דילוג של 10 שניות ומהירות ניגון
- מסך מלא וקיצורי מקלדת
- זוכר את עוצמת הקול

</td>
<td width="50%" valign="top">

### ⚙️ ניהול בלי קוד
- הדבקת קישור — הפרטים נשלפים לבד
- גרירה לשינוי סדר, עריכה, הסרה
- פרסום בלחיצה אחת
- עובד גם מהטלפון

</td>
</tr>
</table>

<br>

## צילומי מסך

<table>
<tr>
<td colspan="2"><img src="docs/player.jpg" alt="הנגן"></td>
</tr>
<tr>
<td colspan="2" align="center"><sub><b>הנגן</b> — פקדים משלנו מעל הסרטון, בלי הממשק של יוטיוב</sub></td>
</tr>
<tr>
<td width="72%" valign="top"><img src="docs/admin.jpg" alt="דף הניהול"></td>
<td width="28%" valign="top"><img src="docs/mobile.jpg" alt="תצוגת נייד"></td>
</tr>
<tr>
<td align="center"><sub><b>דף הניהול</b> — מדביקים קישור והפרטים מתמלאים לבד</sub></td>
<td align="center"><sub><b>נייד</b></sub></td>
</tr>
</table>

<br>

## הוספת סרטון

1. פותחים את [דף הניהול](https://office212.github.io/vids_for_michal/admin.html).
2. מדביקים קישור. הכותרת, הערוץ והתמונה מתמלאים לבד כשאפשר.
3. לוחצים **הוספה לרשימה** ואז **פרסום לאתר**.

הסרטון הראשון ברשימה הוא זה שמוצג בראש האתר.

### הסרת סרטון

בדף הניהול לוחצים **הסרה** ליד הסרטון ואז **פרסום לאתר**. עד הפרסום האתר לא משתנה, ואפשר להתחרט עם **ביטול שינויים**.

### חיבור חד־פעמי

כדי שהכפתור "פרסום" יעדכן את האתר, דף הניהול צריך מפתח גישה של GitHub:

1. יוצרים [Fine-grained personal access token](https://github.com/settings/personal-access-tokens/new).
2. תחת **Repository access** בוחרים **Only select repositories** ואת המאגר הזה.
3. תחת **Permissions → Repository** נותנים ל־**Contents** הרשאת **Read and write**.
4. מדביקים את המפתח בדף הניהול.

> 🔒 <b>פרטיות:</b> המפתח נשמר רק בדפדפן שבו הוזן ונשלח רק ל־GitHub. בלי מפתח אפשר עדיין לערוך את הרשימה ולהוריד את `videos.json` להעלאה ידנית.

<br>

## מקורות נתמכים

| מקור | מה מדביקים | נגן | פרסומות |
| :-- | :-- | :-- | :-- |
| **קובץ וידאו** | קישור ישיר ל־`mp4` / `webm` / `m3u8` | הנגן המלא של האתר | ✅ אין |
| **Dropbox** | קישור שיתוף לקובץ | הנגן המלא של האתר | ✅ אין |
| **Google Drive** | קישור שיתוף לקובץ | הנגן של Drive | ✅ אין |
| **Vimeo** | קישור לסרטון | הנגן של Vimeo | ✅ אין |
| **YouTube** | קישור לסרטון, Shorts או שידור | נגן יוטיוב עם הפקדים של האתר | 🛡️ מושתקות ומוסתרות |
| **כל אתר אחר** | קוד הטמעה (`<iframe>`) | מסגרת מבודדת | תלוי במקור |

> 💡 <b>טיפ:</b> קובץ ב־Google Drive חייב להיות משותף ל<b>"כל מי שיש לו את הקישור"</b>.

<br>

## פרסומות ביוטיוב

דף אינטרנט לא יכול לדלג על פרסומת שרצה בתוך הנגן של יוטיוב — הדפדפן לא מאפשר לאתר לגעת בו.
מה שהאתר כן עושה:

- **מתחיל מכוסה.** כל סרטון יוטיוב נפתח מושתק ומאחורי כיסוי, ונחשף רק כשהסרטון עצמו מתחיל.
- **מזהה פרסומות באמצע.** לפי מזהה של סרטון אחר, אורך שונה מהידוע, או שעון שנעצר בזמן "ניגון".
- **משאיר חלון לדילוג.** בפינה הימנית התחתונה נשאר חלון קטן שדרכו רואים ולוחצים על כפתור הדילוג של יוטיוב.

פרסומת שיוטיוב לא מאפשר לדלג עליה תרוץ עד הסוף מאחורי הכיסוי.

**לצפייה בלי פרסומות בכלל:**

- לפתוח את האתר בדפדפן עם חוסם פרסומות, כמו [Brave](https://brave.com) או Firefox עם [uBlock Origin](https://ublockorigin.com).
- להוסיף את הסרטון ממקור שאינו יוטיוב.

> 🔍 <b>אבחון:</b> הוספת `?debug` לכתובת האתר מציגה בנגן את מה שיוטיוב מדווח בכל רגע. שימושי לאבחון אם פרסומת בכל זאת נראית.

<br>

## קיצורי מקלדת

| מקש | פעולה |
| :-: | :-- |
| <kbd>רווח</kbd> / <kbd>K</kbd> | נגן / השהה |
| <kbd>←</kbd> <kbd>→</kbd> / <kbd>J</kbd> <kbd>L</kbd> | 10 שניות אחורה / קדימה |
| <kbd>↑</kbd> <kbd>↓</kbd> | עוצמת קול |
| <kbd>M</kbd> | השתקה |
| <kbd>F</kbd> | מסך מלא |
| <kbd>N</kbd> | הסרטון הבא |
| <kbd>Esc</kbd> | חזרה לספרייה |

הקיצורים פעילים בסרטוני יוטיוב ובקובצי וידאו. ב־Vimeo, ב־Drive ובהטמעות פועלים הפקדים של המקור.

<br>

## מבנה הפרויקט

<div dir="ltr">

```
├── index.html      האתר
├── style.css       מערכת העיצוב והנגן
├── script.js       ספרייה, מנועי ניגון, מגן פרסומות
├── admin.html      דף הניהול
├── admin.css
├── admin.js        זיהוי קישורים ופרסום דרך ה-API של GitHub
└── videos.json     רשימת הסרטונים
```

</div>

אין שלב build ואין תלויות. האתר מוגש כמו שהוא מהענף `main` דרך GitHub Pages.

### הרצה מקומית

<div dir="ltr">

```bash
python3 -m http.server 8000
```

</div>

ואז פותחים את `http://localhost:8000`.

### מבנה `videos.json`

דף הניהול כותב את הקובץ לבד. לעריכה ידנית:

<div dir="ltr">

```json
[
    {
        "id": "dRoZD1qVBR8",
        "title": "סרטון יוטיוב",
        "channel": "שם הערוץ",
        "category": "קטגוריה",
        "description": "תיאור קצר",
        "addedAt": "2026-12-17"
    },
    {
        "id": "file-abc",
        "source": "file",
        "url": "https://example.com/video.mp4",
        "title": "קובץ ישיר",
        "thumb": "https://example.com/cover.jpg"
    },
    { "id": "drive-FILEID", "source": "drive", "ref": "FILEID", "title": "מ-Google Drive" },
    { "id": "vimeo-123", "source": "vimeo", "ref": "123", "title": "מ-Vimeo" }
]
```

</div>

| שדה | חובה | הסבר |
| :-- | :-: | :-- |
| `id` | ✔ | מזהה ייחודי. בסרטון יוטיוב — מזהה הסרטון |
| `title` | ✔ | הכותרת שמוצגת באתר |
| `source` | | `file` / `drive` / `vimeo` / `embed`. ברירת המחדל היא יוטיוב |
| `url` | | כתובת `https` לקובץ או להטמעה (ל־`file` ול־`embed`) |
| `ref` | | מזהה הקובץ או הסרטון (ל־`drive` ול־`vimeo`) |
| `thumb` | | קישור לתמונה ממוזערת |
| `channel`, `category`, `description` | | מוצגים בכרטיס ובחיפוש |
| `addedAt` | | תאריך הוספה. סרטון מ־14 הימים האחרונים מסומן "חדש" |

<br>

## פתרון בעיות

| מה קורה | מה לעשות |
| :-- | :-- |
| האתר מציג גרסה ישנה | רענון קשיח: <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd>. בנייד — לסגור ולפתוח את הדף |
| "לא ניתן לנגן את הסרטון כאן" | בעל הסרטון חסם הטמעה, או שהסרטון הוסר |
| סרטון מ־Drive לא נטען | לוודא שהקובץ משותף ל"כל מי שיש לו את הקישור" |
| הפרסום נכשל | המפתח פג תוקף או חסרה הרשאת כתיבה. מתחברים מחדש דרך ההגדרות בדף הניהול |
| שינוי שפורסם לא מופיע | GitHub Pages מתעדכן תוך כדקה |

</div>
