/**
 * Reusable AC & DC Bill Analysis helpers.
 *
 * Implements:
 * - Update 1: Previous Month Bill Payment Status / Late Payment Surcharge conditional reason.
 * - Update 2: Seasonal Solar Analysis strictly for November–March ([11, 12, 1, 2, 3])
 *   based on the selected bill's month (NOT the current system month).
 */

export const SEASONAL_MONTHS = [11, 12, 1, 2, 3];

export const parseBillMonthNumber = (bill, ocr = {}) => {
    const raw = ocr?.bill_month ?? bill?.bill_month ?? ocr?.billing_period ?? bill?.month;
    if (raw === null || raw === undefined || raw === "") return null;

    if (typeof raw === "number" && raw >= 1 && raw <= 12) return raw;

    const asNum = Number(String(raw).trim());
    if (Number.isInteger(asNum) && asNum >= 1 && asNum <= 12) return asNum;

    const text = String(raw).toLowerCase();
    const monthMap = [
        [/\b(january|jan)\b|جنوری/, 1],
        [/\b(february|feb)\b|فروری/, 2],
        [/\b(march|mar)\b|مارچ/, 3],
        [/\b(april|apr)\b|اپریل/, 4],
        [/\b(may)\b|مئی/, 5],
        [/\b(june|jun)\b|جون/, 6],
        [/\b(july|jul)\b|جولائی/, 7],
        [/\b(august|aug)\b|اگست/, 8],
        [/\b(september|sep|sept)\b|ستمبر/, 9],
        [/\b(october|oct)\b|اکتوبر/, 10],
        [/\b(november|nov)\b|نومبر/, 11],
        [/\b(december|dec)\b|دسمبر/, 12],
    ];

    for (const [pattern, num] of monthMap) {
        if (pattern.test(text)) return num;
    }

    return null;
};

export const isSeasonalSolarMonth = (billMonth) => {
    const monthNum = Number(billMonth);
    return Number.isInteger(monthNum) && SEASONAL_MONTHS.includes(monthNum);
};

export const resolvePreviousBillPaymentStatus = (bill, ocr = {}) => {
    const explicit = String(
        bill?.previous_bill_payment_status ??
        ocr?.previous_bill_payment_status ??
        ""
    ).trim().toLowerCase();

    if (explicit === "paid" || explicit === "unpaid" || explicit === "unknown") {
        return explicit;
    }

    // Never assume a bill is paid merely because a previous month's bill record exists.
    return "unknown";
};

export const detectBatterySystem = (bill, ocr = {}) => {
    if (bill?.has_battery_system === true) return true;
    if (bill?.has_battery_system === false) return false;

    if (ocr?.has_battery_system === true || ocr?.battery_backup === true) return true;
    if (ocr?.has_battery_system === false) return false;

    // Check explicit battery data in home_analysis_data if present
    let homeData = bill?.home_analysis_data ?? null;
    if (typeof homeData === "string") {
        try { homeData = JSON.parse(homeData); } catch { homeData = null; }
    }
    if (homeData && typeof homeData === "object") {
        if (
            homeData.has_battery === true ||
            homeData.battery_backup_required === true ||
            Boolean(homeData.selected?.battery) ||
            Number(homeData.battery_capacity_kwh ?? homeData.battery_ah ?? 0) > 0
        ) {
            return true;
        }
    }

    // Check explicit battery fields in OCR payload
    if (
        Number(ocr?.battery_capacity_kwh ?? ocr?.battery_capacity ?? 0) > 0 ||
        (typeof ocr?.system_type === "string" && /hybrid|battery/i.test(ocr.system_type))
    ) {
        return true;
    }

    return false;
};

/**
 * Build the conditional Late Payment Surcharge reason item (independent of month).
 * Returns null if status is "paid" or "unknown" (never makes a false claim).
 */
