
require('dotenv').config();

const TelegramBot = require('node-telegram-bot-api');
const { GoogleGenAI } = require('@google/genai');
const fs = require('fs');
const path = require('path');

if (!process.env.BOT_TOKEN || !process.env.GEMINI_API_KEY) {
    console.log('BOT_TOKEN yoki GEMINI_API_KEY topilmadi!');
    process.exit(1);
}

if (!process.env.ADMIN_ID) {
    console.log('ADMIN_ID .env faylida topilmadi!');
    process.exit(1);
}

const ADMIN_ID = String(process.env.ADMIN_ID);
const bot = new TelegramBot(process.env.BOT_TOKEN, { polling: true });

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

const userServices = new Map();
const userCategories = new Map();

const DATA_FILE = path.join(__dirname, 'stats.json');

function getDateKey(date = new Date()) {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Tashkent',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(date);
}

function getMonthKey() {
    return getDateKey().slice(0, 7);
}

function emptyStats() {
    return {
        users: {},
        totalRequests: 0,
        daily: {}
    };
}

function loadStats() {
    try {
        if (fs.existsSync(DATA_FILE)) {
            return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        }
    } catch (error) {
        console.log('Statistika faylini o‘qishda xato:', error.message);
    }

    return emptyStats();
}

let stats = loadStats();

function saveStats() {
    try {
        const tempFile = DATA_FILE + '.tmp';
        fs.writeFileSync(tempFile, JSON.stringify(stats, null, 2));
        fs.renameSync(tempFile, DATA_FILE);
    } catch (error) {
        console.log('Statistikani saqlashda xato:', error.message);
    }
}

function recordUser(msg) {
    const id = String(msg.from.id);

    // Admin foydalanuvchilar statistikasiga kiritilmaydi
    if (id === ADMIN_ID) return;

    const today = getDateKey();

    if (!stats.users[id]) {
        stats.users[id] = {
            name: msg.from.first_name || 'Foydalanuvchi',
            joined: today,
            lastActive: today
        };
    } else {
        stats.users[id].lastActive = today;
    }

    saveStats();
}

function getTodayStats() {
    const today = getDateKey();

    if (!stats.daily[today]) {
        stats.daily[today] = {
            requests: 0,
            business: 0,
            education: 0
        };
    }

    return stats.daily[today];
}

function recordRequest(category) {
    stats.totalRequests++;

    const day = getTodayStats();
    day.requests++;

    if (category === 'business') day.business++;
    if (category === 'education') day.education++;

    saveStats();
}

function getAdminReport() {
    const today = getDateKey();
    const month = getMonthKey();
    const day = getTodayStats();

    const users = Object.values(stats.users);

    const totalUsers = users.length;
    const newToday = users.filter(u => u.joined === today).length;
    const activeToday = users.filter(u => u.lastActive === today).length;
    const newThisMonth = users.filter(u => u.joined.startsWith(month)).length;

    let monthlyRequests = 0;
    let monthlyBusiness = 0;
    let monthlyEducation = 0;

    for (const [date, data] of Object.entries(stats.daily)) {
        if (date.startsWith(month)) {
            monthlyRequests += data.requests;
            monthlyBusiness += data.business;
            monthlyEducation += data.education;
        }
    }

    return (
        '📊 AI KELAJAK HUB — ADMIN PANEL\n\n' +
        '👥 FOYDALANUVCHILAR\n' +
        'Jami: ' + totalUsers + '\n' +
        'Bugun yangi: ' + newToday + '\n' +
        'Bugun faol: ' + activeToday + '\n' +
        'Shu oy yangi: ' + newThisMonth + '\n\n' +

        '🤖 AI SO‘ROVLARI\n' +
        'Jami: ' + stats.totalRequests + '\n' +
        'Bugun: ' + day.requests + '\n' +
        'Shu oy: ' + monthlyRequests + '\n\n' +

        '💼 BIZNES AI\n' +
        'Bugun: ' + day.business + '\n' +
        'Shu oy: ' + monthlyBusiness + '\n\n' +

        '🎓 TA’LIM AI\n' +
        'Bugun: ' + day.education + '\n' +
        'Shu oy: ' + monthlyEducation + '\n\n' +

        '💎 OBUNALAR VA DAROMAD\n' +
        'Pullik obunalar: 0\n' +
        'Daromad: 0 so‘m\n' +
        'To‘lov tizimi hali ulanmagan.\n\n' +

        '📅 Sana: ' + today
    );
}

