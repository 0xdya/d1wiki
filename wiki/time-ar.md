---
title: time-ar
subtitle: أول مكتبة npm/cdn عربية مفتوحة المصدر بالشراكة مع الباشمهندس @محمود لعرض كم مضى وتبقى من الزمن مع التركيز على سلامة اللغة والنحو، مع الإمكانية الكاملة في التخصيص والتعديل.
repo: 0xdya/timeAr
showContributors: true
npm: https://www.npmjs.com/package/time-ar/
jsdelivr: https://www.jsdelivr.com/package/npm/time-ar
icon: 4.gif
tags:
  - npm
  - typescript
  - arabic
footerAbout: المحتوى العربي التقني نادر، وكل مشروع مفتوح المصدر بالعربية يستحق الدعم. إذا أفادك السكربت أو أردت تشجيع هذا النوع من المشاريع، <strong>ضع نجمة على المستودع.</strong>
---

النتيجة تكون هكذا:

- **منذ ساعتين**
- **بعد 3 أيام**
- **الآن**

## التثبيت

باستخدام CDN (للمواقع الثابتة):

```html
<script src="https://cdn.jsdelivr.net/gh/0xdya/timeAr@cdn/dist/script.js"></script>
```

باستخدام npm:

```bash
npm i time-ar
```

باستخدام pnpm:

```bash
pnpm add time-ar
```

باستخدام yarn:

```bash
yarn add time-ar
```

---

## الاستخدام السريع

### نسخة الـ CDN

تتميز بخاصية **التشغيل التلقائي**؛ حيث تبحث المكتبة فور تحميلها عن العناصر التي تحمل كلاس `.time-ar` أو سمة `data-date` وتقوم بتحديثها كل 30 ثانية تلقائيًا.

#### مثال (HTML)

```html
<span class="time-ar" data-date="2026-03-21T14:30:15">سيتم التحديث هنا</span>

<!-- يمكنك أيضًا استخدام الطريقة المختصرة وتعطي نفس النتيجة -->
<span class="time-ar">2026-03-21T14:30:15</span>
```

### نسخة الـ npm

#### مثال TypeScript & JavaScript

```typescript
import timeAr from "time-ar";

const t = timeAr();
const out = t.getTimeAr("21-03-2026 14:30:15", t.format.fullDateTime);
console.log(out); // "منذ ..."/"بعد ..."
```

## واجهة المكتبة (API)

عند استدعاء `timeAr()` ستحصل على كائن يحتوي على:

- **`format`**: مجموعة تنسيقات جاهزة.
- **`getTimeAr(time, timeFormat)`**: تحويل وقت/تاريخ إلى نص نسبي بالعربية.
- **`setTimezone(timezone)`**: ضبط التايمزون الافتراضي الذي تُحسب بناءً عليه الفروقات الزمنية.

## الدالة `getTimeAr`

### التوقيع

```typescript
getTimeAr(time: Date | string, timeFormat: string): string
```

### ماذا تُرجع؟

- إذا كان الفرق أقل من **5 ثوانٍ**: ترجع **`"الآن"`**
- إذا كان التاريخ في الماضي: تبدأ بـ **`"منذ"`**
- إذا كان التاريخ في المستقبل: تبدأ بـ **`"بعد"`**

### ما هو `timeFormat`؟

هو **التنسيق** الذي سيتم الاعتماد عليه لفهم قيمة `التاريخ والوقت` عندما يكونان **نصًا**.

> [!NOTE]
> عند تمرير `Date` ككائن، يظل `timeFormat` مطلوبًا في التوقيع، لكنه لا يُستخدم في parsing (لأن `Date` واضحة). الأفضل دائمًا تمرير أحد تنسيقات `t.format.*` للحفاظ على نمط موحد في مشروعك.

## التنسيقات الجاهزة `format`

هذه جميع القيم المتاحة حاليًا:

| الاسم | القيمة | مثال نصي |
| :--- | :--- | :--- |
| `shortDate` | `DD-MM-YYYY` | `21-03-2026` |
| `longDate` | `MMMM D, YYYY` | `March 21, 2026` |
| `shortTime` | `HH:mm` | `14:30` |
| `longTime` | `HH:mm:ss` | `14:30:15` |
| `fullDateTime` | `DD-MM-YYYY HH:mm:ss` | `21-03-2026 14:30:15` |
| `monthDay` | `MMMM D` | `March 21` |
| `monthYear` | `MMMM YYYY` | `March 2026` |
| `dayMonthYear` | `DD/MM/YYYY` | `21/03/2026` |
| `iso8601` | `YYYY-MM-DDTHH:mm:ssZ[Z]` | `2026-03-21T14:30:15Z` |
| `time12h` | `hh:mm A` | `02:30 PM` |
| `time12hSeconds` | `hh:mm:ss A` | `02:30:15 PM` |

## إدخال الوقت كـ `string` (أمثلة عملية)

### 1) تاريخ كامل

```typescript
import timeAr from "time-ar";

const t = timeAr();
console.log(t.getTimeAr("21-03-2026 14:30:15", t.format.fullDateTime));
```

### 2) تاريخ فقط

```typescript
import timeAr from "time-ar";

const t = timeAr();
console.log(t.getTimeAr("21-03-2026", t.format.shortDate));
```

### 3) وقت فقط (HH:mm أو HH:mm:ss)

إذا مررت وقتًا فقط مثل `"14:30"` أو `"14:30:15"` فالمكتبة تعتبره **وقت اليوم الحالي** في التايمزون الحالي ثم تحسب الفرق مع الآن:

```typescript
import timeAr from "time-ar";

const t = timeAr();
console.log(t.getTimeAr("14:30", t.format.shortTime));
console.log(t.getTimeAr("14:30:15", t.format.longTime));
```

## ضبط المنطقة الزمنية (Timezone)

افتراضيًا، يتم اختيار التايمزون من نظام التشغيل. يمكنك تغييره عبر `setTimezone`:

```typescript
import timeAr from "time-ar";

const t = timeAr();
t.setTimezone("Africa/Cairo");
// t.setTimezone("Africa/Algiers");

console.log(t.getTimeAr("21-03-2026 14:30:15", t.format.fullDateTime));
```

### أخطاء متوقعة

- إذا كانت المنطقة الزمنية غير صحيحة، سترمي الدالة خطأ:
  `file:///path/index.js:4 t.setTimezone("...");`

## ملاحظات ودقة الإخراج

- **تحليل التنسيقات صارم:** إذا لم تتطابق قيمة التاريخ النصية مع `التنسيق الذي تم اختياره` سيتم رمي خطأ مثل:
  `Invalid Date: The provided date ... does not match the format ...`
- **الوحدات المدعومة:** ثانية، دقيقة، ساعة، يوم، أسبوع، شهر، سنة.
- **صياغة الجمع:** يتم تطبيق صيغ عربية مختلفة (مفرد/مثنى/جمع حتى 10/مفرد منصوب بعد 10) مثل:
  `منذ ساعة`، `منذ ساعتين`، `منذ 3 ساعات`، `منذ 11 ساعة`

## أسئلة شائعة

### هل يدعم العرض بالإنجليزية؟

أكيد لا ._.، سبب صنعنا لهذه المكتبة لتكون أول مكتبة عربية خام، تدعم النحو وليس ترجمة آلية.

### هل أستطيع استخدام تنسيق غير موجود؟

نعم، يقبل أي تنسيق عبر:

```typescript
console.log(t.getTimeAr("2026|03|21 14-30-15", "YYYY|MM|DD HH-mm-ss"));
```