export const buildLatePaymentSurchargeReason = ({
    paymentStatus,
    latePaymentSurchargeAmount,
    formatNumber = (n) => Number(n).toLocaleString("en-US"),
}) => {
    if (paymentStatus !== "unpaid") {
        return null;
    }

    const hasAmount =
        latePaymentSurchargeAmount !== null &&
        latePaymentSurchargeAmount !== undefined &&
        Number.isFinite(Number(latePaymentSurchargeAmount)) &&
        Number(latePaymentSurchargeAmount) > 0;

    if (hasAmount) {
        const formatted = formatNumber(Number(latePaymentSurchargeAmount));
        return {
            key: "late_payment_surcharge",
            ur: `لیٹ پیمنٹ سرچارج: پچھلے مہینے کا بجلی کا بل ادا نہ ہونے کی وجہ سے موجودہ بل میں ${formatted} روپے لیٹ پیمنٹ سرچارج شامل کیا گیا ہے۔`,
            en: `Late Payment Surcharge: Because the previous month's electricity bill was unpaid, a late payment surcharge of PKR ${formatted} has been added to the current bill.`,
        };
    }

    return {
        key: "late_payment_surcharge",
        ur: `لیٹ پیمنٹ سرچارج: پچھلے مہینے کا بجلی کا بل بقایا ہونے کی وجہ سے موجودہ بل میں لیٹ پیمنٹ سرچارج شامل کیے جانے کا امکان ہے۔`,
        en: `Late Payment Surcharge: Because the previous month's electricity bill was unpaid, a late payment surcharge may have been added to the current bill.`,
    };
};

/**
 * Build the seasonal solar explanations strictly for November–March bills.
 */