// MENYULAR

const mainMenu = {
    reply_markup: {
        keyboard: [
            ['💼 Biznes AI', '🎓 Ta’lim AI'],
            ['💎 Tariflar', '👤 Mening profilim']
        ],
        resize_keyboard: true
    }
};

const businessMenu = {
    reply_markup: {
        keyboard: [
            ['📢 Marketing AI', '📊 Biznes reja AI'],
            ['📝 Hujjatlar AI', '💼 Biznes maslahatchi'],
            ['⬅️ Asosiy menyu']
        ],
        resize_keyboard: true
    }
};

const educationMenu = {
    reply_markup: {
        keyboard: [
            ['📚 Mustaqil ish', '📖 Kurs ishi'],
            ['📑 Referat', '📊 Taqdimot'],
            ['🧠 Test va savollar', '🔬 Ilmiy maqola'],
            ['⬅️ Asosiy menyu']
        ],
        resize_keyboard: true
    }
};

// BIZNES XIZMATLARI

const businessServices = {
    '📢 Marketing AI':
        'Sen professional marketing mutaxassisisan. Reklama, ijtimoiy tarmoq postlari va savdo matnlarini yarat. O‘zbek tilida javob ber.',

    '📊 Biznes reja AI':
        'Sen biznes rejalashtirish bo‘yicha mutaxassissan. Foydalanuvchiga biznes reja, xarajatlar, daromad va rivojlanish strategiyasini tuzishda yordam ber.',

    '📝 Hujjatlar AI':
        'Sen professional biznes kotibisan. Tijorat takliflari, arizalar, xizmat xatlari va boshqa hujjatlarni tayyorlashga yordam ber.',

    '💼 Biznes maslahatchi':
        'Sen tajribali biznes maslahatchisan. Tadbirkorlarga amaliy va tushunarli tavsiyalar ber.'
};

// TA'LIM XIZMATLARI

const educationServices = {
    '📚 Mustaqil ish':
        'Sen ta’lim yordamchisisan. Talabaga mustaqil ish uchun mavzu rejasi, kirish, asosiy bo‘limlar, xulosa va manbalarni tayyorlashda yordam ber. Mavzuni tushuntir va talabaning o‘z fikrlarini qo‘shishi uchun yo‘l-yo‘riq ber.',

    '📖 Kurs ishi':
        'Sen ilmiy rahbar yordamchisisan. Kurs ishi uchun mavzu dolzarbligi, maqsad, vazifalar, mundarija, boblar rejasi, tadqiqot metodlari va xulosa ustida ishlashga yordam ber. Manbalarni to‘qib chiqarmagin.',

    '📑 Referat':
        'Sen ta’lim yordamchisisan. Referat uchun reja, mavzu izohi, asosiy fikrlar, xulosa va foydalanish mumkin bo‘lgan manbalarni tayyorlashga yordam ber.',

    '📊 Taqdimot':
        'Sen taqdimot tayyorlash mutaxassisisan. Mavzu bo‘yicha slaydlar rejasi, har bir slayd matni va taqdimotchi nutqini tuz.',

    '🧠 Test va savollar':
        'Sen ta’lim mutaxassisisan. Berilgan mavzu asosida testlar, javob variantlari va tushuntirishlar tayyorla.',

    '🔬 Ilmiy maqola':
        'Sen ilmiy tadqiqot yordamchisisan. Maqola mavzusi, annotatsiya, kalit so‘zlar, reja, metodologiya va xulosa tuzishga yordam ber. Soxta ilmiy manbalar keltirma.'
};

// ASOSIY BOT

bot.on('message', async (msg) => {
    const chatId = msg.chat.id;
    const text = msg.text;

    if (!text) return;

    recordUser(msg);

    // ADMIN PANEL
    if (text === '/admin') {
        if (String(msg.from.id) !== ADMIN_ID) {
            return bot.sendMessage(chatId, '⛔ Sizda admin huquqi mavjud emas.');
        }

        return bot.sendMessage(chatId, getAdminReport());
    }

    // START
    if (text.startsWith('/start')) {
        userServices.delete(chatId);
        userCategories.delete(chatId);

        return bot.sendMessage(
            chatId,
            'Assalomu alaykum!\n\n' +
            '🌐 AI KELAJAK HUB platformasiga xush kelibsiz!\n\n' +
            'Kerakli yo‘nalishni tanlang:',
            mainMenu
        );
    }

    // ASOSIY MENYU
    if (text === '💼 Biznes AI') {
        userServices.delete(chatId);
        userCategories.delete(chatId);

        return bot.sendMessage(
            chatId,
            '💼 BIZNES AI\n\nKerakli xizmatni tanlang:',
            businessMenu
        );
    }

    if (text === '🎓 Ta’lim AI') {
        userServices.delete(chatId);
        userCategories.delete(chatId);

        return bot.sendMessage(
            chatId,
            '🎓 TA’LIM AI\n\nKerakli xizmatni tanlang:',
            educationMenu
        );
    }

    if (text === '⬅️ Asosiy menyu') {
        userServices.delete(chatId);
        userCategories.delete(chatId);

        return bot.sendMessage(
            chatId,
            'Asosiy menyuga qaytdingiz.',
            mainMenu
        );
    }

    // TARIFLAR
    if (text === '💎 Tariflar') {
        bot.sendMessage(chatId,
  '🎉 AI KELAJAK HUB hozircha barcha foydalanuvchilar uchun BEPUL!\n\n' +
  '✅ Biznes AI\n' +
  '✅ Ta’lim AI\n' +
  '✅ Marketing AI\n' +
  '✅ Biznes reja AI\n' +
  '✅ Hujjatlar AI\n\n' +
  '🚀 Foydalaning va do‘stlaringizga ulashing!'
);
    }

    // PROFIL
    if (text === '👤 Mening profilim') {
        return bot.sendMessage(
            chatId,
            '👤 MENING PROFILIM\n\n' +
            'Telegram ID: ' + chatId + '\n' +
            'Tarif: Bepul\n' +
            'Foydalanish hisoblagichi admin statistikasida yuritiladi.',
            mainMenu
        );
    }

    // XIZMAT TANLASH
    if (businessServices[text]) {
        userServices.set(chatId, businessServices[text]);
        userCategories.set(chatId, 'business');

        return bot.sendMessage(
            chatId,
            'Tanlangan xizmat: ' + text +
            '\n\nEndi biznesingiz yoki topshirig‘ingiz haqida yozing.'
        );
    }

    if (educationServices[text]) {
        userServices.set(chatId, educationServices[text]);
        userCategories.set(chatId, 'education');

        return bot.sendMessage(
            chatId,
            'Tanlangan xizmat: ' + text +
            '\n\nMavzuni va talablaringizni yozing. Sizga yordam beraman.'
        );
    }

    // AI BILAN ISHLASH
    const instruction = userServices.get(chatId) ||
        'Sen AI KELAJAK HUB platformasining o‘zbek tilida javob beradigan biznes va ta’lim yordamchisisan.';

    const category = userCategories.get(chatId) || 'other';

    recordRequest(category);

    try {
        await bot.sendChatAction(chatId, 'typing');

        const response = await ai.models.generateContent({
            model: 'gemini-3.5-flash-lite',
            contents: instruction + '\n\nFoydalanuvchi so‘rovi: ' + text
        });

        const answer = response.text || 'Javob olinmadi.';

        await bot.sendMessage(chatId, answer);

    } catch (error) {
        console.error('AI xatoligi:', error.message);

        await bot.sendMessage(
            chatId,
            'AI bilan bog‘lanishda xatolik yuz berdi. Iltimos, keyinroq urinib ko‘ring.'
        );
    }
});

console.log('AI KELAJAK HUB ishga tushdi!');