export const buildSeasonalSolarReasons = ({
    billMonth,
    hasBatterySystem = false,
    peakUnits = null,
    formatNumber = (n) => Number(n).toLocaleString("en-US"),
}) => {
    if (!isSeasonalSolarMonth(billMonth)) {
        return [];
    }

    const hasPeakUnits =
        peakUnits !== null &&
        peakUnits !== undefined &&
        Number.isFinite(Number(peakUnits)) &&
        Number(peakUnits) > 0;

    const reasons = [
        {
            key: "winter_limited_sunlight",
            titleUr: "سردیوں میں دھوپ کی کمی",
            ur: "سردیوں میں دھوپ کی دستیابی محدود ہوتی ہے۔ موسم اور علاقے کے لحاظ سے سولر پیداوار زیادہ تر تقریباً صبح 10:30 بجے سے دوپہر 2:00 بجے تک ہوتی ہے۔ مؤثر پیداواری دورانیہ کم ہونے کی وجہ سے سولر سسٹم پورے دن کے لیے کافی بجلی پیدا نہیں کر پاتا اور بقیہ ضرورت واپڈا سے پوری ہو سکتی ہے۔",
            titleEn: "Limited Sunlight During Winter",
            en: "During winter, sunlight availability is limited. Solar generation may mainly occur between approximately 10:30 AM and 2:00 PM, depending on weather and location. Because of the shorter effective generation period, the remaining electricity requirement may be supplied by WAPDA.",
        },
        {
            key: "solar_panel_cleaning",
            titleUr: "سولر پینلز کی صفائی",
            ur: "وقت کے ساتھ سولر پینلز پر گرد و غبار اور دھول مٹی جمع ہو جاتی ہے۔ اس سے سولر سیلز تک پہنچنے والی دھوپ کم ہو جاتی ہے اور سولر پیداوار کی کارکردگی متاثر ہو سکتی ہے۔ باقاعدہ صفائی اور دیکھ بھال کارکردگی برقرار رکھنے میں مددگار ہوتی ہے۔",
            titleEn: "Solar Panel Cleaning",
            en: "Dust, dirt and other particles accumulate on solar panels over time, reducing the sunlight reaching the solar cells and decreasing solar generation efficiency. Regular panel cleaning and maintenance can help maintain system performance.",
        },
        {
            key: "seasonal_variation",
            titleUr: "موسمی تبدیلی اور سولر پیداوار میں فرق",
            ur: "سال کے دوران سولر پیداوار میں تبدیلی آتی رہتی ہے۔ سردیوں میں دن چھوٹے ہونے، موسمی حالات اور کم دھوپ کی دستیابی کی وجہ سے سولر پیداوار گرمیوں کے مقابلے میں کم ہو سکتی ہے، جس سے واپڈا بجلی پر انحصار بڑھ سکتا ہے۔",
            titleEn: "Seasonal Variation in Solar Generation",
            en: "Solar generation changes throughout the year. During winter, production may be lower than in summer because of shorter daylight hours, weather conditions and reduced sunlight availability, increasing dependence on WAPDA electricity.",
        },
    ];

    if (hasBatterySystem) {
        reasons.push({
            key: "batteries_not_fully_charged",
            titleUr: "بیٹریوں کا مکمل چارج نہ ہونا",
            ur: "سردیوں میں سولر پیداوار کم ہونے کی وجہ سے بیٹریاں مکمل طور پر چارج نہیں ہو پاتیں۔ نتیجتاً رات کے وقت یا کم دھوپ کے دوران ذخیرہ شدہ توانائی کافی نہیں رہتی اور بعض صورتوں میں واپڈا سے زیادہ بجلی لینا پڑتی ہے۔",
            titleEn: "Batteries Not Getting Fully Charged",
            en: "During winter, reduced solar generation may prevent batteries from receiving a full charge. As a result, stored energy may not be sufficient during nighttime or low-sunlight periods, requiring greater reliance on WAPDA electricity.",
        });
    }

    reasons.push({
        key: "peak_hours_usage",
        titleUr: "پیک آورز میں بجلی کا زیادہ استعمال",
        ur: hasPeakUnits
            ? `پیک آورز کے دوران بجلی کا استعمال مجموعی بل کو بڑھا سکتا ہے۔ اس بل میں پیک ٹائم کے ${formatNumber(Number(peakUnits))} یونٹس درج ہیں۔ اگر بھاری آلات پیک ٹیرف اوقات میں زیادہ چلائے جائیں تو مہنگی واپڈا بجلی استعمال ہوتی ہے۔`
            : "پیک آورز کے دوران بجلی کا استعمال مجموعی بل کو بڑھا سکتا ہے۔ اگر آلات پیک ٹیرف اوقات میں زیادہ بجلی استعمال کریں تو سسٹم کو واپڈا سے مہنگی بجلی درآمد کرنا پڑ سکتی ہے۔",
        titleEn: "Increased Electricity Usage During Peak Hours",
        en: hasPeakUnits
            ? `Electricity usage during peak hours can increase the total bill. This bill records ${formatNumber(Number(peakUnits))} peak-time units. Running appliances during peak tariff hours imports more expensive electricity from WAPDA.`
            : "Electricity usage during peak hours can increase the total bill. If appliances consume more electricity during peak tariff hours, the system may import more expensive electricity from WAPDA.",
    });

    reasons.push({
        key: "wiring_electrical_losses",
        titleUr: "سولر سسٹم وائرنگ اور برقی نقصانات",
        ur: "سولر سسٹم کی وائرنگ اور برقی کنکشنز میں کیبل ریزسٹنس، کمزور جوڑ، غیر مناسب کیبل سائز یا تنصیب کے دیگر مسائل کی وجہ سے ممکنہ نقصانات ہو سکتے ہیں۔ یہ محض ممکنہ وجوہات ہیں جن کی تصدیق صرف تکنیکی معائنے سے کی جا سکتی ہے۔",
        titleEn: "Solar System Wiring and Electrical Losses",
        en: "Solar system wiring and electrical connections may experience possible losses due to cable resistance, poor connections, unsuitable cable sizing, or other installation issues. These are possible causes only and not confirmed faults without a technical inspection.",
    });

    return reasons;
};
